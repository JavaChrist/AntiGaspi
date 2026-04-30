import { useEffect, useRef, useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { Link, useNavigate } from 'react-router-dom'
import { Crown, Loader2, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import Button from '../components/ui/Button.jsx'
import { useSubscription } from '../hooks/useSubscription.js'
import { trackEvent, Events } from '../lib/analytics.js'

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Page d'atterrissage après le retour Mollie.
 *
 * Mollie n'a pas d'URL d'annulation séparée : que l'utilisateur ait payé
 * ou cliqué « Page précédente », il atterrit ici. On fait donc un check
 * actif côté Mollie via l'Edge Function `mollie-check-payment-status` :
 *  - paid     → on attend que le webhook bascule la subscription en active
 *  - pending  → on poll quelques fois encore
 *  - canceled → on prévient l'utilisateur et on revient sur /premium
 */
export default function PremiumSuccess() {
  const navigate = useNavigate()
  const { isPremium, checkPaymentStatus } = useSubscription()
  const [phase, setPhase] = useState('checking')
  const startedRef = useRef(false)

  const trackedRef = useRef(false)
  useEffect(() => {
    if (isPremium) {
      if (!trackedRef.current) {
        trackedRef.current = true
        trackEvent(Events.PremiumActivated)
      }
      const t = setTimeout(() => navigate('/premium', { replace: true }), 1500)
      return () => clearTimeout(t)
    }
    return undefined
  }, [isPremium, navigate])

  useEffect(() => {
    if (isPremium) return undefined
    if (startedRef.current) return undefined
    startedRef.current = true

    let cancelled = false

    const finishCanceled = (message) => {
      if (cancelled) return
      toast.info(message)
      navigate('/premium', { replace: true })
    }

    const run = async () => {
      const delays = [3000, 4000, 5000, 6000]
      for (let i = 0; i < delays.length; i += 1) {
        await sleep(delays[i])
        if (cancelled) return

        let status
        try {
          status = await checkPaymentStatus()
        } catch {
          continue
        }
        if (cancelled) return

        if (status === 'paid') {
          setPhase('paid_waiting')
          continue
        }
        if (status === 'canceled' || status === 'failed') {
          finishCanceled(
            status === 'failed'
              ? 'Le paiement a échoué. Tu peux réessayer quand tu veux.'
              : 'Paiement non finalisé. Tu peux retenter à tout moment.',
          )
          return
        }
        if (status === 'none') {
          finishCanceled('Aucun paiement en cours détecté.')
          return
        }
        setPhase('pending')
      }

      if (cancelled) return
      toast.info(
        'Le paiement met plus de temps que prévu. Réessaie dans quelques instants.',
      )
      navigate('/premium', { replace: true })
    }

    run()

    return () => {
      cancelled = true
    }
  }, [isPremium, checkPaymentStatus, navigate])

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
                {phase === 'paid_waiting'
                  ? 'Paiement reçu, on active ton compte…'
                  : 'Vérification du paiement…'}
              </h1>
              <p className="text-gray-600 dark:text-gray-400">
                {phase === 'paid_waiting'
                  ? 'Mollie a confirmé ton paiement. On finalise l’activation, ça peut prendre quelques secondes.'
                  : 'On regarde du côté de Mollie où en est ton paiement. Si tu n’as pas finalisé, on te ramènera automatiquement à la page Premium.'}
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
