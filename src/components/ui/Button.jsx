import { Loader2 } from 'lucide-react'
import { cn } from '../../lib/utils.js'

/**
 * Bouton JavaChrist — variantes : primary | secondary | ghost | danger
 */
export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  icon: Icon,
  className = '',
  disabled,
  type = 'button',
  ...props
}) {
  const variants = {
    primary: 'bg-brand-500 hover:bg-brand-600 text-white',
    secondary:
      'bg-light-input dark:bg-dark-input hover:bg-light-hover dark:hover:bg-dark-hover text-gray-900 dark:text-white',
    ghost:
      'bg-transparent hover:bg-light-hover dark:hover:bg-dark-hover text-gray-900 dark:text-white',
    danger: 'bg-red-500 hover:bg-red-600 text-white',
  }

  const sizes = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-6 py-3',
    lg: 'px-8 py-4 text-lg',
  }

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {loading ? (
        <Loader2 size={18} className="animate-spin" />
      ) : Icon ? (
        <Icon size={18} />
      ) : null}
      {children}
    </button>
  )
}
