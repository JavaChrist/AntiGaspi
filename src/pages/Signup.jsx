import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import Input from '../components/ui/Input.jsx'
import PasswordInput from '../components/ui/PasswordInput.jsx'
import Button from '../components/ui/Button.jsx'
import { useAuth } from '../contexts/AuthContext.jsx'
import { trackEvent, Events } from '../lib/analytics.js'

export default function Signup() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { signUp } = useAuth()

  const rawRedirect = searchParams.get('redirect')
  const safeRedirect =
    rawRedirect && rawRedirect.startsWith('/') && !rawRedirect.startsWith('//')
      ? rawRedirect
      : null
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (password !== confirm) {
      toast.error('Les mots de passe ne correspondent pas')
      return
    }
    if (password.length < 8) {
      toast.error('Le mot de passe doit faire au moins 8 caractères')
      return
    }
    setLoading(true)
    try {
      await signUp(email, password)
      trackEvent(Events.Signup)
      toast.success('Compte créé ! Vérifiez votre email pour confirmer.')
      navigate(
        safeRedirect
          ? `/login?redirect=${encodeURIComponent(safeRedirect)}`
          : '/login',
      )
    } catch (err) {
      toast.error(err.message || 'Erreur lors de la création du compte')
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <Helmet>
        <title>Créer un compte — JavaChrist</title>
      </Helmet>

      <div className="min-h-[calc(100vh-12rem)] flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-20 h-20 bg-light-card dark:bg-dark-card rounded-2xl mb-6 shadow-xl">
              <UserPlus className="text-brand-500" size={40} strokeWidth={2.5} />
            </div>
            <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-2">
              Inscription
            </h1>
            <p className="text-gray-600 dark:text-gray-400">
              Créez votre compte en quelques secondes
            </p>
          </div>

          <form onSubmit={handleSubmit} className="card space-y-5" noValidate>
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
              autoComplete="new-password"
              required
              placeholder="8 caractères minimum"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading}
            />
            <PasswordInput
              label="Confirmer le mot de passe"
              autoComplete="new-password"
              required
              placeholder="Confirmez votre mot de passe"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              disabled={loading}
            />

            <Button type="submit" className="w-full" loading={loading}>
              Créer mon compte
            </Button>

            <p className="text-center text-sm text-gray-600 dark:text-gray-400">
              Déjà inscrit ?{' '}
              <Link
                to={
                  safeRedirect
                    ? `/login?redirect=${encodeURIComponent(safeRedirect)}`
                    : '/login'
                }
                className="link"
              >
                Se connecter
              </Link>
            </p>
          </form>
        </div>
      </div>
    </>
  )
}
