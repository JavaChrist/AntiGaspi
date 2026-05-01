import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import {
  LogOut,
  User,
  Settings as SettingsIcon,
  ChefHat,
  ShoppingCart,
  BarChart3,
  Users,
  Crown,
  LayoutDashboard,
  Info,
  Menu,
  X,
  CalendarDays,
  Gift,
} from 'lucide-react'
import ThemeToggle from '../ui/ThemeToggle.jsx'
import Button from '../ui/Button.jsx'
import { useAuth } from '../../contexts/AuthContext.jsx'
import { toast } from 'sonner'

const NAV_ITEMS = [
  { to: '/', label: 'Tableau de bord', icon: LayoutDashboard, end: true },
  { to: '/menus', label: 'Menus', icon: CalendarDays },
  { to: '/recipes', label: 'Recettes', icon: ChefHat },
  { to: '/shopping', label: 'Courses', icon: ShoppingCart },
  { to: '/stats', label: 'Stats', icon: BarChart3 },
  { to: '/household', label: 'Foyer', icon: Users },
  { to: '/parrainage', label: 'Parrainage', icon: Gift, mobileOnly: true },
  { to: '/premium', label: 'Premium', icon: Crown, accent: true },
  { to: '/about', label: 'À propos', icon: Info },
]

export default function Header() {
  const { user, isAuthenticated, signOut } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()

  // Fermer le menu au changement de page
  useEffect(() => {
    setMenuOpen(false)
  }, [location.pathname])

  // Bloquer le scroll du body quand le menu est ouvert
  useEffect(() => {
    if (menuOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [menuOpen])

  const handleSignOut = async () => {
    try {
      await signOut()
      toast.success('Vous êtes déconnecté')
    } catch {
      toast.error('Erreur lors de la déconnexion')
    }
  }

  return (
    <header className="sticky top-0 z-40 bg-light-base/80 dark:bg-dark-base/80 backdrop-blur-md border-b border-light-border dark:border-dark-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
        {/* Logo + nom de l'app */}
        <Link to="/" className="flex items-center gap-2 font-bold text-lg min-w-0 shrink-0">
          <img src="/icones/logo-64.png" alt="" className="w-8 h-8 shrink-0" />
          <span className="text-gray-900 dark:text-white truncate">
            {import.meta.env.VITE_APP_NAME || 'AntiGaspi'}
          </span>
        </Link>

        {/* Navigation desktop */}
        {isAuthenticated && (
          <nav className="hidden lg:flex items-center gap-1 flex-1 justify-center">
            {NAV_ITEMS.filter((item) => !item.mobileOnly).map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `px-3 py-2 rounded-xl font-medium text-sm transition inline-flex items-center gap-1.5 ${
                    isActive
                      ? 'text-brand-500'
                      : item.accent
                        ? 'text-amber-500 hover:text-amber-400'
                        : 'text-gray-600 dark:text-gray-300 hover:text-brand-500'
                  }`
                }
              >
                {item.icon && <item.icon size={18} aria-hidden="true" />}
                {item.label}
              </NavLink>
            ))}
          </nav>
        )}

        {/* Actions à droite */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <ThemeToggle />
          {isAuthenticated ? (
            <>
              {/* Paramètres + Déconnexion : visibles sur tous écrans pour rester accessibles */}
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
              {/* Hamburger mobile/tablette */}
              <button
                onClick={() => setMenuOpen((v) => !v)}
                className="lg:hidden p-2 rounded-xl text-gray-600 dark:text-gray-300 hover:bg-light-hover dark:hover:bg-dark-hover hover:text-brand-500 transition"
                aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
                aria-expanded={menuOpen}
                aria-controls="mobile-nav-drawer"
              >
                {menuOpen ? <X size={22} /> : <Menu size={22} />}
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

      {/* Drawer mobile/tablette */}
      {isAuthenticated && menuOpen && (
        <>
          <div
            className="lg:hidden fixed inset-0 top-16 bg-black/40 backdrop-blur-sm z-30"
            onClick={() => setMenuOpen(false)}
            aria-hidden="true"
          />
          <nav
            id="mobile-nav-drawer"
            className="lg:hidden absolute top-full inset-x-0 bg-light-base dark:bg-dark-base border-b border-light-border dark:border-dark-border shadow-2xl z-40 max-h-[calc(100vh-4rem)] overflow-y-auto"
          >
            <ul className="max-w-7xl mx-auto px-4 sm:px-6 py-4 grid grid-cols-2 sm:grid-cols-3 gap-2">
              {NAV_ITEMS.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `flex items-center gap-2 px-4 py-3 rounded-xl font-medium transition ${
                        isActive
                          ? 'bg-brand-500/10 text-brand-500'
                          : item.accent
                            ? 'text-amber-500 hover:bg-amber-500/10'
                            : 'text-gray-700 dark:text-gray-300 hover:bg-light-hover dark:hover:bg-dark-hover'
                      }`
                    }
                  >
                    {item.icon && <item.icon size={18} aria-hidden="true" />}
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </>
      )}
    </header>
  )
}
