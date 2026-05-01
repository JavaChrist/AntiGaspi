/**
 * AntiGaspi — Handler de notifications Web Push.
 *
 * Ce fichier est importé dans le service worker généré par
 * `vite-plugin-pwa` via l'option `workbox.importScripts`.
 * Il s'exécute donc dans le contexte du SW (pas du DOM).
 *
 * Il gère :
 *   - l'event `push` : reçoit le payload JSON envoyé par
 *     l'Edge Function `send-push` et affiche la notification.
 *   - l'event `notificationclick` : ouvre l'app au tap.
 *
 * Format de payload attendu (envoyé par send-push) :
 *   {
 *     title: "Pain bientôt périmé",
 *     body: "1 produit périme demain dans ton frigo.",
 *     url: "/",                   // route à ouvrir au clic
 *     tag: "antigaspi-expiry",    // permet le replace
 *     icon: "/icones/logo-192.png"
 *   }
 */

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    // Payload non-JSON : on tente le texte brut
    try {
      const text = event.data ? event.data.text() : ''
      data = { title: 'AntiGaspi', body: text }
    } catch {
      data = { title: 'AntiGaspi', body: 'Vérifie ton frigo.' }
    }
  }

  const title = data.title || 'AntiGaspi'
  const options = {
    body: data.body || '',
    icon: data.icon || '/icones/logo-192.png',
    badge: data.badge || '/icones/logo-96.png',
    tag: data.tag || 'antigaspi-default',
    renotify: true,
    requireInteraction: false,
    data: {
      url: data.url || '/',
    },
  }

  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const targetUrl = event.notification.data?.url || '/'

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      // Si une fenêtre AntiGaspi est déjà ouverte, on la focus
      for (const client of clientList) {
        if ('focus' in client) {
          try {
            const url = new URL(client.url)
            if (url.origin === self.location.origin) {
              client.focus()
              if ('navigate' in client) {
                client.navigate(targetUrl).catch(() => {})
              }
              return
            }
          } catch {
            /* ignore URL parse errors */
          }
        }
      }
      // Sinon on ouvre une nouvelle fenêtre
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl)
      }
    })
  )
})
