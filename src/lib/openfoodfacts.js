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
    const parts = fallback.split(',').map((p) => p.trim()).filter(Boolean)
    return parts[parts.length - 1] || null
  }

  return null
}

/**
 * Extrait la marque (premier élément si liste séparée par virgules)
 * @param {{ brands?: string }} product
 * @returns {string|null}
 */
function extractBrand(product) {
  const brands = pickFirstNonEmpty(product?.brands)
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
      product?.generic_name,
    ),
    brand: extractBrand(product),
    image: pickFirstNonEmpty(
      product?.image_front_url,
      product?.image_front_small_url,
      product?.image_url,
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

export default fetchProductByBarcode
