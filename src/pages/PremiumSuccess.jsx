import { useEffect } from 'react'
import { Helmet } from 'react-helmet-async'
import { Link, useNavigate } from 'react-router-dom'
import { Crown, Loader2, Sparkles } from 'lucide-react'
import Button from '../components/ui/Button.jsx'
import { useSubscription } from '../hooks/useSubscription.js'

/**
 * Page d'atterrissage après le paiement Mollie.
 * Le webhook côté serveur va mettre la subscription en 'active'
 * dès que Mollie confirme le paiement. Ce hook est en realtime,
 * donc on attend que `isPremium` passe à true.
 */
export default function PremiumSuccess() {
  const navigate = useNavigate()
  const { isPremium, isPending, loading } = useSubscription()

  useEffect(() => {
    if (isPremium) {
      const t = setTimeout(() => navigate('/premium', { replace: true }), 2000)
      return () => clearTimeout(t)
    }
    return undefined
  }, [isPremium, navigate])

  return (
    <>
      <Helmet>
        <title>Paiement reçu — AntiGaspi</title>
      </Helmet>

      <div className="max-w-xl mx-auto px-4 py-16 sm:py-24 text-center">
        <div className="rounded-2xl bg-light-card dark:bg-dark-card shadow-xl p-8 space-y-5">
          {isPremium ? (
            <>
              <div className="w-16 h-16 mx-auto rounded-full bg-brand-100 dark:bg-brand-900/30 flex items-center justify-center">
                <Sparkles className="text-brand-500" size={32} aria-hidden="true" />
              </div>
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                Bienvenue dans Premium&nbsp;!
              </h1>
              <p className="text-gray-600 dark:text-gray-400">
                Ton abonnement est actif. Tu peux maintenant générer des recettes à
                volonté et inviter ta famille à partager le frigo.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Link to="/">
                  <Button>Tableau de bord</Button>
                </Link>
                <Link to="/recipes">
                  <Button variant="secondary" icon={Crown}>
                    Générer une recette
                  </Button>
                </Link>
              </div>
            </>
          ) : (
            <>
              <Loader2
                className="text-brand-500 mx-auto animate-spin"
                size={40}
                aria-hidden="true"
              />
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                Confirmation du paiement…
              </h1>
              <p className="text-gray-600 dark:text-gray-400">
                {isPending
                  ? 'Mollie traite ton paiement. Cette page se mettra à jour automatiquement dès que ton abonnement sera actif.'
                  : loading
                    ? 'Vérification du statut de ton abonnement.'
                    : 'Aucune souscription en attente détectée. Si tu viens de payer, attends quelques secondes et rafraîchis la page.'}
              </p>
              <Link to="/premium" className="text-brand-500 hover:underline text-sm">
                Retour à la page Premium
              </Link>
            </>
          )}
        </div>
      </div>
    </>
  )
}
