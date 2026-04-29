import { useEffect, useRef, useState } from 'react'
import { Camera, AlertTriangle } from 'lucide-react'
import Modal from '../ui/Modal.jsx'
import Button from '../ui/Button.jsx'
import {
  createBarcodeReader,
  isCameraSupported,
  listCameras,
  pickRearCamera,
} from '../../lib/barcode-scanner.js'

/**
 * Modale de scan code-barres.
 * - Demande la permission caméra à l'ouverture
 * - Privilégie la caméra arrière sur mobile
 * - Stoppe le flux dès qu'un code-barres est détecté
 *
 * @param {object} props
 * @param {boolean} props.isOpen
 * @param {() => void} props.onClose
 * @param {(barcode: string) => void} props.onDetected
 */
export default function BarcodeScanner({ isOpen, onClose, onDetected }) {
  const videoRef = useRef(null)
  const controlsRef = useRef(null)
  const onDetectedRef = useRef(onDetected)

  const [error, setError] = useState(null)
  const [starting, setStarting] = useState(true)

  useEffect(() => {
    onDetectedRef.current = onDetected
  }, [onDetected])

  useEffect(() => {
    if (!isOpen) return undefined

    if (!isCameraSupported()) {
      setError(
        "Ton navigateur ne supporte pas l'accès caméra. Saisis le produit manuellement.",
      )
      setStarting(false)
      return undefined
    }

    let cancelled = false
    let detected = false
    setStarting(true)
    setError(null)

    const reader = createBarcodeReader()

    const start = async () => {
      try {
        const devices = await listCameras()
        if (cancelled) return

        if (!devices.length) {
          setError('Aucune caméra détectée sur cet appareil.')
          setStarting(false)
          return
        }

        const camera = pickRearCamera(devices)

        const controls = await reader.decodeFromVideoDevice(
          camera?.deviceId ?? undefined,
          videoRef.current,
          (result) => {
            if (!result || detected) return
            detected = true
            const text = result.getText()
            controls.stop()
            onDetectedRef.current?.(text)
          },
        )

        if (cancelled) {
          controls.stop()
          return
        }

        controlsRef.current = controls
        setStarting(false)
      } catch (err) {
        if (cancelled) return
        const message =
          err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError'
            ? "L'accès à la caméra a été refusé. Autorise-le dans les paramètres du navigateur."
            : err?.message || "Impossible d'initialiser la caméra."
        if (import.meta.env.DEV) {
          console.warn('[BarcodeScanner] init failed:', err)
        }
        setError(message)
        setStarting(false)
      }
    }

    start()

    return () => {
      cancelled = true
      controlsRef.current?.stop()
      controlsRef.current = null
    }
  }, [isOpen])

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Scanner un code-barres"
      size="md"
    >
      <div className="space-y-4">
        <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-black">
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className="absolute inset-0 h-full w-full object-cover"
          />

          {/* Cadre de visée */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            <div className="h-1/3 w-3/4 rounded-2xl border-2 border-brand-500 shadow-[0_0_0_2000px_rgba(0,0,0,0.45)]" />
          </div>

          {starting && !error && (
            <div className="absolute inset-x-0 bottom-3 flex justify-center">
              <span className="rounded-full bg-black/60 px-3 py-1 text-xs font-medium text-white">
                Démarrage de la caméra…
              </span>
            </div>
          )}
        </div>

        {error ? (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl bg-dlc-urgent/10 dark:bg-dlc-urgent/20 p-3 text-sm text-gray-900 dark:text-white"
          >
            <AlertTriangle
              size={18}
              className="mt-0.5 shrink-0 text-dlc-urgent"
              aria-hidden="true"
            />
            <p>{error}</p>
          </div>
        ) : (
          <p className="flex items-center justify-center gap-2 text-sm text-gray-600 dark:text-gray-400">
            <Camera size={16} aria-hidden="true" />
            Centre le code-barres dans le cadre vert
          </p>
        )}

        <div className="flex justify-end">
          <Button variant="secondary" onClick={onClose}>
            Fermer
          </Button>
        </div>
      </div>
    </Modal>
  )
}
