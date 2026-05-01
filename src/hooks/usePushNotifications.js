import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../contexts/AuthContext.jsx'
import {
  isPushSupported,
  getPushPermission,
  getCurrentSubscription,
  enablePush,
  disablePush,
} from '../services/push.js'

/**
 * Hook AntiGaspi — état et actions des notifications Web Push.
 *
 * Renvoie :
 *   - supported : booléen, false sur Safari iOS < 16.4 et navigateurs anciens
 *   - permission : NotificationPermission ('default' | 'granted' | 'denied')
 *   - subscribed : true si le device courant a une PushSubscription active
 *   - loading : true pendant enable/disable
 *   - enable() : demande la permission + subscribe + persist DB
 *   - disable() : unsubscribe + delete DB
 *   - refresh() : relit l'état navigateur (permission + subscription)
 */
export function usePushNotifications() {
  const { isAuthenticated } = useAuth()

  const [supported, setSupported] = useState(false)
  const [permission, setPermission] = useState('default')
  const [subscribed, setSubscribed] = useState(false)
  const [loading, setLoading] = useState(false)

  const refresh = useCallback(async () => {
    const isSupported = isPushSupported()
    setSupported(isSupported)
    if (!isSupported) {
      setPermission('default')
      setSubscribed(false)
      return
    }
    setPermission(getPushPermission())
    try {
      const sub = await getCurrentSubscription()
      setSubscribed(!!sub)
    } catch {
      setSubscribed(false)
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  // Resynchronise quand la permission change (ex: l'user a modifié dans
  // les settings du navigateur). Pas tous les navigateurs supportent
  // l'event 'change' sur permission, donc on tolère son absence.
  useEffect(() => {
    if (!isPushSupported()) return undefined
    if (!('permissions' in navigator)) return undefined

    let permStatus
    let cancelled = false

    navigator.permissions
      .query({ name: 'notifications' })
      .then((status) => {
        if (cancelled) return
        permStatus = status
        const handler = () => refresh()
        status.addEventListener('change', handler)
        permStatus._handler = handler
      })
      .catch(() => {
        /* ignore : not all browsers support permission query */
      })

    return () => {
      cancelled = true
      if (permStatus && permStatus._handler) {
        permStatus.removeEventListener('change', permStatus._handler)
      }
    }
  }, [refresh])

  const enable = useCallback(async () => {
    if (!isAuthenticated) {
      throw new Error('Connecte-toi pour activer les notifications.')
    }
    setLoading(true)
    try {
      await enablePush()
      await refresh()
    } finally {
      setLoading(false)
    }
  }, [isAuthenticated, refresh])

  const disable = useCallback(async () => {
    setLoading(true)
    try {
      await disablePush()
      await refresh()
    } finally {
      setLoading(false)
    }
  }, [refresh])

  return {
    supported,
    permission,
    subscribed,
    loading,
    enable,
    disable,
    refresh,
  }
}

export default usePushNotifications
