import { Sun, Moon } from 'lucide-react'
import { useTheme } from '../../contexts/ThemeContext.jsx'

export default function ThemeToggle() {
  const { isDark, toggle } = useTheme()

  return (
    <button
      onClick={toggle}
      aria-label={isDark ? 'Passer en mode clair' : 'Passer en mode sombre'}
      title={isDark ? 'Mode clair' : 'Mode sombre'}
      className="p-2 rounded-xl text-gray-600 dark:text-gray-300 hover:bg-light-hover dark:hover:bg-dark-hover hover:text-brand-500 dark:hover:text-brand-500 transition-all"
    >
      {isDark ? <Sun size={20} /> : <Moon size={20} />}
    </button>
  )
}
