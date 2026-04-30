import { Link } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { Home, Refrigerator } from 'lucide-react'
import Button from '../components/ui/Button.jsx'

export default function NotFound() {
  return (
    <>
      <Helmet>
        <title>Page introuvable — AntiGaspi</title>
      </Helmet>

      <div className="min-h-[calc(100vh-12rem)] flex items-center justify-center px-4 py-16 text-center">
        <div className="max-w-md">
          <img
            src="/icones/avatar-christian.png"
            alt=""
            className="w-32 h-32 mx-auto rounded-full mb-6 opacity-90 shadow-xl"
          />
          <h1 className="text-7xl font-bold text-brand-500 mb-2">404</h1>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-3">
            Cette page a été gaspillée&nbsp;!
          </h2>
          <p className="text-gray-600 dark:text-gray-400 mb-8 leading-relaxed">
            Pas de panique, on ne va pas la jeter pour autant. Reviens à
            l'accueil pour retrouver ton frigo, ou ajoute un nouveau produit.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link to="/">
              <Button icon={Home}>Retour au frigo</Button>
            </Link>
            <Link to="/add">
              <Button variant="secondary" icon={Refrigerator}>
                Ajouter un produit
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </>
  )
}
