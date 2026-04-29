/**
 * Concatène des classes conditionnelles (équivalent léger de clsx)
 */
export function cn(...classes) {
  return classes.filter(Boolean).join(' ')
}

/**
 * Formate une date au format français (ex: 26 avril 2026)
 */
export function formatDate(date, options = {}) {
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...options,
  }).format(new Date(date))
}

/**
 * Formate un montant en EUR
 */
export function formatPrice(amount) {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
  }).format(amount)
}

/**
 * Délai (utile en async/await)
 */
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Validation email simple
 */
export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}
