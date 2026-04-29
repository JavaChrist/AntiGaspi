import { Link } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { Home } from 'lucide-react'
import Button from '../components/ui/Button.jsx'

export default function NotFound() {
  return (
    <>
      <Helmet>
        <title>Page introuvable — JavaChrist</title>
      </Helmet>

      <div className="min-h-[calc(100vh-12rem)] flex items-center justify-center px-4 py-16 text-center">
        <div className="max-w-md">
          <img
            src="/icones/avatar-christian.png"
            alt=""
            className="w-32 h-32 mx-auto rounded-full mb-6 opacity-90"
          />
          <h1 className="text-7xl font-bold text-brand-500 mb-2">404</h1>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-3">
            Page introuvable
          </h2>
          <p className="text-gray-600 dark:text-gray-400 mb-8">
            Oups, cette page n'existe pas (ou plus). Pas de panique, vous pouvez retourner à
            l'accueil en un clic.
          </p>
          <Link to="/">
            <Button icon={Home}>Retour à l'accueil</Button>
          </Link>
        </div>
      </div>
    </>
  )
}
