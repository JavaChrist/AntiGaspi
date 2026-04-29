import { WifiOff } from 'lucide-react'
import { useOnlineStatus } from '../hooks/useOnlineStatus.js'

/**
 * Bandeau orange en haut de l'app quand l'utilisateur est offline.
 * Voir CLAUDE.md §18 — PWA avancée.
 */
export default function OfflineBanner() {
  const isOnline = useOnlineStatus()

  if (isOnline) return null

  return (
    <div
      role="status"
      className="fixed top-0 inset-x-0 z-50 bg-brand-500 text-white text-center py-2 px-4 text-sm font-medium shadow-lg flex items-center justify-center gap-2 animate-slide-up"
    >
      <WifiOff size={16} />
      <span>Vous êtes hors ligne. Les modifications seront synchronisées au retour.</span>
    </div>
  )
}
