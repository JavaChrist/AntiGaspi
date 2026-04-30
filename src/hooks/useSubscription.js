import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { useAuth } from '../contexts/AuthContext.jsx'

/**
 * Hook pour la subscription Mollie de l'utilisateur courant.
 *
 * @returns {{
 *   subscription: object|null,
 *   isPremium: boolean,
 *   isPending: boolean,
 *   loading: boolean,
 *   error: Error|null,
 *   subscribe: () => Promise<{ checkout_url: string }>,
 *   cancel: () => Promise<void>,
 *   refresh: () => Promise<void>,
 * }}
 */
export function useSubscription() {
  const { user } = useAuth()
  const [subscription, setSubscription] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchSub = useCallback(async () => {
    if (!user?.id) {
      setSubscription(null)
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)
    try {
      const { data, error: selectErr } = await supabase
        .from('subscriptions')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()

      if (selectErr) throw selectErr
      setSubscription(data ?? null)
    } catch (e) {
      if (import.meta.env.DEV) {
        // eslint-disable-next-line no-console
        console.warn('[useSubscription] fetch failed', e)
      }
      setError(e)
    } finally {
      setLoading(false)
    }
  }, [user?.id])

  useEffect(() => {
    fetchSub()
  }, [fetchSub])

  // Realtime : webhook Mollie → status update → on rafraîchit en live
  useEffect(() => {
    if (!user?.id) return undefined
    const channel = supabase
      .channel(`subscription-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'subscriptions',
          filter: `user_id=eq.${user.id}`,
        },
        () => fetchSub(),
      )
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [user?.id, fetchSub])

  const isPremium = useMemo(() => {
    if (!subscription || subscription.status !== 'active') return false
    if (!subscription.valid_until) return true
    return new Date(subscription.valid_until) > new Date()
  }, [subscription])

  const isPending = subscription?.status === 'pending'

  const subscribe = useCallback(async () => {
    const { data, error: invokeErr } = await supabase.functions.invoke(
      'mollie-create-subscription',
      { body: {} },
    )
    if (invokeErr) {
      const message =
        (await invokeErr.context?.json?.()?.then?.((j) => j?.error).catch(() => null)) ||
        invokeErr.message
      throw new Error(message || 'Impossible de démarrer le paiement.')
    }
    if (data?.error) throw new Error(data.error)
    if (!data?.checkout_url) throw new Error('URL de paiement manquante.')
    await fetchSub()
    return data
  }, [fetchSub])

  const cancel = useCallback(async () => {
    const { data, error: invokeErr } = await supabase.functions.invoke(
      'mollie-cancel-subscription',
      { body: {} },
    )
    if (invokeErr) throw new Error(invokeErr.message)
    if (data?.error) throw new Error(data.error)
    await fetchSub()
  }, [fetchSub])

  /**
   * Vérifie l'état réel du dernier paiement côté Mollie.
   * Utilisé sur /premium/success pour détecter les abandons.
   * Retourne 'paid' | 'pending' | 'canceled' | 'failed' | 'none'.
   */
  const checkPaymentStatus = useCallback(async () => {
    const { data, error: invokeErr } = await supabase.functions.invoke(
      'mollie-check-payment-status',
      { body: {} },
    )
    if (invokeErr) throw new Error(invokeErr.message)
    if (data?.error) throw new Error(data.error)
    await fetchSub()
    return data?.status || 'pending'
  }, [fetchSub])

  return {
    subscription,
    isPremium,
    isPending,
    loading,
    error,
    subscribe,
    cancel,
    checkPaymentStatus,
    refresh: fetchSub,
  }
}

export default useSubscription
