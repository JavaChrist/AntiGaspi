// @ts-nocheck
// ============================================================
// Edge Function — generate-recipes (VERSION STANDALONE)
// ============================================================
// Cette version est à utiliser pour un copier-coller direct dans
// le Dashboard Supabase (Functions > New function > generate-recipes).
//
// Différence avec index.ts : les corsHeaders sont inlinés (pas
// d'import de ../_shared/cors.ts), donc le fichier est autonome.
//
// Une fois le CLI Supabase installé, tu peux ignorer ce fichier
// et utiliser directement index.ts via `supabase functions deploy`.
//
// Note : @ts-nocheck en haut → ce fichier tourne sous Deno (pas
// Node), donc Cursor ne reconnaît pas les imports HTTPS ni le
// global `Deno`. Le code est valide côté Supabase. Ce fichier ne
// s'exécute JAMAIS en local : c'est juste une source à coller
// dans le dashboard Supabase.
// ============================================================

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0'
import { z } from 'https://deno.land/x/zod@v3.23.8/mod.ts'

// ============================================================
// CORS (inlinés volontairement pour version dashboard)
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

const FREE_MONTHLY_QUOTA = 5
const MISTRAL_MODEL = 'mistral-small-latest'
const MISTRAL_ENDPOINT = 'https://api.mistral.ai/v1/chat/completions'

// ============================================================
// Schémas Zod (entrée + sortie Mistral)
// ============================================================

const RequestSchema = z.object({
  ingredients: z
    .array(z.string().min(1).max(120))
    .min(2, 'Il faut au moins 2 ingrédients')
    .max(20, 'Maximum 20 ingrédients'),
  servings: z.number().int().positive().max(12).optional(),
  difficulty: z.enum(['easy', 'medium', 'hard']).optional(),
  vegetarian: z.boolean().optional().default(false),
  language: z.enum(['fr', 'en']).default('fr'),
})

const RecipeSchema = z.object({
  title: z.string().min(3).max(120),
  description: z.string().max(400).optional(),
  prep_time_min: z.number().int().nonnegative().max(600).optional(),
  servings: z.number().int().positive().max(12).optional(),
  difficulty: z.enum(['easy', 'medium', 'hard']).optional(),
  ingredients: z.array(z.string().min(1).max(200)).min(1).max(40),
  steps: z.array(z.string().min(1).max(800)).min(1).max(20),
  tips: z.array(z.string().min(1).max(400)).max(5).optional(),
})

type Recipe = z.infer<typeof RecipeSchema>

// ============================================================
// Helpers réponse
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

// ============================================================
// Conversion recette → markdown propre (sans emoji)
// ============================================================

function recipeToMarkdown(recipe: Recipe): string {
  const lines: string[] = []
  lines.push(`# ${recipe.title}`)
  if (recipe.description) {
    lines.push('', recipe.description)
  }

  lines.push('', '## Ingrédients', '')
  for (const ing of recipe.ingredients) {
    lines.push(`- ${ing}`)
  }

  lines.push('', '## Préparation', '')
  recipe.steps.forEach((step, idx) => {
    lines.push(`${idx + 1}. ${step}`)
  })

  if (recipe.tips?.length) {
    lines.push('', '## Astuces', '')
    for (const tip of recipe.tips) {
      lines.push(`- ${tip}`)
    }
  }

  return lines.join('\n')
}

// ============================================================
// Prompt Mistral
// ============================================================

function buildPrompts(input: z.infer<typeof RequestSchema>) {
  const vegetarianRule = input.vegetarian
    ? `\n- IMPORTANT : la recette doit être STRICTEMENT VÉGÉTARIENNE. Aucune viande, aucun poisson, aucun fruit de mer. Œufs et produits laitiers autorisés. Si un ingrédient fourni est carné, ignore-le ou propose un substitut végétal.`
    : ''

  const systemPrompt = `Tu es un chef cuisinier français expert en cuisine anti-gaspi.
Ton objectif : proposer une recette simple, savoureuse, qui utilise au mieux les ingrédients qui périment bientôt.

Règles strictes :
- Réponds UNIQUEMENT avec un objet JSON valide, sans texte avant ou après.
- Utilise tous les ingrédients fournis quand c'est pertinent.
- Suggère uniquement des produits courants en complément (sel, poivre, huile…).
- Étapes claires, numérotables, en phrases complètes.
- Pas d'emoji dans le JSON. Pas de markdown dans les valeurs.
- Langue : ${input.language === 'en' ? 'anglais' : 'français'}.${vegetarianRule}

Format JSON strict attendu :
{
  "title": "string (titre court et appétissant)",
  "description": "string (1-2 phrases qui donnent envie, optionnel)",
  "prep_time_min": number (durée totale en minutes, optionnel),
  "servings": number (nombre de portions),
  "difficulty": "easy" | "medium" | "hard",
  "ingredients": ["string", ...] (liste avec quantités, ex: "200 g de farine"),
  "steps": ["string", ...] (étapes de préparation détaillées),
  "tips": ["string", ...] (conseils anti-gaspi optionnels, max 3)
}`

  const userPrompt = `Voici les produits qui périment bientôt dans mon frigo :
${input.ingredients.map((i) => `- ${i}`).join('\n')}

${input.servings ? `Nombre de portions souhaité : ${input.servings}` : ''}
${input.difficulty ? `Difficulté souhaitée : ${input.difficulty}` : ''}
${input.vegetarian ? 'Régime : VÉGÉTARIEN strict (pas de viande ni de poisson).' : ''}

Propose-moi UNE recette anti-gaspi qui utilise au maximum ces produits. Renvoie strictement le JSON.`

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
      temperature: 0.7,
      max_tokens: 1500,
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
// Vérification quota / abonnement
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
    .select('recipes_generated')
    .eq('user_id', userId)
    .eq('period_month', periodMonth)
    .maybeSingle()

  const used = quota?.recipes_generated ?? 0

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
    .select('id, recipes_generated')
    .eq('user_id', userId)
    .eq('period_month', periodMonth)
    .maybeSingle()

  if (existing) {
    await supabase
      .from('usage_quotas')
      .update({ recipes_generated: existing.recipes_generated + 1 })
      .eq('id', existing.id)
  } else {
    await supabase.from('usage_quotas').insert({
      user_id: userId,
      period_month: periodMonth,
      recipes_generated: 1,
    })
  }
}

// ============================================================
// Handler principal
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
          ? err.errors[0]?.message ?? 'Payload invalide'
          : 'Payload invalide'
      return errorResponse(400, message)
    }

    // 3. Quota
    const quota = await checkQuota(supabase, user.id)
    if (quota.blocked) {
      return errorResponse(
        429,
        `Limite gratuite atteinte (${quota.used}/${quota.limit} recettes ce mois). Passe en Premium pour générer sans limite.`,
        { quota },
      )
    }

    // 4. Prompt + appel Mistral
    const { systemPrompt, userPrompt } = buildPrompts(body)
    let mistralRaw: unknown
    try {
      mistralRaw = await callMistral(systemPrompt, userPrompt, mistralKey)
    } catch (err) {
      console.error('[generate-recipes] mistral failed:', err)
      return errorResponse(
        502,
        err instanceof Error ? err.message : 'Mistral indisponible',
      )
    }

    // 5. Validation sortie Mistral
    let recipe: Recipe
    try {
      recipe = RecipeSchema.parse(mistralRaw)
    } catch (err) {
      console.error('[generate-recipes] mistral response invalid:', err, mistralRaw)
      return errorResponse(
        502,
        "L'IA a renvoyé une recette mal formée. Réessaie dans un instant.",
      )
    }

    // 6. Increment quota (ne bloque pas la réponse en cas d'erreur)
    if (!quota.isPremium) {
      try {
        await incrementQuota(supabase, user.id)
      } catch (err) {
        console.error('[generate-recipes] quota increment failed:', err)
      }
    }

    // 7. Réponse
    return jsonResponse(200, {
      title: recipe.title,
      description: recipe.description ?? null,
      prep_time_min: recipe.prep_time_min ?? null,
      servings: recipe.servings ?? body.servings ?? null,
      difficulty: recipe.difficulty ?? null,
      ingredients_used: body.ingredients,
      content_md: recipeToMarkdown(recipe),
      raw: recipe,
      quota: {
        used: quota.isPremium ? null : quota.used + 1,
        limit: quota.isPremium ? null : quota.limit,
        is_premium: quota.isPremium,
      },
    })
  } catch (err) {
    console.error('[generate-recipes] unexpected error:', err)
    return errorResponse(500, 'Erreur interne du serveur')
  }
})
