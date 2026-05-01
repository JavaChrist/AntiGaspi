// @ts-nocheck
// ============================================================
// Edge Function — scan-receipt (VERSION STANDALONE)
// ============================================================
// OCR + parsing d'un ticket de caisse via Mistral Pixtral.
//
// L'image est reçue en base64 (data URL ou raw), envoyée à Pixtral
// avec un prompt qui demande directement un JSON structuré, validé
// par Zod, puis renvoyé au client.
//
// Quota Free : 1 scan par mois, illimité pour les Premium.
//
// Cette version est à coller dans le Dashboard Supabase
// (Functions > New function > scan-receipt).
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
const MISTRAL_MODEL = 'pixtral-12b-2409'
const MISTRAL_ENDPOINT = 'https://api.mistral.ai/v1/chat/completions'

// Mistral Pixtral accepte jusqu'à 10 MB par image, mais on impose
// une limite défensive plus stricte pour éviter les abus et garder
// des temps de réponse raisonnables.
const MAX_IMAGE_SIZE_BYTES = 4 * 1024 * 1024 // 4 MB

// Catégories valides côté DB (cf. table products) — utilisé pour
// guider Mistral, mais on garde une whitelist stricte côté serveur.
const ALLOWED_CATEGORIES = [
  'fruits',
  'legumes',
  'viandes',
  'poissons',
  'laitages',
  'boulangerie',
  'epicerie',
  'surgeles',
  'boissons',
  'autres',
] as const

// ============================================================
// Schémas Zod
// ============================================================

const RequestSchema = z.object({
  // Image en data URL : "data:image/jpeg;base64,...." ou "data:image/png;base64,...."
  image: z
    .string()
    .min(100, 'Image trop petite ou manquante')
    .startsWith('data:image/', 'Format image invalide (data URL attendu)'),
})

const ItemSchema = z.object({
  name: z.string().min(1).max(120),
  quantity: z.number().positive().max(999).default(1),
  unit: z.string().max(20).optional(),
  price_eur: z.number().nonnegative().max(9999).optional(),
  category: z.enum(ALLOWED_CATEGORIES).optional(),
})

const PixtralResponseSchema = z.object({
  store_name: z.string().max(120).optional(),
  total_eur: z.number().nonnegative().max(9999).optional(),
  scanned_at: z.string().max(40).optional(),
  items: z.array(ItemSchema).min(1).max(50),
})

type PixtralResponse = z.infer<typeof PixtralResponseSchema>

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
// Prompt Pixtral
// ============================================================

const SYSTEM_PROMPT = `Tu es un assistant spécialisé dans l'extraction de données de tickets de caisse français.

À partir de la photo d'un ticket de caisse, tu dois identifier la liste des produits achetés et renvoyer un JSON structuré.

Règles strictes :
- Réponds UNIQUEMENT avec un objet JSON valide, sans texte avant ou après.
- N'inclus PAS les lignes "TOTAL", "TVA", "ESPECES", "CB", "CHANGE", "REMISE", remboursements, codes promo, etc.
- Pour chaque produit, déduis le nom le plus naturel et lisible en français (ex : "PAIN COMPLET 500G" → "Pain complet").
- Si la quantité n'est pas explicite, mets 1.
- Si le prix est lisible, ajoute-le (en euros, format décimal point, ex: 2.50).
- Catégorise chaque produit avec UNE de ces valeurs : ${ALLOWED_CATEGORIES.join(', ')}. Si tu ne peux pas trancher, utilise "autres".
- Si un produit revient plusieurs fois (ex: 3 yaourts), additionne les quantités sur une seule ligne.
- Pas d'emoji. Noms en français.

Format JSON strict attendu :
{
  "store_name": "string (nom du magasin si visible, optionnel)",
  "total_eur": number (total du ticket en euros, optionnel),
  "scanned_at": "string (date du ticket si visible, format YYYY-MM-DD, optionnel)",
  "items": [
    {
      "name": "string (nom du produit en français)",
      "quantity": number (par défaut 1),
      "unit": "string (piece, kg, l, etc., optionnel)",
      "price_eur": number (prix unitaire ou total, optionnel),
      "category": "fruits" | "legumes" | "viandes" | "poissons" | "laitages" | "boulangerie" | "epicerie" | "surgeles" | "boissons" | "autres"
    }
  ]
}`

const USER_PROMPT = `Voici la photo de mon ticket de caisse. Extrais la liste des produits achetés au format JSON décrit dans tes instructions.`

// ============================================================
// Appel Mistral Pixtral (vision)
// ============================================================

async function callPixtral(
  imageDataUrl: string,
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
        { role: 'system', content: SYSTEM_PROMPT },
        {
          role: 'user',
          content: [
            { type: 'text', text: USER_PROMPT },
            { type: 'image_url', image_url: imageDataUrl },
          ],
        },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.2,
      max_tokens: 2500,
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
    throw new Error('Pixtral a renvoyé une réponse vide')
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(content)
  } catch {
    throw new Error('Pixtral a renvoyé un JSON invalide')
  }

  return parsed
}

// ============================================================
// Quotas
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
    .select('receipts_scanned')
    .eq('user_id', userId)
    .eq('period_month', periodMonth)
    .maybeSingle()

  const used = quota?.receipts_scanned ?? 0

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
    .select('id, receipts_scanned')
    .eq('user_id', userId)
    .eq('period_month', periodMonth)
    .maybeSingle()

  if (existing) {
    await supabase
      .from('usage_quotas')
      .update({ receipts_scanned: existing.receipts_scanned + 1 })
      .eq('id', existing.id)
  } else {
    await supabase.from('usage_quotas').insert({
      user_id: userId,
      period_month: periodMonth,
      receipts_scanned: 1,
    })
  }
}

// ============================================================
// Validation taille image (anti-abus)
// ============================================================

function estimateBase64Size(dataUrl: string): number {
  // Format : "data:image/jpeg;base64,XXXXX"
  const commaIdx = dataUrl.indexOf(',')
  if (commaIdx === -1) return 0
  const base64 = dataUrl.slice(commaIdx + 1)
  // Chaque 4 caractères base64 ≈ 3 bytes décodés
  return Math.ceil((base64.length * 3) / 4)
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
          ? (err.errors[0]?.message ?? 'Payload invalide')
          : 'Payload invalide'
      return errorResponse(400, message)
    }

    const imageBytes = estimateBase64Size(body.image)
    if (imageBytes > MAX_IMAGE_SIZE_BYTES) {
      return errorResponse(
        413,
        `Image trop lourde (${(imageBytes / 1024 / 1024).toFixed(1)} MB). Maximum ${MAX_IMAGE_SIZE_BYTES / 1024 / 1024} MB. Compresse-la avant l'envoi.`,
      )
    }

    // 3. Quota
    const quota = await checkQuota(supabase, user.id)
    if (quota.blocked) {
      return errorResponse(
        429,
        `Limite gratuite atteinte (${quota.used}/${quota.limit} scan ce mois). Passe en Premium pour scanner sans limite.`,
        { quota },
      )
    }

    // 4. Appel Mistral Pixtral
    let pixtralRaw: unknown
    try {
      pixtralRaw = await callPixtral(body.image, mistralKey)
    } catch (err) {
      console.error('[scan-receipt] pixtral failed:', err)
      return errorResponse(
        502,
        err instanceof Error ? err.message : 'Mistral indisponible',
      )
    }

    // 5. Validation sortie Pixtral
    let parsed: PixtralResponse
    try {
      parsed = PixtralResponseSchema.parse(pixtralRaw)
    } catch (err) {
      console.error('[scan-receipt] pixtral response invalid:', err, pixtralRaw)
      return errorResponse(
        502,
        "L'IA a mal lu ce ticket. Réessaie avec une photo plus nette ou mieux cadrée.",
      )
    }

    // 6. Increment quota (ne bloque pas la réponse en cas d'erreur)
    if (!quota.isPremium) {
      try {
        await incrementQuota(supabase, user.id)
      } catch (err) {
        console.error('[scan-receipt] quota increment failed:', err)
      }
    }

    // 7. Réponse
    return jsonResponse(200, {
      store_name: parsed.store_name ?? null,
      total_eur: parsed.total_eur ?? null,
      scanned_at: parsed.scanned_at ?? null,
      items: parsed.items.map((item) => ({
        name: item.name,
        quantity: item.quantity ?? 1,
        unit: item.unit ?? 'piece',
        price_eur: item.price_eur ?? null,
        category: item.category ?? 'autres',
      })),
      quota: {
        used: quota.isPremium ? null : quota.used + 1,
        limit: quota.isPremium ? null : quota.limit,
        is_premium: quota.isPremium,
      },
    })
  } catch (err) {
    console.error('[scan-receipt] unexpected error:', err)
    return errorResponse(500, 'Erreur interne du serveur')
  }
})
