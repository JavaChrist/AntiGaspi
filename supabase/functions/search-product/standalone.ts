// @ts-nocheck
// ============================================================
// Edge Function — search-product (VERSION STANDALONE)
// ============================================================
// Proxy vers OpenFoodFacts Search-a-licious.
//
// Pourquoi cette fonction ? Search-a-licious n'autorise PAS les
// requêtes cross-origin depuis nos domaines (Disallowed CORS
// origin). On fait le call côté serveur pour contourner ça.
//
// La fonction est volontairement minimaliste : pas de quota, juste
// de l'auth (Verify JWT ON par défaut Supabase) pour éviter les
// abus, et un fallback en cas de panne OFF.
//
// À coller dans le Dashboard Supabase
// (Functions > New function > search-product, Verify JWT = ON).
// ============================================================

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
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

const SEARCH_ENDPOINT = 'https://search.openfoodfacts.org/search'

const SEARCH_FIELDS = [
  'product_name',
  'product_name_fr',
  'brands',
  'image_front_url',
  'image_front_small_url',
  'image_url',
  'categories',
  'categories_tags',
]

const REQUEST_TIMEOUT_MS = 6000

// ============================================================
// Schémas
// ============================================================

const RequestSchema = z.object({
  query: z.string().min(2).max(120),
  page_size: z.number().int().min(1).max(20).optional().default(8),
  // Catégorie Mistral (fruits, legumes, viandes, poissons, laitages,
  // boulangerie, epicerie, surgeles, boissons, autres) — sert de
  // bonus de score, pas de filtre dur (Mistral se trompe parfois).
  category: z.string().max(40).optional(),
})

// Mapping catégorie Mistral → tags OFF (categories_tags). Si un hit
// contient un de ces tags, on lui accorde un bonus.
const CATEGORY_HINTS: Record<string, string[]> = {
  fruits: ['en:fruits', 'fruits'],
  legumes: ['en:vegetables', 'vegetables', 'légumes', 'legumes'],
  viandes: ['en:meats', 'meats', 'viandes'],
  poissons: ['en:fishes', 'en:seafood', 'poissons', 'fish'],
  laitages: ['en:dairies', 'dairies', 'laitages', 'fromages', 'yaourt'],
  boulangerie: ['en:breads', 'breads', 'pains', 'boulangerie'],
  epicerie: ['en:groceries', 'épicerie'],
  surgeles: ['en:frozen-foods', 'frozen', 'surgelés'],
  boissons: ['en:beverages', 'beverages', 'boissons'],
}

// ============================================================
// Helpers
// ============================================================

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function errorResponse(status: number, message: string) {
  return jsonResponse(status, { error: message })
}

function pickFirstNonEmpty(...candidates: unknown[]): string | null {
  for (const value of candidates) {
    if (typeof value === 'string' && value.trim()) {
      return value.trim()
    }
  }
  return null
}

function extractBrand(brands: unknown): string | null {
  if (Array.isArray(brands)) {
    const first = brands.find((b) => typeof b === 'string' && b.trim())
    return first ? first.trim() : null
  }
  const s = pickFirstNonEmpty(brands)
  if (!s) return null
  return s.split(',')[0].trim() || null
}

function extractCategory(hit: any): string | null {
  const tags = hit?.categories_tags
  if (Array.isArray(tags) && tags.length > 0) {
    const last = tags[tags.length - 1]
    if (typeof last === 'string') {
      const cleaned = last.replace(/^[a-z]{2}:/i, '').replace(/-/g, ' ').trim()
      if (cleaned) return cleaned.charAt(0).toUpperCase() + cleaned.slice(1)
    }
  }
  const fallback = pickFirstNonEmpty(hit?.categories)
  if (fallback) {
    const parts = fallback.split(',').map((p) => p.trim()).filter(Boolean)
    return parts[parts.length - 1] || null
  }
  return null
}

function normalizeHit(hit: any) {
  return {
    name: pickFirstNonEmpty(
      hit?.product_name_fr,
      hit?.product_name,
      hit?.generic_name_fr,
      hit?.generic_name,
    ),
    brand: extractBrand(hit?.brands),
    image: pickFirstNonEmpty(
      hit?.image_front_url,
      hit?.image_front_small_url,
      hit?.image_url,
    ),
    category: extractCategory(hit),
    found: true,
  }
}

const NOT_FOUND = {
  name: null,
  brand: null,
  image: null,
  category: null,
  found: false,
}

// ============================================================
// Validation de pertinence
// ============================================================

// Stop-words FR à ignorer dans le matching (sans valeur sémantique)
const STOP_WORDS = new Set([
  'de', 'du', 'des', 'la', 'le', 'les', 'un', 'une', 'au', 'aux',
  'et', 'ou', 'a', 'à', 'en', 'sur', 'par', 'pour', 'avec', 'sans',
  'd', 'l', 's',
])

function normalizeText(s: string): string {
  return s
    .toLowerCase()
    // Ligatures et caractères spéciaux français (avant NFD qui ne les
    // gère pas : œ et æ sont des graphèmes uniques, pas des accents)
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // retire les accents
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function significantWords(s: string): string[] {
  return normalizeText(s)
    .split(' ')
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w))
}

/**
 * Calcule un score de pertinence d'un hit OFF par rapport à la query.
 * Retourne 0 si la pertinence est trop faible (rejet).
 *
 * Règles :
 *  - Seuil dynamique selon le nombre de mots de la query :
 *      1 mot   → ce mot DOIT être présent
 *      2 mots  → au moins 1 doit matcher (et le plus long surtout)
 *      3+ mots → au moins 50 % doivent matcher
 *  - Le mot le plus long de la query est obligatoire (évite que
 *    "fromage blanc" matche "boîte de thon" via un mot court)
 *  - Bonus +2 si la catégorie OFF matche le hint Mistral
 *  - Bonus +0.5 si une image est présente
 */
function scoreHit(query: string, category: string | undefined, hit: any): number {
  const queryWords = significantWords(query)
  if (queryWords.length === 0) return 0

  const productName = normalizeText(
    `${hit?.product_name_fr || ''} ${hit?.product_name || ''} ${hit?.generic_name_fr || ''}`,
  )
  if (!productName) return 0

  const matched = queryWords.filter((w) => productName.includes(w))
  const matchRatio = matched.length / queryWords.length

  // Le mot le plus long doit toujours matcher (sinon c'est un faux
  // positif via un mot court genre "lait" qui matche tout).
  const longest = queryWords.reduce((a, b) => (b.length > a.length ? b : a))
  if (!productName.includes(longest)) return 0

  // Seuil de match adapté au nombre de mots
  const requiredRatio = queryWords.length === 1 ? 1 : queryWords.length === 2 ? 0.5 : 0.5
  if (matchRatio < requiredRatio) return 0

  let score = matchRatio * 10

  // Bonus catégorie
  if (category && CATEGORY_HINTS[category]) {
    const tags = Array.isArray(hit?.categories_tags) ? hit.categories_tags : []
    const tagsLower = tags.map((t: string) => String(t).toLowerCase())
    const cats = String(hit?.categories || '').toLowerCase()
    const hints = CATEGORY_HINTS[category]
    const hasMatch = hints.some(
      (h) => tagsLower.some((t: string) => t.includes(h)) || cats.includes(h),
    )
    if (hasMatch) score += 2
  }

  // Bonus image présente
  if (hit?.image_front_url || hit?.image_front_small_url || hit?.image_url) {
    score += 0.5
  }

  return score
}

// ============================================================
// Handler principal
// ============================================================

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }
  if (req.method !== 'POST') {
    return errorResponse(405, 'Méthode non autorisée')
  }

  // 1. Validation payload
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

  // 2. Appel Search-a-licious (côté serveur, pas de CORS)
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  try {
    const offResponse = await fetch(SEARCH_ENDPOINT, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'User-Agent':
          'AntiGaspi/1.0 (+https://antigaspi.javachrist.fr) - search-product Edge',
      },
      body: JSON.stringify({
        q: body.query,
        page_size: body.page_size ?? 5,
        fields: SEARCH_FIELDS,
      }),
      signal: controller.signal,
    })

    if (!offResponse.ok) {
      console.warn(
        `[search-product] OFF HTTP ${offResponse.status} pour "${body.query}"`,
      )
      // On renvoie 200 + found: false pour que le client n'ait pas à
      // gérer chaque code d'erreur OFF différemment.
      return jsonResponse(200, NOT_FOUND)
    }

    const data = await offResponse.json()
    const hits = Array.isArray(data?.hits) ? data.hits : []
    if (hits.length === 0) {
      return jsonResponse(200, NOT_FOUND)
    }

    // Score chaque hit, garde le meilleur (≥ seuil de pertinence)
    let bestHit: any = null
    let bestScore = 0
    for (const hit of hits) {
      const s = scoreHit(body.query, body.category, hit)
      if (s > bestScore) {
        bestScore = s
        bestHit = hit
      }
    }

    if (!bestHit) {
      // Aucun hit suffisamment pertinent → mieux vaut pas de photo
      // qu'une mauvaise photo (fromage blanc → boîte de thon).
      console.log(
        `[search-product] no relevant match for "${body.query}" (${hits.length} hits scored 0)`,
      )
      return jsonResponse(200, NOT_FOUND)
    }

    return jsonResponse(200, normalizeHit(bestHit))
  } catch (err) {
    console.warn('[search-product] erreur réseau :', err?.message || err)
    return jsonResponse(200, NOT_FOUND)
  } finally {
    clearTimeout(timeoutId)
  }
})
