import { useState, forwardRef } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { cn } from '../../lib/utils.js'

/**
 * Input mot de passe avec toggle œil OBLIGATOIRE (règle JavaChrist).
 * Voir CLAUDE.md §3.4
 */
const PasswordInput = forwardRef(function PasswordInput(
  { label, error, className = '', id, ...props },
  ref
) {
  const [show, setShow] = useState(false)
  const inputId = id || `pwd-${Math.random().toString(36).slice(2, 9)}`

  return (
    <div className="space-y-2">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-sm font-semibold text-gray-900 dark:text-white"
        >
          {label}
        </label>
      )}
      <div className="relative">
        <input
          ref={ref}
          id={inputId}
          type={show ? 'text' : 'password'}
          className={cn(
            'w-full bg-light-input dark:bg-dark-input rounded-xl px-4 py-3 pr-12 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 transition focus:ring-2 focus:ring-brand-500 outline-none',
            error && 'ring-2 ring-red-500',
            className
          )}
          {...props}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-brand-500 transition p-1"
        >
          {show ? <EyeOff size={20} /> : <Eye size={20} />}
        </button>
      </div>
      {error && <p className="text-sm text-red-500">{error}</p>}
    </div>
  )
})

export default PasswordInput
