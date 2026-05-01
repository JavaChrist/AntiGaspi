// @ts-nocheck
// ============================================================
// Edge Function — generate-meal-plan (VERSION STANDALONE)
// ============================================================
// Génère un plan de 7 dîners pour la semaine à partir des produits
// du frigo (priorité aux DLC courtes) + des préférences utilisateur.
//
// Quota Free : 1 plan par mois. Premium : illimité.
//
// À copier-coller dans le Dashboard Supabase
// (Functions > New function > generate-meal-plan).
// ============================================================

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0'
import { z } from 'https://deno.land/x/zod@v3.23.8/mod.ts'

// ============================================================
// CORS
// ============================================================

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
}

// ============================================================
// Constantes
// ============================================================

const FREE_MONTHLY_QUOTA = 1
const MISTRAL_MODEL = 'mistral-small-latest'
const MISTRAL_ENDPOINT = 'https://api.mistral.ai/v1/chat/completions'

const DAY_LABELS = [
  'Lundi',
  'Mardi',
  'Mercredi',
  'Jeudi',
  'Vendredi',
  'Samedi',
  'Dimanche',
]

// ============================================================
// Schémas Zod
// ============================================================

const RequestSchema = z.object({
  // Liste des produits dispo (nom + jours restants), pour le prompt
  fridge_items: z
    .array(
      z.object({
        name: z.string().min(1).max(120),
        days_left: z.number().int().optional(),
      }),
    )
    .max(60)
    .default([]),
  servings: z.number().int().positive().max(12).default(2),
  vegetarian: z.boolean().default(false),
  // Date du lundi de la semaine ciblée (YYYY-MM-DD). Si absent, le serveur
  // calcule le lundi prochain.
  week_start: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'week_start au format YYYY-MM-DD')
    .optional(),
})

const MealSchema = z.object({
  day: z.number().int().min(1).max(7),
  title: z.string().min(3).max(120),
  description: z.string().max(400).optional(),
  prep_time_min: z.number().int().nonnegative().max(600).optional(),
  ingredients_used: z.array(z.string().min(1).max(160)).max(30).default([]),
  ingredients_missing: z.array(z.string().min(1).max(160)).max(30).default([]),
  tip: z.string().max(300).optional(),
})

const PlanSchema = z.object({
  meals: z.array(MealSchema).length(7, 'Le plan doit comporter 7 dîners'),
})

type Plan = z.infer<typeof PlanSchema>

// ============================================================
// Helpers
// ============================================================

function jsonResponse(status: number, payload: Record<string, unknown>) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function errorResponse(
  status: number,
  message: string,
  extra?: Record<string, unknown>,
) {
  return jsonResponse(status, { error: message, ...(extra ?? {}) })
}

function getNextMondayIso(): string {
  // Lundi prochain (ou aujourd'hui si on est lundi).
  const now = new Date()
  const day = now.getUTCDay() // 0 = dimanche, 1 = lundi, ...
  const diff = day === 0 ? 1 : day === 1 ? 0 : 8 - day
  const monday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + diff),
  )
  return monday.toISOString().slice(0, 10)
}

// ============================================================
// Prompts Mistral
// ============================================================

function buildPrompts(input: z.infer<typeof RequestSchema>) {
  const vegetarianRule = input.vegetarian
    ? `\n- Tous les repas doivent être STRICTEMENT VÉGÉTARIENS. Aucune viande, aucun poisson, aucun fruit de mer. Œufs et produits laitiers autorisés.`
    : ''

  const fridgeText = input.fridge_items.length
    ? input.fridge_items
        .map((i) => {
          const dlc =
            typeof i.days_left === 'number'
              ? i.days_left <= 0
                ? ' (à finir AUJOURD\'HUI)'
                : i.days_left <= 2
                  ? ` (à finir d'ici ${i.days_left}j)`
                  : ''
              : ''
          return `- ${i.name}${dlc}`
        })
        .join('\n')
    : '(aucun produit déclaré dans le frigo)'

  const systemPrompt = `Tu es un chef cuisinier français spécialisé dans la cuisine anti-gaspi du quotidien.
Tu prépares un plan de 7 dîners (du lundi au dimanche) variés, équilibrés et faciles à réaliser pour une famille.

Règles strictes :
- Réponds UNIQUEMENT avec un objet JSON valide, sans texte avant ou après.
- Utilise EN PRIORITÉ les ingrédients qui périment bientôt, surtout les premiers jours de la semaine.
- Varie les types de repas (pâtes, gratin, soupe, salade, poêlée, riz, légumineuses, etc.) — pas deux fois la même base dans la semaine.
- Suggère des plats simples (max 45 min de prépa pour la semaine, samedi/dimanche peuvent être plus élaborés).
- Pour chaque repas, sépare clairement :
   * "ingredients_used" : ce qui vient déjà du frigo (cite le nom tel qu'il est dans la liste fournie).
   * "ingredients_missing" : ce qu'il faut acheter en plus (formule courte, ex: "200 g de riz").
- Pas d'emoji, pas de markdown dans les valeurs JSON.
- Langue : français.${vegetarianRule}

Format JSON strict attendu :
{
  "meals": [
    {
      "day": 1,
      "title": "Nom du plat",
      "description": "1-2 phrases qui donnent envie",
      "prep_time_min": 30,
      "ingredients_used": ["yaourt nature", "..."],
      "ingredients_missing": ["200 g de riz", "..."],
      "tip": "astuce anti-gaspi (optionnel)"
    },
    ... 7 entrées au total, day = 1..7 (lundi..dimanche)
  ]
}`

  const userPrompt = `Voici les produits actuellement dans mon frigo (avec leur urgence si elle est connue) :
${fridgeText}

Préférences :
- Nombre de portions par repas : ${input.servings}
${input.vegetarian ? '- Régime : VÉGÉTARIEN strict' : '- Régime : omnivore'}

Propose-moi un plan de 7 dîners pour la semaine au format JSON décrit dans tes instructions. Renvoie strictement le JSON.`

  return { systemPrompt, userPrompt }
}

// ============================================================
// Appel Mistral
// ============================================================

async function callMistral(
  systemPrompt: string,
  userPrompt: string,
  apiKey: string,
): Promise<unknown> {
  const response = await fetch(MISTRAL_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: MISTRAL_MODEL,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.6,
      max_tokens: 3500,
    }),
  })

  if (!response.ok) {
    const errorBody = await response.text().catch(() => '')
    throw new Error(
      `Mistral HTTP ${response.status} : ${errorBody.slice(0, 300)}`,
    )
  }

  const data = await response.json()
  const content = data?.choices?.[0]?.message?.content
  if (typeof content !== 'string' || content.length === 0) {
    throw new Error('Réponse Mistral vide')
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(content)
  } catch {
    throw new Error('Mistral a renvoyé un JSON invalide')
  }

  return parsed
}

// ============================================================
// Quota
// ============================================================

interface QuotaCheck {
  isPremium: boolean
  used: number
  limit: number
  blocked: boolean
}

async function checkQuota(supabase: any, userId: string): Promise<QuotaCheck> {
  const now = new Date()
  const periodMonth = `${now.getUTCFullYear()}-${String(
    now.getUTCMonth() + 1,
  ).padStart(2, '0')}-01`

  const { data: sub } = await supabase
    .from('subscriptions')
    .select('status, valid_until')
    .eq('user_id', userId)
    .eq('status', 'active')
    .maybeSingle()

  const isPremium =
    !!sub && (!sub.valid_until || new Date(sub.valid_until) > now)

  if (isPremium) {
    return { isPremium: true, used: 0, limit: Infinity, blocked: false }
  }

  const { data: quota } = await supabase
    .from('usage_quotas')
    .select('menus_generated')
    .eq('user_id', userId)
    .eq('period_month', periodMonth)
    .maybeSingle()

  const used = quota?.menus_generated ?? 0

  return {
    isPremium: false,
    used,
    limit: FREE_MONTHLY_QUOTA,
    blocked: used >= FREE_MONTHLY_QUOTA,
  }
}

async function incrementQuota(supabase: any, userId: string) {
  const now = new Date()
  const periodMonth = `${now.getUTCFullYear()}-${String(
    now.getUTCMonth() + 1,
  ).padStart(2, '0')}-01`

  const { data: existing } = await supabase
    .from('usage_quotas')
    .select('id, menus_generated')
    .eq('user_id', userId)
    .eq('period_month', periodMonth)
    .maybeSingle()

  if (existing) {
    await supabase
      .from('usage_quotas')
      .update({ menus_generated: existing.menus_generated + 1 })
      .eq('id', existing.id)
  } else {
    await supabase.from('usage_quotas').insert({
      user_id: userId,
      period_month: periodMonth,
      menus_generated: 1,
    })
  }
}

// ============================================================
// Handler
// ============================================================

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }
  if (req.method !== 'POST') {
    return errorResponse(405, 'Méthode non autorisée')
  }

  try {
    // 1. Auth
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return errorResponse(401, 'Authorization manquant')
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')
    const mistralKey = Deno.env.get('MISTRAL_API_KEY')

    if (!supabaseUrl || !supabaseAnonKey) {
      return errorResponse(500, 'Configuration Supabase manquante')
    }
    if (!mistralKey) {
      return errorResponse(500, 'Clé Mistral non configurée')
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    })

    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser()

    if (authErr || !user) {
      return errorResponse(401, 'Utilisateur non authentifié')
    }

    // 2. Validation payload
    let body: z.infer<typeof RequestSchema>
    try {
      const raw = await req.json()
      body = RequestSchema.parse(raw)
    } catch (err) {
      const message =
        err instanceof z.ZodError
          ? (err.errors[0]?.message ?? 'Payload invalide')
          : 'Payload invalide'
      return errorResponse(400, message)
    }

    // 3. Quota
    const quota = await checkQuota(supabase, user.id)
    if (quota.blocked) {
      return errorResponse(
        429,
        `Limite gratuite atteinte (${quota.used}/${quota.limit} plan ce mois). Passe en Premium pour générer sans limite.`,
        { quota },
      )
    }

    // 4. Appel Mistral
    const { systemPrompt, userPrompt } = buildPrompts(body)
    let mistralRaw: unknown
    try {
      mistralRaw = await callMistral(systemPrompt, userPrompt, mistralKey)
    } catch (err) {
      console.error('[generate-meal-plan] mistral failed:', err)
      return errorResponse(
        502,
        err instanceof Error ? err.message : 'Mistral indisponible',
      )
    }

    // 5. Validation sortie Mistral
    let plan: Plan
    try {
      plan = PlanSchema.parse(mistralRaw)
    } catch (err) {
      console.error(
        '[generate-meal-plan] mistral response invalid:',
        err,
        mistralRaw,
      )
      return errorResponse(
        502,
        "L'IA a renvoyé un plan mal formé. Réessaie dans un instant.",
      )
    }

    // 6. Increment quota
    if (!quota.isPremium) {
      try {
        await incrementQuota(supabase, user.id)
      } catch (err) {
        console.error('[generate-meal-plan] quota increment failed:', err)
      }
    }

    // 7. Réponse — ajoute le label du jour côté serveur (cohérence)
    const weekStart = body.week_start ?? getNextMondayIso()
    const meals = plan.meals.map((m) => ({
      ...m,
      day_label: DAY_LABELS[m.day - 1],
      ingredients_used: m.ingredients_used ?? [],
      ingredients_missing: m.ingredients_missing ?? [],
    }))

    return jsonResponse(200, {
      week_start: weekStart,
      meals,
      preferences: {
        vegetarian: body.vegetarian,
        servings: body.servings,
      },
      quota: {
        used: quota.isPremium ? null : quota.used + 1,
        limit: quota.isPremium ? null : quota.limit,
        is_premium: quota.isPremium,
      },
    })
  } catch (err) {
    console.error('[generate-meal-plan] unexpected error:', err)
    return errorResponse(500, 'Erreur interne du serveur')
  }
})
