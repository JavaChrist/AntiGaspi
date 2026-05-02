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
  page_size: z.number().int().min(1).max(20).optional().default(5),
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

    // Préfère le 1ᵉʳ hit qui a une image, sinon le top match
    const withImage = hits.find(
      (h: any) => h?.image_front_url || h?.image_front_small_url || h?.image_url,
    )
    return jsonResponse(200, normalizeHit(withImage ?? hits[0]))
  } catch (err) {
    console.warn('[search-product] erreur réseau :', err?.message || err)
    return jsonResponse(200, NOT_FOUND)
  } finally {
    clearTimeout(timeoutId)
  }
})
