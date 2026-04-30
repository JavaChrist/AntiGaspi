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
 * Purge proactivement les sessions Supabase mortes du localStorage.
 *
 * Quand un refresh token est expiré ou révoqué côté serveur (ex : redémarrage
 * du projet Supabase, rotation de clés, déploiement…), Supabase tente
 * automatiquement un /token?grant_type=refresh_token au boot et logge
 * "Invalid Refresh Token: Refresh Token Not Found" dans la console.
 *
 * Cette fonction supprime les clés `sb-*-auth-token` dont la session
 * est manifestement expirée depuis plus de SAFE_GRACE_MS (1h), pour
 * couper court à la tentative de refresh côté client.
 */
function purgeStaleSupabaseSession() {
  if (typeof localStorage === 'undefined') return

  const SAFE_GRACE_SECONDS = 60 * 60 // 1h
  const now = Math.floor(Date.now() / 1000)

  try {
    const keysToCheck = []
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i)
      if (key && /^sb-.*-auth-token$/.test(key)) {
        keysToCheck.push(key)
      }
    }

    keysToCheck.forEach((key) => {
      const raw = localStorage.getItem(key)
      if (!raw) return
      try {
        const parsed = JSON.parse(raw)
        const expiresAt =
          parsed?.expires_at ??
          parsed?.currentSession?.expires_at ??
          parsed?.session?.expires_at
        if (typeof expiresAt === 'number' && expiresAt + SAFE_GRACE_SECONDS < now) {
          if (import.meta.env.DEV) {
            console.warn(
              '[boot-cleanup] purge stale supabase session:',
              key,
              'expired',
              now - expiresAt,
              's ago',
            )
          }
          localStorage.removeItem(key)
        }
      } catch {
        // JSON corrompu → on supprime, c'est plus sûr
        localStorage.removeItem(key)
      }
    })
  } catch (err) {
    if (import.meta.env.DEV) {
      console.warn('[boot-cleanup] auth purge failed:', err?.message || err)
    }
  }
}

/**
 * À appeler une fois, avant le mount React.
 * Ne bloque jamais le démarrage : tout tourne en background.
 */
export function runBootCleanup() {
  // Sync, rapide : éviter que Supabase essaie de refresh un token mort
  purgeStaleSupabaseSession()
  // Fire-and-forget : on n'attend pas, l'app démarre normalement
  unregisterOrphanServiceWorkers()
  removeOrphanCaches()
}
