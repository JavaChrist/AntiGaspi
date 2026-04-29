import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { useAuth } from '../contexts/AuthContext.jsx'

/**
 * Hook AntiGaspi — liste de courses partagée par le household.
 *
 * - items     : liste triée (non cochés en haut, plus récents en premier)
 * - byStatus  : { pending, checked, total }
 * - addItem(...) / addItems([...])
 * - toggleItem(id, checked)
 * - removeItem(id)
 * - clearChecked()  (utile pour "purger les courses faites")
 * - refresh()
 *
 * Realtime activé : si un membre du household coche / ajoute, l'écran se MAJ.
 *
 * @returns {{
 *   householdId: string|null,
 *   items: Array<object>,
 *   byStatus: { pending: number, checked: number, total: number },
 *   loading: boolean,
 *   error: Error|null,
 *   addItem: (data: object) => Promise<object>,
 *   addItems: (items: object[]) => Promise<object[]>,
 *   toggleItem: (id: string, checked: boolean) => Promise<object>,
 *   removeItem: (id: string) => Promise<void>,
 *   clearChecked: () => Promise<number>,
 *   refresh: () => Promise<void>,
 * }}
 */

function toError(err) {
  if (err instanceof Error) return err
  if (err && typeof err === 'object') {
    const message =
      err.message ||
      err.error_description ||
      err.error ||
      err.details ||
      'Erreur inconnue'
    const wrapped = new Error(message)
    wrapped.cause = err
    if (err.code) wrapped.code = err.code
    return wrapped
  }
  return new Error(String(err))
}

async function fetchItemsByHousehold(householdId) {
  const { data, error } = await supabase
    .from('shopping_items')
    .select('*')
    .eq('household_id', householdId)
    .order('checked', { ascending: true })
    .order('created_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

async function fetchHouseholdId(userId) {
  const { data, error } = await supabase
    .from('household_members')
    .select('household_id')
    .eq('user_id', userId)
    .order('joined_at', { ascending: true })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  return data?.household_id ?? null
}

export function useShoppingList() {
  const { user } = useAuth()
  const userId = user?.id ?? null

  const [householdId, setHouseholdId] = useState(null)
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const activeUserIdRef = useRef(userId)
  useEffect(() => {
    activeUserIdRef.current = userId
  }, [userId])

  const refresh = useCallback(async () => {
    if (!userId) {
      setHouseholdId(null)
      setItems([])
      setError(null)
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)
    const requestedFor = userId

    try {
      const hid = await fetchHouseholdId(userId)
      if (activeUserIdRef.current !== requestedFor) return
      setHouseholdId(hid)

      if (!hid) {
        setItems([])
        return
      }

      const data = await fetchItemsByHousehold(hid)
      if (activeUserIdRef.current !== requestedFor) return
      setItems(data)
    } catch (err) {
      if (activeUserIdRef.current !== requestedFor) return
      const wrapped = toError(err)
      if (import.meta.env.DEV) {
        console.warn('[useShoppingList] refresh failed:', wrapped.message)
      }
      setError(wrapped)
    } finally {
      if (activeUserIdRef.current === requestedFor) {
        setLoading(false)
      }
    }
  }, [userId])

  useEffect(() => {
    refresh()
  }, [refresh])

  // Realtime : un autre membre du household coche / ajoute.
  // Defensive : toute erreur de WS ne bloque pas l'app.
  useEffect(() => {
    if (!householdId) return undefined

    let channel = null
    try {
      channel = supabase
        .channel(`shopping:${householdId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'shopping_items',
            filter: `household_id=eq.${householdId}`,
          },
          async () => {
            try {
              const data = await fetchItemsByHousehold(householdId)
              setItems(data)
            } catch (err) {
              if (import.meta.env.DEV) {
                console.warn('[useShoppingList] realtime refetch failed:', err?.message)
              }
            }
          },
        )
        .subscribe()
    } catch (err) {
      if (import.meta.env.DEV) {
        console.warn('[useShoppingList] realtime setup failed:', err?.message)
      }
    }

    return () => {
      if (channel) {
        try {
          supabase.removeChannel(channel)
        } catch {
          // ignore
        }
      }
    }
  }, [householdId])

  const addItem = useCallback(
    async (data) => {
      if (!userId) throw new Error('Utilisateur non authentifié')
      if (!householdId) throw new Error('Aucun frigo actif')
      const name = (data?.name ?? '').trim()
      if (!name) throw new Error("Le nom de l'article est requis")

      const payload = {
        household_id: householdId,
        user_id: userId,
        name,
        quantity: data.quantity ?? 1,
        unit: data.unit ?? 'piece',
        category: data.category ?? null,
        checked: false,
      }

      const { data: inserted, error: insertErr } = await supabase
        .from('shopping_items')
        .insert(payload)
        .select()
        .single()
      if (insertErr) throw insertErr

      setItems((prev) => {
        if (prev.some((i) => i.id === inserted.id)) return prev
        return [inserted, ...prev]
      })
      return inserted
    },
    [householdId, userId],
  )

  const addItems = useCallback(
    async (rawItems) => {
      if (!userId) throw new Error('Utilisateur non authentifié')
      if (!householdId) throw new Error('Aucun frigo actif')
      const list = Array.isArray(rawItems) ? rawItems : []
      const cleaned = list
        .map((i) => ({
          household_id: householdId,
          user_id: userId,
          name: typeof i === 'string' ? i.trim() : (i?.name ?? '').trim(),
          quantity: i?.quantity ?? 1,
          unit: i?.unit ?? 'piece',
          category: i?.category ?? null,
          checked: false,
        }))
        .filter((i) => i.name.length > 0)

      if (cleaned.length === 0) return []

      const { data, error: insertErr } = await supabase
        .from('shopping_items')
        .insert(cleaned)
        .select()
      if (insertErr) throw insertErr

      const inserted = data ?? []
      setItems((prev) => {
        const knownIds = new Set(prev.map((i) => i.id))
        const fresh = inserted.filter((i) => !knownIds.has(i.id))
        return [...fresh, ...prev]
      })
      return inserted
    },
    [householdId, userId],
  )

  const toggleItem = useCallback(async (id, checked) => {
    if (!id) throw new Error('id requis')
    const payload = {
      checked: !!checked,
      checked_at: checked ? new Date().toISOString() : null,
    }

    // Optimistic update
    setItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, ...payload } : i)),
    )

    const { data, error: updateErr } = await supabase
      .from('shopping_items')
      .update(payload)
      .eq('id', id)
      .select()
      .single()
    if (updateErr) throw updateErr

    setItems((prev) => prev.map((i) => (i.id === id ? data : i)))
    return data
  }, [])

  const removeItem = useCallback(async (id) => {
    if (!id) throw new Error('id requis')
    const { error: deleteErr } = await supabase
      .from('shopping_items')
      .delete()
      .eq('id', id)
    if (deleteErr) throw deleteErr
    setItems((prev) => prev.filter((i) => i.id !== id))
  }, [])

  const clearChecked = useCallback(async () => {
    if (!householdId) return 0
    const { data, error: deleteErr } = await supabase
      .from('shopping_items')
      .delete()
      .eq('household_id', householdId)
      .eq('checked', true)
      .select('id')
    if (deleteErr) throw deleteErr
    const removedIds = new Set((data ?? []).map((d) => d.id))
    setItems((prev) => prev.filter((i) => !removedIds.has(i.id)))
    return removedIds.size
  }, [householdId])

  const sortedItems = useMemo(() => {
    return [...items].sort((a, b) => {
      // Non cochés en premier
      if (a.checked !== b.checked) return a.checked ? 1 : -1
      // Puis tri par date de création décroissante
      const dA = new Date(a.created_at).getTime()
      const dB = new Date(b.created_at).getTime()
      return dB - dA
    })
  }, [items])

  const byStatus = useMemo(() => {
    const total = sortedItems.length
    const checked = sortedItems.filter((i) => i.checked).length
    return { total, checked, pending: total - checked }
  }, [sortedItems])

  return {
    householdId,
    items: sortedItems,
    byStatus,
    loading,
    error,
    addItem,
    addItems,
    toggleItem,
    removeItem,
    clearChecked,
    refresh,
  }
}

export default useShoppingList
