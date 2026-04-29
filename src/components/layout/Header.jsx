import { Link, NavLink } from 'react-router-dom'
import { LogOut, User, Settings as SettingsIcon, ChefHat, ShoppingCart, BarChart3, Users, Crown } from 'lucide-react'
import ThemeToggle from '../ui/ThemeToggle.jsx'
import Button from '../ui/Button.jsx'
import { useAuth } from '../../contexts/AuthContext.jsx'
import { toast } from 'sonner'

export default function Header() {
  const { user, isAuthenticated, signOut } = useAuth()

  const handleSignOut = async () => {
    try {
      await signOut()
      toast.success('Vous êtes déconnecté')
    } catch (e) {
      toast.error('Erreur lors de la déconnexion')
    }
  }

  return (
    <header className="sticky top-0 z-40 bg-light-base/80 dark:bg-dark-base/80 backdrop-blur-md border-b border-light-border dark:border-dark-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Logo de l'app (à personnaliser) */}
        <Link to="/" className="flex items-center gap-2 font-bold text-lg">
          <img src="/icones/logo-64.png" alt="" className="w-8 h-8" />
          <span className="text-gray-900 dark:text-white">
            {import.meta.env.VITE_APP_NAME || 'JavaChrist'}
          </span>
        </Link>

        {/* Navigation principale */}
        {isAuthenticated && (
          <nav className="hidden md:flex items-center gap-1">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `px-4 py-2 rounded-xl font-medium transition ${
                  isActive
                    ? 'text-brand-500'
                    : 'text-gray-600 dark:text-gray-300 hover:text-brand-500'
                }`
              }
            >
              Tableau de bord
            </NavLink>
            <NavLink
              to="/recipes"
              className={({ isActive }) =>
                `px-4 py-2 rounded-xl font-medium transition inline-flex items-center gap-1.5 ${
                  isActive
                    ? 'text-brand-500'
                    : 'text-gray-600 dark:text-gray-300 hover:text-brand-500'
                }`
              }
            >
              <ChefHat size={18} aria-hidden="true" />
              Recettes
            </NavLink>
            <NavLink
              to="/shopping"
              className={({ isActive }) =>
                `px-4 py-2 rounded-xl font-medium transition inline-flex items-center gap-1.5 ${
                  isActive
                    ? 'text-brand-500'
                    : 'text-gray-600 dark:text-gray-300 hover:text-brand-500'
                }`
              }
            >
              <ShoppingCart size={18} aria-hidden="true" />
              Courses
            </NavLink>
            <NavLink
              to="/stats"
              className={({ isActive }) =>
                `px-4 py-2 rounded-xl font-medium transition inline-flex items-center gap-1.5 ${
                  isActive
                    ? 'text-brand-500'
                    : 'text-gray-600 dark:text-gray-300 hover:text-brand-500'
                }`
              }
            >
              <BarChart3 size={18} aria-hidden="true" />
              Stats
            </NavLink>
            <NavLink
              to="/household"
              className={({ isActive }) =>
                `px-4 py-2 rounded-xl font-medium transition inline-flex items-center gap-1.5 ${
                  isActive
                    ? 'text-brand-500'
                    : 'text-gray-600 dark:text-gray-300 hover:text-brand-500'
                }`
              }
            >
              <Users size={18} aria-hidden="true" />
              Foyer
            </NavLink>
            <NavLink
              to="/premium"
              className={({ isActive }) =>
                `px-4 py-2 rounded-xl font-medium transition inline-flex items-center gap-1.5 ${
                  isActive
                    ? 'text-brand-500'
                    : 'text-amber-500 hover:text-amber-400'
                }`
              }
            >
              <Crown size={18} aria-hidden="true" />
              Premium
            </NavLink>
            <NavLink
              to="/about"
              className={({ isActive }) =>
                `px-4 py-2 rounded-xl font-medium transition ${
                  isActive
                    ? 'text-brand-500'
                    : 'text-gray-600 dark:text-gray-300 hover:text-brand-500'
                }`
              }
            >
              À propos
            </NavLink>
          </nav>
        )}

        {/* Actions */}
        <div className="flex items-center gap-2">
          {isAuthenticated && (
            <>
              <Link
                to="/recipes"
                className="md:hidden p-2 rounded-xl text-gray-600 dark:text-gray-300 hover:bg-light-hover dark:hover:bg-dark-hover hover:text-brand-500 transition"
                aria-label="Recettes IA"
              >
                <ChefHat size={20} />
              </Link>
              <Link
                to="/shopping"
                className="md:hidden p-2 rounded-xl text-gray-600 dark:text-gray-300 hover:bg-light-hover dark:hover:bg-dark-hover hover:text-brand-500 transition"
                aria-label="Liste de courses"
              >
                <ShoppingCart size={20} />
              </Link>
              <Link
                to="/stats"
                className="md:hidden p-2 rounded-xl text-gray-600 dark:text-gray-300 hover:bg-light-hover dark:hover:bg-dark-hover hover:text-brand-500 transition"
                aria-label="Statistiques"
              >
                <BarChart3 size={20} />
              </Link>
              <Link
                to="/household"
                className="md:hidden p-2 rounded-xl text-gray-600 dark:text-gray-300 hover:bg-light-hover dark:hover:bg-dark-hover hover:text-brand-500 transition"
                aria-label="Mon foyer"
              >
                <Users size={20} />
              </Link>
              <Link
                to="/premium"
                className="md:hidden p-2 rounded-xl text-amber-500 hover:bg-light-hover dark:hover:bg-dark-hover hover:text-amber-400 transition"
                aria-label="Premium"
              >
                <Crown size={20} />
              </Link>
            </>
          )}
          <ThemeToggle />
          {isAuthenticated ? (
            <>
              <Link
                to="/settings"
                className="p-2 rounded-xl text-gray-600 dark:text-gray-300 hover:bg-light-hover dark:hover:bg-dark-hover hover:text-brand-500 transition"
                aria-label="Paramètres"
              >
                <SettingsIcon size={20} />
              </Link>
              <button
                onClick={handleSignOut}
                className="p-2 rounded-xl text-gray-600 dark:text-gray-300 hover:bg-light-hover dark:hover:bg-dark-hover hover:text-red-500 transition"
                aria-label="Déconnexion"
                title={user?.email}
              >
                <LogOut size={20} />
              </button>
            </>
          ) : (
            <Link to="/login">
              <Button size="sm" icon={User}>
                Connexion
              </Button>
            </Link>
          )}
        </div>
      </div>
    </header>
  )
}
