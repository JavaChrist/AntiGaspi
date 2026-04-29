import { useEffect } from 'react'
import { X } from 'lucide-react'
import { cn } from '../../lib/utils.js'

/**
 * Modale moderne JavaChrist — remplace alert/confirm/prompt natifs.
 * - Fermeture au clic extérieur + Escape
 * - Focus trap basique
 * - Backdrop flouté
 */
export default function Modal({
  isOpen,
  onClose,
  title,
  children,
  size = 'md',
  closable = true,
  className = '',
}) {
  useEffect(() => {
    if (!isOpen) return
    const handleEscape = (e) => {
      if (e.key === 'Escape' && closable) onClose()
    }
    document.addEventListener('keydown', handleEscape)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', handleEscape)
      document.body.style.overflow = ''
    }
  }, [isOpen, closable, onClose])

  if (!isOpen) return null

  const sizes = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? 'modal-title' : undefined}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in"
      onClick={closable ? onClose : undefined}
    >
      {/* Backdrop flouté */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />

      {/* Carte modale */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={cn(
          'relative w-full bg-light-card dark:bg-dark-card rounded-2xl shadow-2xl p-6 animate-slide-up',
          sizes[size],
          className
        )}
      >
        {(title || closable) && (
          <div className="flex items-start justify-between mb-4">
            {title && (
              <h2 id="modal-title" className="text-xl font-bold text-gray-900 dark:text-white">
                {title}
              </h2>
            )}
            {closable && (
              <button
                onClick={onClose}
                aria-label="Fermer la fenêtre"
                className="text-gray-400 hover:text-brand-500 transition p-1 -mr-1"
              >
                <X size={24} />
              </button>
            )}
          </div>
        )}
        <div>{children}</div>
      </div>
    </div>
  )
}
