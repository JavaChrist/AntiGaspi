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
  // Catégorie Mistral conservée pour rétro-compat client mais ignorée
  // côté scoring : Search-a-licious trie déjà bien par pertinence.
  category: z.string().max(40).optional(),
})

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
 * Vérifie si un hit OFF est "compatible" avec la requête.
 * Règle unique et simple :
 *   → le mot le plus long de la requête (>= 4 lettres) doit apparaître
 *     dans le nom du produit (product_name + product_name_fr +
 *     generic_name_fr).
 *
 * Pourquoi cette règle ?
 *   - Search-a-licious renvoie déjà les hits par pertinence décroissante,
 *     on n'a pas besoin de re-scorer finement.
 *   - Le check du "mot le plus long" suffit à filtrer les pires faux
 *     positifs (ex: "fromage blanc" ne matchera jamais "boîte de thon"
 *     car ni "fromage" ni "blanc" ne sont dans le nom).
 *   - Pour les requêtes mono-mot court (genre "lait", "thé"), on est
 *     plus permissif sur la longueur — c'est pas idéal mais Search-a-
 *     licious filtre déjà bien.
 *
 * Retourne true si on peut prendre ce hit.
 */
function isHitRelevant(query: string, hit: any): boolean {
  const queryWords = significantWords(query)
  if (queryWords.length === 0) return true // pas de query exploitable, on laisse passer

  const productName = normalizeText(
    `${hit?.product_name_fr || ''} ${hit?.product_name || ''} ${hit?.generic_name_fr || ''}`,
  )
  if (!productName) return false

  // Mot le plus long de la query (au moins 4 caractères, pour éviter
  // que des mots de 3 lettres style "thé" rejettent tout)
  const longCandidates = queryWords.filter((w) => w.length >= 4)
  const longest = longCandidates.length > 0
    ? longCandidates.reduce((a, b) => (b.length > a.length ? b : a))
    : queryWords[0] // fallback : mot le plus court si aucun >= 4

  return productName.includes(longest)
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
      console.log(`[search-product v3] "${body.query}" → 0 hit OFF`)
      return jsonResponse(200, NOT_FOUND)
    }

    // Search-a-licious renvoie déjà les hits triés par pertinence.
    // On prend le premier qui passe le filtre simple (mot le plus long
    // de la query présent dans le nom). On préfère un hit avec image
    // si possible, mais on accepte aussi sans image si rien d'autre.
    let chosen: any = null
    let chosenIndex = -1
    for (let i = 0; i < hits.length; i++) {
      const hit = hits[i]
      if (!isHitRelevant(body.query, hit)) continue
      const hasImage = !!(
        hit?.image_front_url || hit?.image_front_small_url || hit?.image_url
      )
      if (!chosen) {
        chosen = hit
        chosenIndex = i
      }
      if (hasImage) {
        chosen = hit
        chosenIndex = i
        break
      }
    }

    if (!chosen) {
      const sample = hits.slice(0, 3).map((h: any) => h?.product_name || h?.product_name_fr || '?')
      console.log(
        `[search-product v3] "${body.query}" → ${hits.length} hits mais aucun pertinent. Top 3: ${JSON.stringify(sample)}`,
      )
      return jsonResponse(200, NOT_FOUND)
    }

    const normalized = normalizeHit(chosen)
    console.log(
      `[search-product v3] "${body.query}" → match #${chosenIndex} "${normalized.name}" (image: ${normalized.image ? 'oui' : 'non'})`,
    )
    return jsonResponse(200, normalized)
  } catch (err) {
    console.warn('[search-product] erreur réseau :', err?.message || err)
    return jsonResponse(200, NOT_FOUND)
  } finally {
    clearTimeout(timeoutId)
  }
})
