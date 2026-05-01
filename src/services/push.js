import { supabase } from '../lib/supabase.js'

/**
 * AntiGaspi — Service Web Push (PWA).
 *
 * Encapsule l'API Push Notifications du navigateur :
 *   - permission request
 *   - subscribe via service worker
 *   - persist en DB (table push_subscriptions)
 *   - unsubscribe + cleanup
 *
 * Le service worker concret est celui généré par vite-plugin-pwa
 * (cf. workbox.importScripts dans vite.config.js qui injecte
 * public/push-handler.js).
 *
 * La clé VAPID publique est lue depuis VITE_VAPID_PUBLIC_KEY (exposée
 * au client, ce qui est OK : c'est sa nature de "clé publique").
 */

/**
 * Convertit une clé VAPID Base64 URL-safe en Uint8Array, format
 * attendu par `pushManager.subscribe({ applicationServerKey })`.
 */
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = atob(base64)
  const output = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; i += 1) {
    output[i] = rawData.charCodeAt(i)
  }
  return output
}

/**
 * @returns {boolean} true si l'environnement supporte Web Push.
 */
export function isPushSupported() {
  if (typeof window === 'undefined') return false
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

/**
 * @returns {NotificationPermission|'unsupported'}
 */
export function getPushPermission() {
  if (!isPushSupported()) return 'unsupported'
  return Notification.permission
}

/**
 * Récupère la PushSubscription courante du navigateur (peut différer
 * de la DB si l'utilisateur a installé l'app sur un nouveau device
 * mais ne l'a pas encore activé sur celui-ci).
 *
 * @returns {Promise<PushSubscription|null>}
 */
export async function getCurrentSubscription() {
  if (!isPushSupported()) return null
  const reg = await navigator.serviceWorker.ready
  return reg.pushManager.getSubscription()
}

/**
 * Active les notifications push pour le device courant :
 *   1. demande la permission si elle n'est pas accordée
 *   2. subscribe via le service worker
 *   3. persiste en DB (upsert sur (user_id, endpoint))
 *
 * @returns {Promise<{ subscription: PushSubscription }>}
 * @throws {Error} avec un code lisible si l'opération échoue.
 */
export async function enablePush() {
  if (!isPushSupported()) {
    throw new Error('Ton navigateur ne supporte pas les notifications push.')
  }

  const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY
  if (!vapidPublicKey) {
    throw new Error('Notifications push non configurées (clé VAPID manquante côté serveur).')
  }

  // 1. Permission
  let permission = Notification.permission
  if (permission === 'default') {
    permission = await Notification.requestPermission()
  }
  if (permission !== 'granted') {
    throw new Error(
      'Permission refusée. Active les notifications dans les paramètres du navigateur.'
    )
  }

  // 2. Subscribe via le SW (réutilise une sub existante si présente)
  const reg = await navigator.serviceWorker.ready
  let subscription = await reg.pushManager.getSubscription()
  if (!subscription) {
    subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
    })
  }

  // 3. Persiste en DB
  const json = subscription.toJSON()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user?.id) {
    throw new Error('Connexion requise pour activer les notifications.')
  }

  const row = {
    user_id: user.id,
    endpoint: subscription.endpoint,
    p256dh: json.keys?.p256dh ?? '',
    auth: json.keys?.auth ?? '',
    user_agent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 500) : null,
  }

  const { error } = await supabase
    .from('push_subscriptions')
    .upsert(row, { onConflict: 'user_id,endpoint' })

  if (error) {
    if (import.meta.env.DEV) {
      console.warn('[push] DB upsert failed:', error.message)
    }
    // On ne défait pas la subscription navigateur ; l'utilisateur peut
    // réessayer le toggle plus tard pour resynchroniser.
    throw new Error('Activation impossible côté serveur. Réessaie dans un instant.')
  }

  return { subscription }
}

/**
 * Désactive les notifications push pour le device courant :
 *   1. unsubscribe côté navigateur
 *   2. supprime la ligne en DB
 *
 * @returns {Promise<void>}
 */
export async function disablePush() {
  const subscription = await getCurrentSubscription()

  if (subscription) {
    const endpoint = subscription.endpoint
    try {
      await subscription.unsubscribe()
    } catch (err) {
      if (import.meta.env.DEV) {
        console.warn('[push] unsubscribe failed:', err?.message)
      }
    }
    try {
      await supabase.from('push_subscriptions').delete().eq('endpoint', endpoint)
    } catch (err) {
      if (import.meta.env.DEV) {
        console.warn('[push] DB delete failed:', err?.message)
      }
    }
  }
}
