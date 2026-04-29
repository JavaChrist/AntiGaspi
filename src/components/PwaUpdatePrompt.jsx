import { useEffect } from 'react'
import { toast } from 'sonner'
import { useRegisterSW } from 'virtual:pwa-register/react'

/**
 * Détecte les mises à jour du service worker et propose à l'utilisateur
 * de recharger l'app pour récupérer la nouvelle version.
 *
 * Sans ce mécanisme, le mobile peut rester bloqué sur une vieille version
 * cachée du SW lorsqu'un nouveau déploiement Vercel arrive.
 */
export default function PwaUpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError(err) {
      if (import.meta.env.DEV) {
        console.warn('[PWA] enregistrement SW raté :', err)
      }
    },
  })

  useEffect(() => {
    if (!needRefresh) return
    toast.info('Une nouvelle version est disponible', {
      duration: Infinity,
      action: {
        label: 'Mettre à jour',
        onClick: () => {
          setNeedRefresh(false)
          updateServiceWorker(true)
        },
      },
      onDismiss: () => setNeedRefresh(false),
    })
  }, [needRefresh, setNeedRefresh, updateServiceWorker])

  return null
}
