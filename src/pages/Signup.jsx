import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { UserPlus, Gift } from 'lucide-react'
import { toast } from 'sonner'
import Input from '../components/ui/Input.jsx'
import PasswordInput from '../components/ui/PasswordInput.jsx'
import Button from '../components/ui/Button.jsx'
import { useAuth } from '../contexts/AuthContext.jsx'
import { trackEvent, Events } from '../lib/analytics.js'

// Clé localStorage utilisée par usePendingReferral (consomme le code
// après confirmation de l'email, quand le user est réellement authentifié).
const PENDING_REF_KEY = 'antigaspi_pending_referral'

export default function Signup() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { signUp } = useAuth()

  const rawRedirect = searchParams.get('redirect')
  const safeRedirect =
    rawRedirect && rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') ? rawRedirect : null
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [referralCode, setReferralCode] = useState('')
  const [loading, setLoading] = useState(false)

  // Pré-remplit le code de parrainage depuis l'URL (?ref=...)
  useEffect(() => {
    const fromUrl = searchParams.get('ref')
    if (fromUrl) {
      setReferralCode(fromUrl.toUpperCase())
    }
  }, [searchParams])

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

    // Stocke le code de parrainage AVANT le signup. Il sera consommé
    // automatiquement au 1er login (cf. usePendingReferral dans App.jsx),
    // car le RPC apply_referral_code nécessite auth.uid() qu'on n'a
    // pas tant que le mail n'est pas confirmé.
    const cleanedCode = referralCode.trim().toUpperCase()
    if (cleanedCode) {
      try {
        localStorage.setItem(PENDING_REF_KEY, cleanedCode)
      } catch {
        /* ignore quota / private mode */
      }
    }

    setLoading(true)
    try {
      await signUp(email, password)
      trackEvent(Events.Signup, cleanedCode ? { with_referral: 'yes' } : undefined)
      toast.success('Compte créé ! Vérifiez votre email pour confirmer.')
      navigate(safeRedirect ? `/login?redirect=${encodeURIComponent(safeRedirect)}` : '/login')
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
            <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-2">Inscription</h1>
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

            <div className="space-y-2">
              <Input
                label="Code de parrainage (facultatif)"
                placeholder="AG-XXXX"
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                disabled={loading}
                maxLength={12}
                autoCapitalize="characters"
                spellCheck={false}
              />
              {referralCode && (
                <p className="text-xs text-brand-600 dark:text-brand-300 inline-flex items-center gap-1">
                  <Gift size={12} aria-hidden="true" />
                  Ton parrain recevra 1 mois Premium gratuit quand tu passeras Premium.
                </p>
              )}
            </div>

            <Button type="submit" className="w-full" loading={loading}>
              Créer mon compte
            </Button>

            <p className="text-center text-sm text-gray-600 dark:text-gray-400">
              Déjà inscrit ?{' '}
              <Link
                to={safeRedirect ? `/login?redirect=${encodeURIComponent(safeRedirect)}` : '/login'}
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
