import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { Lock } from 'lucide-react'
import { toast } from 'sonner'
import Input from '../components/ui/Input.jsx'
import PasswordInput from '../components/ui/PasswordInput.jsx'
import Button from '../components/ui/Button.jsx'
import { useAuth } from '../contexts/AuthContext.jsx'
import { trackEvent, Events } from '../lib/analytics.js'

/**
 * Page de connexion — style KeyBox.
 * Card centrée, fond très sombre, accent orange, inputs sombres profonds.
 */
export default function Login() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { signIn } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  // Redirection après auth — uniquement vers des chemins internes
  const rawRedirect = searchParams.get('redirect')
  const redirectTo =
    rawRedirect && rawRedirect.startsWith('/') && !rawRedirect.startsWith('//')
      ? rawRedirect
      : '/'

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      await signIn(email, password)
      trackEvent(Events.Login)
      toast.success('Connexion réussie')
      navigate(redirectTo, { replace: true })
    } catch (err) {
      toast.error(err.message || 'Identifiants incorrects')
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <Helmet>
        <title>Connexion — JavaChrist</title>
        <meta name="description" content="Connectez-vous à votre compte JavaChrist." />
      </Helmet>

      <div className="min-h-[calc(100vh-12rem)] flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          {/* Logo de l'app + titre */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-20 h-20 bg-light-card dark:bg-dark-card rounded-2xl mb-6 shadow-xl">
              {/* Remplacer par le logo spécifique de l'app */}
              <Lock className="text-brand-500" size={40} strokeWidth={2.5} />
            </div>
            <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-2">
              {import.meta.env.VITE_APP_NAME || 'JavaChrist'}
            </h1>
            <p className="text-gray-600 dark:text-gray-400">
              Connectez-vous à votre compte
            </p>
          </div>

          {/* Card formulaire */}
          <form
            onSubmit={handleSubmit}
            className="card space-y-5"
            noValidate
          >
            <Input
              label="Adresse email"
              type="email"
              autoComplete="email"
              required
              placeholder="Votre email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
            />

            <PasswordInput
              label="Mot de passe"
              autoComplete="current-password"
              required
              placeholder="Votre mot de passe"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading}
            />

            <Button type="submit" className="w-full" loading={loading}>
              Se connecter
            </Button>

            <p className="text-center text-sm text-gray-600 dark:text-gray-400">
              Pas encore de compte ?{' '}
              <Link
                to={
                  rawRedirect
                    ? `/signup?redirect=${encodeURIComponent(rawRedirect)}`
                    : '/signup'
                }
                className="link"
              >
                Créer un compte
              </Link>
            </p>
          </form>
        </div>
      </div>
    </>
  )
}
