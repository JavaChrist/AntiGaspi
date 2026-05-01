import { supabase } from '../lib/supabase.js'

/**
 * Service AntiGaspi — Scan ticket de caisse OCR.
 *
 * - compressImage(file) : redimensionne et compresse une image avant
 *   envoi (cible : ~1 MB max pour rester loin de la limite serveur).
 * - scanReceipt(dataUrl) : invoque l'Edge Function `scan-receipt` qui
 *   utilise Mistral Pixtral pour parser l'image et renvoyer la liste
 *   des produits.
 */

/**
 * Réponse de l'Edge Function scan-receipt.
 *
 * @typedef {object} ScannedReceipt
 * @property {string|null} store_name
 * @property {number|null} total_eur
 * @property {string|null} scanned_at
 * @property {Array<ScannedItem>} items
 * @property {object} quota
 * @property {number|null} quota.used
 * @property {number|null} quota.limit
 * @property {boolean} quota.is_premium
 *
 * @typedef {object} ScannedItem
 * @property {string} name
 * @property {number} quantity
 * @property {string} unit
 * @property {number|null} price_eur
 * @property {string} category
 */

// Cible de compression : 1600px max sur le plus grand côté
// (suffisant pour un OCR Pixtral, tout en restant léger).
const MAX_IMAGE_DIMENSION = 1600
const JPEG_QUALITY = 0.82

/**
 * Compresse une image (File ou Blob) côté navigateur.
 * Le but : rester bien en dessous des 4 MB max acceptés par
 * l'Edge Function, tout en gardant un OCR de qualité.
 *
 * @param {File|Blob} file
 * @returns {Promise<string>} Data URL JPEG compressée
 */
export async function compressImage(file) {
  if (!file) throw new Error('Image manquante')
  if (!file.type?.startsWith('image/')) {
    throw new Error('Fichier non reconnu comme image')
  }

  // Charge l'image dans un objet Image pour récupérer ses dimensions natives
  const dataUrl = await readFileAsDataURL(file)
  const img = await loadImage(dataUrl)

  // Calcule les nouvelles dimensions tout en préservant le ratio
  const { width: srcW, height: srcH } = img
  let dstW = srcW
  let dstH = srcH
  if (srcW > MAX_IMAGE_DIMENSION || srcH > MAX_IMAGE_DIMENSION) {
    if (srcW >= srcH) {
      dstW = MAX_IMAGE_DIMENSION
      dstH = Math.round((srcH * MAX_IMAGE_DIMENSION) / srcW)
    } else {
      dstH = MAX_IMAGE_DIMENSION
      dstW = Math.round((srcW * MAX_IMAGE_DIMENSION) / srcH)
    }
  }

  const canvas = document.createElement('canvas')
  canvas.width = dstW
  canvas.height = dstH
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D indisponible sur ce navigateur')

  // Fond blanc — utile si l'image source a de la transparence (PNG)
  // pour éviter les surprises de rendu côté Pixtral.
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, dstW, dstH)
  ctx.drawImage(img, 0, 0, dstW, dstH)

  return canvas.toDataURL('image/jpeg', JPEG_QUALITY)
}

function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Lecture du fichier impossible'))
    reader.readAsDataURL(file)
  })
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Image illisible'))
    img.src = src
  })
}

/**
 * Tente d'extraire un message d'erreur lisible quand l'Edge Function
 * répond en non-2xx. Le SDK Supabase masque le body derrière un
 * message générique sinon.
 *
 * @param {any} error
 * @returns {Promise<{ message: string, status: number|undefined, body: any }>}
 */
async function extractFunctionError(error) {
  const ctx = error?.context
  const status = typeof ctx?.status === 'number' ? ctx.status : undefined
  const fallbackMessage = error?.message || 'Erreur lors du scan'

  if (!ctx) return { message: fallbackMessage, status, body: null }

  const tryParse = async (response) => {
    try {
      return await response.json()
    } catch {
      try {
        const txt = await response.text()
        return txt ? { error: txt } : null
      } catch {
        return null
      }
    }
  }

  let body = null
  try {
    if (typeof ctx.clone === 'function') {
      body = await tryParse(ctx.clone())
    } else if (typeof ctx.json === 'function') {
      body = await tryParse(ctx)
    }
  } catch {
    // ignore
  }

  const message = (body && typeof body === 'object' && body.error) || fallbackMessage

  return { message, status, body }
}

/**
 * Envoie une image (data URL JPEG) à l'Edge Function `scan-receipt`
 * et renvoie la liste structurée des produits.
 *
 * @param {string} imageDataUrl
 * @returns {Promise<ScannedReceipt>}
 */
export async function scanReceipt(imageDataUrl) {
  if (!imageDataUrl?.startsWith('data:image/')) {
    throw new Error('Image invalide (data URL attendue)')
  }

  const { data, error } = await supabase.functions.invoke('scan-receipt', {
    body: { image: imageDataUrl },
  })

  if (error) {
    const { message, status, body } = await extractFunctionError(error)

    if (import.meta.env.DEV) {
      console.warn('[scanReceipt] edge function error', {
        status,
        message,
        body,
      })
    }

    const wrapped = new Error(message)
    wrapped.status = status
    if (body?.quota) wrapped.quota = body.quota
    wrapped.cause = error
    throw wrapped
  }

  if (!data || !Array.isArray(data.items) || data.items.length === 0) {
    throw new Error('Aucun produit reconnu sur ce ticket')
  }

  return data
}
