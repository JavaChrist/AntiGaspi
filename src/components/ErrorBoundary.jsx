import { Component } from 'react'
import { AlertTriangle, RotateCcw } from 'lucide-react'

/**
 * ErrorBoundary global qui capture les exceptions React au lieu d'afficher
 * un écran blanc / noir. Utile en particulier en PWA où une exception non
 * catchée laisse l'utilisateur sur un service worker actif sans contenu.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null, info: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    if (import.meta.env.DEV) {
      console.error('[ErrorBoundary] crash React :', error, info)
    }
    this.setState({ info })
  }

  handleRetry = () => {
    this.setState({ error: null, info: null })
  }

  handleHardReload = async () => {
    try {
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations()
        await Promise.all(registrations.map((r) => r.unregister()))
      }
      if ('caches' in window) {
        const keys = await caches.keys()
        await Promise.all(keys.map((k) => caches.delete(k)))
      }
    } catch {
      // best effort, on ignore les erreurs de cleanup
    }
    window.location.reload()
  }

  render() {
    if (!this.state.error) return this.props.children

    const message =
      this.state.error?.message ||
      String(this.state.error) ||
      'Erreur inattendue'

    return (
      <div className="min-h-screen flex items-center justify-center px-4 py-12 bg-light-base dark:bg-dark-base">
        <div className="max-w-lg w-full text-center bg-light-card dark:bg-dark-card rounded-2xl shadow-xl p-8">
          <div className="mx-auto mb-4 w-16 h-16 rounded-2xl flex items-center justify-center bg-dlc-urgent/10 dark:bg-dlc-urgent/20">
            <AlertTriangle size={36} className="text-dlc-urgent" aria-hidden="true" />
          </div>

          <h1 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
            Quelque chose s'est mal passé
          </h1>
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-6">
            AntiGaspi a rencontré une erreur inattendue. Tu peux réessayer ou
            forcer une mise à jour complète.
          </p>

          <pre className="text-left text-xs font-mono bg-light-input dark:bg-dark-input rounded-xl p-3 mb-6 overflow-auto max-h-40 text-dlc-urgent whitespace-pre-wrap break-words">
            {message}
          </pre>

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              type="button"
              onClick={this.handleRetry}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-semibold bg-light-input dark:bg-dark-input hover:bg-light-hover dark:hover:bg-dark-hover text-gray-900 dark:text-white transition"
            >
              <RotateCcw size={18} aria-hidden="true" />
              Réessayer
            </button>
            <button
              type="button"
              onClick={this.handleHardReload}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-semibold bg-brand-500 hover:bg-brand-600 text-white transition"
            >
              Forcer le rechargement
            </button>
          </div>
        </div>
      </div>
    )
  }
}
