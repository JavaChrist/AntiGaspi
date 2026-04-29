/**
 * Nettoyage défensif au démarrage de l'application.
 *
 * Objectifs :
 *  1. Désinscrire les Service Workers orphelins dont le scriptURL
 *     ne correspond pas à notre `sw.js` (laissé par d'anciennes
 *     versions ou d'autres projets sur le même origin).
 *  2. Supprimer les caches qui ne sont plus gérés par Workbox.
 *
 * Les utilisateurs qui ont visité l'app avant qu'on passe à
 * vite-plugin-pwa avaient potentiellement un service-worker.js
 * persistant qui plante en boucle (TypeError: Failed to fetch).
 * Sans ce cleanup, ils restent bloqués jusqu'à ce qu'ils vident
 * manuellement le storage du navigateur.
 *
 * Idempotent : aucun effet si tout est déjà propre.
 */

const EXPECTED_SW_FILENAME = '/sw.js'

const ALLOWED_CACHE_PREFIXES = [
  // Caches Workbox internes (préfixés par le nom du SW)
  'workbox-',
  // Caches définis explicitement dans vite.config.js > runtimeCaching
  'supabase-api',
  'openfoodfacts-api',
  'google-fonts',
  // Précache Workbox
  'precache-',
]

function isAllowedCacheName(name) {
  return ALLOWED_CACHE_PREFIXES.some((prefix) => name.startsWith(prefix))
}

async function unregisterOrphanServiceWorkers() {
  if (!('serviceWorker' in navigator)) return

  try {
    const registrations = await navigator.serviceWorker.getRegistrations()
    await Promise.all(
      registrations.map(async (registration) => {
        const scriptURL =
          registration.active?.scriptURL ||
          registration.waiting?.scriptURL ||
          registration.installing?.scriptURL ||
          ''

        // Garde notre SW Workbox, dégage tout le reste
        const isOurs = scriptURL.endsWith(EXPECTED_SW_FILENAME)

        if (!isOurs) {
          if (import.meta.env.DEV) {
            console.warn(
              '[boot-cleanup] unregister orphan service worker:',
              scriptURL,
            )
          }
          await registration.unregister()
        }
      }),
    )
  } catch (err) {
    if (import.meta.env.DEV) {
      console.warn('[boot-cleanup] SW cleanup failed:', err?.message || err)
    }
  }
}

async function removeOrphanCaches() {
  if (!('caches' in window)) return

  try {
    const names = await caches.keys()
    await Promise.all(
      names.map(async (name) => {
        if (!isAllowedCacheName(name)) {
          if (import.meta.env.DEV) {
            console.warn('[boot-cleanup] delete orphan cache:', name)
          }
          await caches.delete(name)
        }
      }),
    )
  } catch (err) {
    if (import.meta.env.DEV) {
      console.warn('[boot-cleanup] cache cleanup failed:', err?.message || err)
    }
  }
}

/**
 * À appeler une fois, avant le mount React.
 * Ne bloque jamais le démarrage : tout tourne en background.
 */
export function runBootCleanup() {
  // Fire-and-forget : on n'attend pas, l'app démarre normalement
  unregisterOrphanServiceWorkers()
  removeOrphanCaches()
}
