import { useCallback, useState } from 'react'
import { compressImage, scanReceipt } from '../services/receipts.js'
import { trackEvent, Events } from '../lib/analytics.js'

/**
 * Hook AntiGaspi — Scan d'un ticket de caisse via OCR Mistral Pixtral.
 *
 * - scan(file)  : compresse l'image puis l'envoie à l'Edge Function
 * - reset()     : remet à zéro résultat et erreur
 *
 * @returns {{
 *   scanning: boolean,
 *   result: import('../services/receipts.js').ScannedReceipt|null,
 *   error: Error|null,
 *   scan: (file: File|Blob) => Promise<import('../services/receipts.js').ScannedReceipt>,
 *   reset: () => void,
 * }}
 */
export function useReceiptScan() {
  const [scanning, setScanning] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)

  const scan = useCallback(async (file) => {
    setScanning(true)
    setError(null)
    setResult(null)

    try {
      const startedAt = Date.now()
      const dataUrl = await compressImage(file)
      const data = await scanReceipt(dataUrl)
      setResult(data)

      trackEvent(Events.ReceiptScanned, {
        items_count: data.items?.length ?? 0,
        store: data.store_name || 'unknown',
        duration_ms: Date.now() - startedAt,
        is_premium: data.quota?.is_premium ? 'yes' : 'no',
      })

      return data
    } catch (err) {
      const wrapped = err instanceof Error ? err : new Error(String(err))
      setError(wrapped)
      throw wrapped
    } finally {
      setScanning(false)
    }
  }, [])

  const reset = useCallback(() => {
    setResult(null)
    setError(null)
  }, [])

  return { scanning, result, error, scan, reset }
}

export default useReceiptScan
