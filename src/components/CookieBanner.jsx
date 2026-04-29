import { useEffect, useState } from 'react'
import { Cookie } from 'lucide-react'
import Button from './ui/Button.jsx'

const STORAGE_KEY = 'javachrist-consent'

/**
 * Bannière cookies maison RGPD-friendly.
 * Si tu n'utilises QUE Plausible (sans cookies), cette bannière reste informative.
 * Voir CLAUDE.md §10 — Conformité RGPD.
 */
export default function CookieBanner() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (!saved) setVisible(true)
  }, [])

  const accept = () => {
    localStorage.setItem(STORAGE_KEY, 'accepted')
    setVisible(false)
  }

  const decline = () => {
    localStorage.setItem(STORAGE_KEY, 'declined')
    setVisible(false)
  }

  if (!visible) return null

  return (
    <div
      role="dialog"
      aria-label="Bannière de consentement cookies"
      className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:max-w-md z-40 animate-slide-up"
    >
      <div className="bg-light-card dark:bg-dark-card rounded-2xl shadow-2xl border border-light-border dark:border-dark-border p-5">
        <div className="flex gap-3 mb-4">
          <Cookie className="text-brand-500 flex-shrink-0" size={24} />
          <div>
            <h3 className="font-semibold text-gray-900 dark:text-white mb-1">
              Cookies & vie privée
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
              Nous utilisons uniquement des statistiques anonymes (Plausible) sans cookie traceur.
              Aucune donnée n'est partagée avec des tiers publicitaires.
            </p>
          </div>
        </div>
        <div className="flex gap-2 justify-end">
          <Button variant="ghost" size="sm" onClick={decline}>
            Refuser
          </Button>
          <Button variant="primary" size="sm" onClick={accept}>
            Accepter
          </Button>
        </div>
      </div>
    </div>
  )
}
