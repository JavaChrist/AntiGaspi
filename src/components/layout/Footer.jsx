import { Link } from 'react-router-dom'

export default function Footer() {
  const year = new Date().getFullYear()

  return (
    <footer className="border-t border-light-border dark:border-dark-border bg-light-card dark:bg-dark-card mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
          {/* Liens légaux */}
          <nav className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-gray-600 dark:text-gray-400">
            <Link to="/mentions-legales" className="hover:text-brand-500 transition">
              Mentions légales
            </Link>
            <Link to="/politique-confidentialite" className="hover:text-brand-500 transition">
              Confidentialité
            </Link>
            <Link to="/cgu" className="hover:text-brand-500 transition">
              CGU
            </Link>
            <Link to="/about" className="hover:text-brand-500 transition">
              À propos
            </Link>
          </nav>

          {/* Copyright avec logo JavaChrist + avatar Christian (discrets) */}
          <div className="flex items-center justify-center gap-2 text-sm text-gray-600 dark:text-gray-400">
            <span>© {year}</span>
            <img
              src="/icones/avatar-christian.png"
              alt=""
              title="Made by Christian"
              className="w-6 h-6 rounded-full"
            />
            <span>Made by</span>
            <a
              href="https://javachrist.fr"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-brand-500 hover:text-brand-400 transition flex items-center gap-1"
            >
              <img
                src="/icones/logo-javachrist.png"
                alt=""
                className="h-4 w-auto"
              />
              JavaChrist
            </a>
          </div>

          {/* Contact */}
          <div className="text-sm text-gray-600 dark:text-gray-400 md:text-right">
            <a
              href="mailto:contact@javachrist.fr"
              className="hover:text-brand-500 transition"
            >
              contact@javachrist.fr
            </a>
          </div>
        </div>
      </div>
    </footer>
  )
}
