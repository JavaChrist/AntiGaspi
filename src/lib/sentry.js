/**
 * Wrapper Sentry pour AntiGaspi.
 *
 * Sentry n'est activé qu'en production ET si la variable d'env
 * `VITE_SENTRY_DSN` est définie. En dev on logge dans la console
 * comme avant.
 *
 * Usage :
 *   import { initSentry, captureException, setSentryUser } from './lib/sentry.js'
 *   initSentry()             // appelé une fois dans main.jsx
 *   captureException(err, { tags: { area: 'recipes' } })
 *   setSentryUser({ id, email })   // après login
 *   setSentryUser(null)            // après logout
 */

import * as Sentry from '@sentry/react'

let initialized = false

/**
 * Filtre les erreurs sans intérêt qu'on a déjà décidé d'ignorer
 * silencieusement côté code (refresh tokens expirés, etc.) — pas la peine
 * de polluer le tableau de bord Sentry avec ça.
 *
 * @param {{ exception?: { values?: Array<{ type?: string, value?: string }> } }} event
 * @returns {boolean}
 */
function shouldIgnoreEvent(event) {
  const values = event?.exception?.values
  if (!Array.isArray(values) || values.length === 0) return false

  const firstMessage = values[0]?.value || ''
  if (!firstMessage) return false

  const ignored = [
    /Invalid Refresh Token/i,
    /Refresh Token Not Found/i,
    /AbortError/i,
    /NetworkError when attempting to fetch/i,
    /Load failed/i, // Safari quand on perd le réseau
    /ResizeObserver loop/i, // bruit Chrome inoffensif
  ]

  return ignored.some((re) => re.test(firstMessage))
}

/**
 * Initialise Sentry. Idempotent : safe à appeler plusieurs fois.
 */
export function initSentry() {
  if (initialized) return
  if (!import.meta.env.PROD) return

  const dsn = import.meta.env.VITE_SENTRY_DSN
  if (!dsn || typeof dsn !== 'string') return

  try {
    Sentry.init({
      dsn,
      environment: import.meta.env.MODE || 'production',
      release: import.meta.env.VITE_APP_VERSION || undefined,

      // Performance : 10% des transactions échantillonnées pour éviter
      // de saturer le quota du tier gratuit (5 000 events/mois).
      tracesSampleRate: 0.1,

      // Session Replay désactivé par défaut (RGPD + budget).
      // Mettre 1.0 ici si on veut activer le replay sur les erreurs.
      replaysSessionSampleRate: 0,
      replaysOnErrorSampleRate: 0,

      // Évite de remonter les erreurs déjà gérées proprement.
      ignoreErrors: [
        'Invalid Refresh Token',
        'Refresh Token Not Found',
        'AbortError',
        'ResizeObserver loop limit exceeded',
        'ResizeObserver loop completed with undelivered notifications.',
      ],

      beforeSend(event) {
        return shouldIgnoreEvent(event) ? null : event
      },
    })

    initialized = true
  } catch {
    // Ne JAMAIS faire planter l'app à cause de Sentry.
  }
}

/**
 * Capture une exception (idéalement dans un catch ou un ErrorBoundary).
 * Ne fait rien si Sentry n'est pas init (ex: en dev).
 *
 * @param {unknown} error
 * @param {{ tags?: Record<string, string>, contexts?: Record<string, object>, level?: string }} [context]
 * @returns {string|undefined}  L'event ID Sentry (utile pour l'afficher à l'utilisateur)
 */
export function captureException(error, context) {
  if (!initialized) return undefined
  try {
    return Sentry.captureException(error, context)
  } catch {
    return undefined
  }
}

/**
 * Identifie l'utilisateur courant pour le rattacher aux events futurs.
 * Passer `null` pour effacer (typiquement après logout).
 *
 * On reste minimaliste sur les données envoyées (pas de PII inutile).
 *
 * @param {{ id: string, email?: string }|null} user
 */
export function setSentryUser(user) {
  if (!initialized) return
  try {
    if (user?.id) {
      Sentry.setUser({ id: user.id })
    } else {
      Sentry.setUser(null)
    }
  } catch {
    /* ignore */
  }
}

/**
 * Ajoute un breadcrumb (action utilisateur intermédiaire utile au debug).
 *
 * @param {{ category?: string, message?: string, level?: string, data?: object }} crumb
 */
export function addBreadcrumb(crumb) {
  if (!initialized) return
  try {
    Sentry.addBreadcrumb(crumb)
  } catch {
    /* ignore */
  }
}

export const SentryReact = Sentry
