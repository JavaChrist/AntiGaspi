/**
 * Wrapper API OpenFoodFacts pour AntiGaspi.
 *
 * API publique gratuite, sans clé.
 * Doc : https://wiki.openfoodfacts.org/API
 *
 * Usage :
 *   import { fetchProductByBarcode } from '@/lib/openfoodfacts'
 *   const product = await fetchProductByBarcode('3017620422003')
 *   if (product.found) { ... }
 */

const OFF_BASE_URL = 'https://world.openfoodfacts.org/api/v2/product'

// Limite la taille de la réponse en ne demandant que les champs utiles
const OFF_FIELDS = [
  'product_name',
  'product_name_fr',
  'generic_name',
  'generic_name_fr',
  'brands',
  'image_front_url',
  'image_front_small_url',
  'image_url',
  'categories',
  'categories_tags',
].join(',')

const DEFAULT_TIMEOUT_MS = 8000

// User-Agent demandé par OpenFoodFacts pour identifier l'app appelante
const USER_AGENT = 'AntiGaspi/1.0 (+https://antigaspi.javachrist.fr)'

const EMPTY_RESULT = Object.freeze({
  name: null,
  brand: null,
  image: null,
  category: null,
  found: false,
})

/**
 * Nettoie un code-barres (uniquement chiffres, longueur 8-14)
 * @param {string} raw
 * @returns {string|null}
 */
function sanitizeBarcode(raw) {
  if (!raw) return null
  const cleaned = String(raw).replace(/\D/g, '')
  if (cleaned.length < 8 || cleaned.length > 14) return null
  return cleaned
}

/**
 * Choisit la meilleure valeur disponible parmi plusieurs candidats
 * (privilégie le français quand dispo)
 * @param  {...(string|undefined|null)} candidates
 * @returns {string|null}
 */
function pickFirstNonEmpty(...candidates) {
  for (const value of candidates) {
    if (typeof value === 'string' && value.trim()) {
      return value.trim()
    }
  }
  return null
}

/**
 * Extrait la catégorie la plus spécifique depuis categories_tags
 * (ex: ["en:dairies", "en:milks", "en:whole-milks"] → "Whole milks")
 * @param {{ categories_tags?: string[], categories?: string }} product
 * @returns {string|null}
 */
function extractCategory(product) {
  const tags = product?.categories_tags
  if (Array.isArray(tags) && tags.length > 0) {
    const last = tags[tags.length - 1]
    if (typeof last === 'string') {
      const withoutLangPrefix = last.replace(/^[a-z]{2}:/i, '')
      const humanized = withoutLangPrefix.replace(/-/g, ' ').trim()
      if (humanized) {
        return humanized.charAt(0).toUpperCase() + humanized.slice(1)
      }
    }
  }

  // Fallback : champ texte categories ("Aliments,Produits laitiers,Laits")
  const fallback = pickFirstNonEmpty(product?.categories)
  if (fallback) {
    const parts = fallback
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean)
    return parts[parts.length - 1] || null
  }

  return null
}

/**
 * Extrait la marque (premier élément si liste séparée par virgules
 * pour l'ancienne API, ou 1ᵉʳ élément du tableau pour Search-a-licious)
 * @param {{ brands?: string|string[] }} product
 * @returns {string|null}
 */
function extractBrand(product) {
  const raw = product?.brands
  if (Array.isArray(raw)) {
    const first = raw.find((b) => typeof b === 'string' && b.trim())
    return first ? first.trim() : null
  }
  const brands = pickFirstNonEmpty(raw)
  if (!brands) return null
  return brands.split(',')[0].trim() || null
}

/**
 * Normalise la réponse OFF vers le format AntiGaspi
 * @param {object} product
 * @returns {{ name: string|null, brand: string|null, image: string|null, category: string|null, found: true }}
 */
function normalizeProduct(product) {
  return {
    name: pickFirstNonEmpty(
      product?.product_name_fr,
      product?.product_name,
      product?.generic_name_fr,
      product?.generic_name
    ),
    brand: extractBrand(product),
    image: pickFirstNonEmpty(
      product?.image_front_url,
      product?.image_front_small_url,
      product?.image_url
    ),
    category: extractCategory(product),
    found: true,
  }
}

/**
 * Récupère un produit par code-barres depuis OpenFoodFacts.
 *
 * Ne lève jamais d'erreur réseau : retourne `{ found: false }` si :
 * - le code-barres est invalide
 * - le produit est inconnu (status 0)
 * - le réseau est indisponible / timeout
 * - l'API renvoie une erreur HTTP
 *
 * @param {string} barcode - Code-barres EAN/UPC (8 à 14 chiffres)
 * @param {{ signal?: AbortSignal, timeoutMs?: number }} [options]
 * @returns {Promise<{ name: string|null, brand: string|null, image: string|null, category: string|null, found: boolean }>}
 */
export async function fetchProductByBarcode(barcode, options = {}) {
  const cleaned = sanitizeBarcode(barcode)
  if (!cleaned) return { ...EMPTY_RESULT }

  const { signal: externalSignal, timeoutMs = DEFAULT_TIMEOUT_MS } = options

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

  // Si l'appelant fournit son propre signal, on chaîne les abort
  const onExternalAbort = () => controller.abort()
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort()
    else externalSignal.addEventListener('abort', onExternalAbort, { once: true })
  }

  try {
    const url = `${OFF_BASE_URL}/${encodeURIComponent(cleaned)}.json?fields=${OFF_FIELDS}`

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': USER_AGENT,
      },
      signal: controller.signal,
    })

    if (!response.ok) {
      if (import.meta.env.DEV) {
        console.warn(`[OpenFoodFacts] HTTP ${response.status} pour ${cleaned}`)
      }
      return { ...EMPTY_RESULT }
    }

    const data = await response.json()

    // status === 1 → produit trouvé ; status === 0 → inconnu
    if (data?.status !== 1 || !data?.product) {
      return { ...EMPTY_RESULT }
    }

    return normalizeProduct(data.product)
  } catch (error) {
    if (import.meta.env.DEV) {
      console.warn('[OpenFoodFacts] Erreur réseau :', error?.message || error)
    }
    return { ...EMPTY_RESULT }
  } finally {
    clearTimeout(timeoutId)
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort)
    }
  }
}

// ============================================================
// Recherche par nom de produit (utile pour l'enrichissement
// post-OCR : Pixtral nous donne juste le nom français lu sur le
// ticket, on cherche la meilleure correspondance OFF pour
// récupérer la photo + la marque réelles).
//
// On utilise Search-a-licious (l'infra Elasticsearch d'OFF) plutôt
// que l'ancien cgi/search.pl qui est régulièrement en panne et n'a
// pas de tri par pertinence par défaut.
// Doc : https://search.openfoodfacts.org/docs
// ============================================================

const OFF_SEARCH_URL = 'https://search.openfoodfacts.org/search'

const SEARCH_FIELDS = [
  'product_name',
  'product_name_fr',
  'brands',
  'image_front_url',
  'image_front_small_url',
  'image_url',
  'categories',
  'categories_tags',
].join(',')

/**
 * Nettoie un nom de produit pour la recherche OFF :
 * - retire les chiffres de quantité ("Pain 500G" → "Pain")
 * - normalise les espaces multiples
 * - tronque à 60 caractères (au-delà la pertinence chute)
 *
 * @param {string} raw
 * @returns {string|null}
 */
function sanitizeQuery(raw) {
  if (!raw || typeof raw !== 'string') return null
  const cleaned = raw
    // Retire les indications de poids/volume courantes : 500g, 1.5L, 6x125g, etc.
    .replace(/\b\d+([.,]\d+)?\s?(g|kg|ml|cl|l|x)\b/gi, ' ')
    // Retire les caractères techniques superflus
    .replace(/[^\p{L}\p{N}\s'-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60)
  return cleaned.length >= 2 ? cleaned : null
}

/**
 * Cherche un produit OpenFoodFacts par nom (texte libre).
 *
 * Ne lève jamais d'erreur réseau : retourne `{ found: false }` si :
 * - la requête est vide
 * - aucun résultat
 * - réseau / timeout / erreur HTTP
 *
 * @param {string} name - Nom du produit en français (ex: "Pain complet")
 * @param {{ signal?: AbortSignal, timeoutMs?: number }} [options]
 * @returns {Promise<{ name: string|null, brand: string|null, image: string|null, category: string|null, found: boolean }>}
 */
export async function searchProductByName(name, options = {}) {
  const query = sanitizeQuery(name)
  if (!query) return { ...EMPTY_RESULT }

  const { signal: externalSignal, timeoutMs = DEFAULT_TIMEOUT_MS } = options

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

  const onExternalAbort = () => controller.abort()
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort()
    else externalSignal.addEventListener('abort', onExternalAbort, { once: true })
  }

  try {
    // Search-a-licious n'autorise que POST en cross-origin (CORS).
    // On demande 5 résultats pour pouvoir tomber sur le 1ᵉʳ qui a
    // effectivement une image (certains produits populaires n'ont
    // pas de photo téléchargée).
    const response = await fetch(OFF_SEARCH_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'User-Agent': USER_AGENT,
      },
      body: JSON.stringify({
        q: query,
        page_size: 5,
        fields: SEARCH_FIELDS.split(','),
      }),
      signal: controller.signal,
    })

    if (!response.ok) {
      if (import.meta.env.DEV) {
        console.warn(`[OpenFoodFacts] search HTTP ${response.status} pour "${query}"`)
      }
      return { ...EMPTY_RESULT }
    }

    const data = await response.json()
    const hits = Array.isArray(data?.hits) ? data.hits : []
    if (hits.length === 0) return { ...EMPTY_RESULT }

    // Préférer la 1ʳᵉ correspondance qui a une image, sinon la 1ʳᵉ tout court
    const withImage = hits.find(
      (h) => h?.image_front_url || h?.image_front_small_url || h?.image_url
    )
    return normalizeProduct(withImage ?? hits[0])
  } catch (error) {
    if (import.meta.env.DEV) {
      console.warn('[OpenFoodFacts] search erreur :', error?.message || error)
    }
    return { ...EMPTY_RESULT }
  } finally {
    clearTimeout(timeoutId)
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort)
    }
  }
}

export default fetchProductByBarcode
