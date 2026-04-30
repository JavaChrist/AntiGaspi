import { useEffect, useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Users, Check, X, LogIn } from 'lucide-react'
import { toast } from 'sonner'
import Button from '../components/ui/Button.jsx'
import { useAuth } from '../contexts/AuthContext.jsx'
import { supabase } from '../lib/supabase.js'
import { trackEvent, Events } from '../lib/analytics.js'

export default function InviteAccept() {
  const { token } = useParams()
  const navigate = useNavigate()
  const { isAuthenticated, loading: authLoading, user } = useAuth()

  const [status, setStatus] = useState('idle') // idle | loading | success | error
  const [errorMessage, setErrorMessage] = useState(null)
  const [householdId, setHouseholdId] = useState(null)

  const handleAccept = async () => {
    setStatus('loading')
    setErrorMessage(null)
    try {
      const { data, error } = await supabase.functions.invoke('accept-invitation', {
        body: { token },
      })
      if (error) {
        // Tente de récupérer le message structuré de l'edge function
        const ctx = error.context
        let parsed = null
        if (ctx instanceof Response) {
          try {
            parsed = await ctx.clone().json()
          } catch {
            parsed = null
          }
        }
        throw new Error(parsed?.error || error.message)
      }
      if (data?.error) throw new Error(data.error)
      setHouseholdId(data?.household_id ?? null)
      setStatus('success')
      trackEvent(Events.HouseholdJoined)
      toast.success('Bienvenue dans le foyer\u00a0!')
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Impossible d\u2019accepter l\u2019invitation'
      setErrorMessage(message)
      setStatus('error')
      toast.error(message)
    }
  }

  useEffect(() => {
    if (status === 'success') {
      const t = setTimeout(() => navigate('/', { replace: true }), 2000)
      return () => clearTimeout(t)
    }
    return undefined
  }, [status, navigate])

  if (!token) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <X className="text-red-500 mx-auto mb-4" size={48} />
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          Lien invalide
        </h1>
        <p className="mt-2 text-gray-600 dark:text-gray-400">
          Ce lien d'invitation ne contient pas de token.
        </p>
      </div>
    )
  }

  return (
    <>
      <Helmet>
        <title>Rejoindre un foyer — AntiGaspi</title>
      </Helmet>

      <div className="max-w-xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="rounded-2xl bg-light-card dark:bg-dark-card shadow-xl p-8 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-full bg-brand-100 dark:bg-brand-900/30 flex items-center justify-center">
            <Users className="text-brand-500" size={32} aria-hidden="true" />
          </div>

          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Rejoindre un foyer AntiGaspi
          </h1>

          {authLoading ? (
            <p className="text-gray-600 dark:text-gray-400">Vérification de ta session…</p>
          ) : !isAuthenticated ? (
            <>
              <p className="text-gray-600 dark:text-gray-400">
                Connecte-toi avec l'adresse email qui a reçu cette invitation pour rejoindre le foyer.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
                <Link
                  to={`/login?redirect=/invite/${token}`}
                  className="inline-block"
                >
                  <Button icon={LogIn}>Se connecter</Button>
                </Link>
                <Link
                  to={`/signup?redirect=/invite/${token}`}
                  className="inline-block"
                >
                  <Button variant="secondary">Créer un compte</Button>
                </Link>
              </div>
            </>
          ) : status === 'success' ? (
            <>
              <Check className="text-brand-500 mx-auto" size={40} aria-hidden="true" />
              <p className="text-gray-700 dark:text-gray-300">
                Tu fais maintenant partie du foyer&nbsp;! Redirection en cours…
              </p>
              <Link to="/" className="text-brand-500 hover:underline text-sm">
                Aller au tableau de bord
              </Link>
              {householdId && (
                <p className="text-xs text-gray-400">Foyer #{householdId.slice(0, 8)}</p>
              )}
            </>
          ) : status === 'error' ? (
            <>
              <X className="text-red-500 mx-auto" size={40} aria-hidden="true" />
              <p className="text-gray-700 dark:text-gray-300 break-words">
                {errorMessage}
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
                <Button variant="secondary" onClick={() => setStatus('idle')}>
                  Réessayer
                </Button>
                <Link to="/">
                  <Button variant="ghost">Retour à l'accueil</Button>
                </Link>
              </div>
            </>
          ) : (
            <>
              <p className="text-gray-600 dark:text-gray-400">
                Tu es connecté en tant que{' '}
                <strong className="text-gray-900 dark:text-white break-all">
                  {user?.email}
                </strong>
                . Confirme pour rejoindre le foyer.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
                <Button
                  onClick={handleAccept}
                  loading={status === 'loading'}
                  icon={Check}
                >
                  Rejoindre le foyer
                </Button>
                <Link to="/">
                  <Button variant="ghost">Plus tard</Button>
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  )
}
