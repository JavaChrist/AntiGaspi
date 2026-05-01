import { Component } from 'react'
import { Helmet } from 'react-helmet-async'
import { AlertTriangle, RotateCcw, Home, Mail } from 'lucide-react'
import Button from './ui/Button.jsx'
import { captureException } from '../lib/sentry.js'

/**
 * Fallback : génère un identifiant court (8 chars) quand Sentry n'est pas
 * actif (dev ou DSN manquant). Sinon on préfère l'event ID Sentry pour
 * que Christian puisse retrouver le bug en 1 clic dans le dashboard.
 */
function generateErrorId() {
  return Math.random().toString(36).slice(2, 10).toUpperCase()
}

/**
 * ErrorBoundary global de l'app — attrape toute exception React non gérée
 * et affiche une page 500 sympa avec :
 *   - l'avatar Christian
 *   - un identifiant d'erreur unique à transmettre au support
 *   - un bouton "Réessayer" qui reset l'arbre React
 *   - un bouton "Retour à l'accueil"
 *
 * Ne remplace pas un bon try/catch local, mais sert de filet de sécurité
 * pour les bugs imprévus.
 *
 * Limitation React : doit être une classe (les hooks ne supportent pas
 * componentDidCatch).
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, errorId: null, error: null }
  }

  static getDerivedStateFromError() {
    return { hasError: true, errorId: generateErrorId() }
  }

  componentDidCatch(error, info) {
    if (import.meta.env.DEV) {
      console.error('[ErrorBoundary]', error, info)
    }

    // Envoie l'erreur à Sentry et utilise son event ID comme identifiant
    // affiché à l'utilisateur (plus utile pour le support).
    const sentryId = captureException(error, {
      contexts: { react: { componentStack: info?.componentStack } },
      tags: { boundary: 'global' },
    })

    this.setState({
      error,
      errorId: sentryId || this.state.errorId,
    })
  }

  handleReset = () => {
    this.setState({ hasError: false, errorId: null, error: null })
  }

  handleReload = () => {
    window.location.assign('/')
  }

  render() {
    if (!this.state.hasError) return this.props.children

    const { errorId, error } = this.state
    const mailSubject = encodeURIComponent(`AntiGaspi — Bug ${errorId ?? ''}`)
    const mailBody = encodeURIComponent(
      `Bonjour Christian,\n\nJ'ai rencontré une erreur sur AntiGaspi.\nIdentifiant : ${errorId ?? '-'}\n\nCe que je faisais : \n\nMerci !`
    )

    return (
      <>
        <Helmet>
          <title>Erreur — AntiGaspi</title>
        </Helmet>

        <div className="min-h-screen flex items-center justify-center px-4 py-12 bg-light-base dark:bg-dark-base">
          <div className="max-w-md w-full text-center">
            <img
              src="/icones/avatar-christian.png"
              alt=""
              className="w-28 h-28 mx-auto rounded-full mb-6 opacity-90 shadow-xl"
            />
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-dlc-urgent/10 dark:bg-dlc-urgent/20 mb-4">
              <AlertTriangle size={28} className="text-dlc-urgent" aria-hidden="true" />
            </div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-3">
              Oups, quelque chose s'est cassé
            </h1>
            <p className="text-gray-600 dark:text-gray-400 mb-2 leading-relaxed">
              Désolé pour le pépin&nbsp;! L'erreur a été notée. Tu peux réessayer, et si le problème
              persiste tu peux m'écrire en transmettant l'identifiant ci-dessous.
            </p>

            {errorId && (
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Identifiant d'erreur</p>
            )}
            {errorId && (
              <p className="font-mono text-sm bg-light-input dark:bg-dark-input rounded-xl px-4 py-2 inline-block mb-6 select-all">
                {errorId}
              </p>
            )}

            <div className="flex flex-col sm:flex-row gap-3 justify-center mb-4">
              <Button icon={RotateCcw} onClick={this.handleReset}>
                Réessayer
              </Button>
              <Button variant="secondary" icon={Home} onClick={this.handleReload}>
                Retour à l'accueil
              </Button>
            </div>

            <a
              href={`mailto:contact@javachrist.fr?subject=${mailSubject}&body=${mailBody}`}
              className="inline-flex items-center gap-2 text-sm text-brand-500 hover:underline"
            >
              <Mail size={16} aria-hidden="true" />
              Contacter le support
            </a>

            {import.meta.env.DEV && error && (
              <details className="mt-8 text-left text-xs text-gray-500 dark:text-gray-400">
                <summary className="cursor-pointer">Détails techniques (dev only)</summary>
                <pre className="mt-2 whitespace-pre-wrap break-all bg-light-input dark:bg-dark-input rounded-lg p-3">
                  {String(error?.stack || error?.message || error)}
                </pre>
              </details>
            )}
          </div>
        </div>
      </>
    )
  }
}
