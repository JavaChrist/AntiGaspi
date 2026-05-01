import { useRef } from 'react'
import { Receipt, Loader2 } from 'lucide-react'
import { cn } from '../../lib/utils.js'

/**
 * Bouton « Scan ticket de caisse ».
 *
 * Ouvre directement le picker fichier natif avec `capture="environment"`
 * pour déclencher l'app caméra arrière sur mobile, ou la galerie sur desktop.
 *
 * @param {object} props
 * @param {(file: File) => void} props.onPick   - Callback déclenché quand le user a choisi une image
 * @param {boolean} [props.scanning]            - Si true, affiche un spinner et désactive le bouton
 * @param {boolean} [props.disabled]
 * @param {string} [props.label]                - Texte du bouton (défaut : « Scan ticket »)
 * @param {string} [props.className]
 */
export default function ReceiptScanner({
  onPick,
  scanning = false,
  disabled = false,
  label = 'Scan ticket de caisse',
  className = '',
}) {
  const inputRef = useRef(null)

  const handleClick = () => {
    if (disabled || scanning) return
    inputRef.current?.click()
  }

  const handleChange = (e) => {
    const file = e.target.files?.[0]
    // On reset la valeur pour permettre de re-sélectionner le même fichier
    e.target.value = ''
    if (file) onPick(file)
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        disabled={disabled || scanning}
        className={cn(
          'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-200 px-6 py-3',
          'bg-light-input dark:bg-dark-input hover:bg-light-hover dark:hover:bg-dark-hover',
          'text-gray-900 dark:text-white border border-light-border dark:border-dark-border',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          className
        )}
        aria-label={label}
      >
        {scanning ? (
          <Loader2 size={18} className="animate-spin" aria-hidden="true" />
        ) : (
          <Receipt size={18} aria-hidden="true" />
        )}
        {scanning ? 'Lecture en cours…' : label}
      </button>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleChange}
        className="hidden"
        aria-hidden="true"
      />
    </>
  )
}
