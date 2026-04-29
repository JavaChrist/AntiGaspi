import { BrowserMultiFormatReader } from '@zxing/browser'

/**
 * Wrapper minimaliste autour de @zxing/browser.
 * Le contrôle du cycle de vie (start/stop, useEffect) reste côté composant.
 */

/**
 * Liste les caméras disponibles sur l'appareil.
 * Demande implicitement l'accès caméra à l'utilisateur (premier appel).
 * @returns {Promise<MediaDeviceInfo[]>}
 */
export async function listCameras() {
  return BrowserMultiFormatReader.listVideoInputDevices()
}

/**
 * Sélectionne la caméra arrière (mobile) si disponible, sinon la première.
 * @param {MediaDeviceInfo[]} devices
 * @returns {MediaDeviceInfo|null}
 */
export function pickRearCamera(devices) {
  if (!devices?.length) return null
  return (
    devices.find((d) => /back|rear|environment|arrière/i.test(d.label || '')) ??
    devices[0]
  )
}

/**
 * Crée un nouveau lecteur multi-format (EAN, UPC, QR, Code128, etc.)
 * @returns {BrowserMultiFormatReader}
 */
export function createBarcodeReader() {
  return new BrowserMultiFormatReader()
}

/**
 * Détermine si le navigateur supporte l'accès caméra.
 * @returns {boolean}
 */
export function isCameraSupported() {
  return Boolean(
    typeof navigator !== 'undefined' &&
      navigator.mediaDevices?.getUserMedia,
  )
}
