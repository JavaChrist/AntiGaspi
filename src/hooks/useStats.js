import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import {
  useFridge,
  DEFAULT_WEIGHT_G,
  DEFAULT_PRICE_EUR,
} from './useFridge.js'
import { useRecipes } from './useRecipes.js'
import { useShoppingList } from './useShoppingList.js'

/**
 * Hook agrégateur pour la page Stats.
 *
 * Réutilise les hooks existants (cache local, realtime déjà câblé) et
 * dérive des séries prêtes pour recharts. Ajoute en plus une lecture
 * dédiée des produits sortis du frigo (status consumed / disposed)
 * pour alimenter les statistiques anti-gaspi (kg sauvés, € économisés,
 * taux d'efficacité, évolution mensuelle).
 *
 * @returns {{
 *   loading: boolean,
 *   kpis: object,
 *   savings: { kgSaved: number, kgWasted: number, eurSaved: number, eurWasted: number, efficiency: number, consumedCount: number, disposedCount: number },
 *   dlcDistribution: Array<{ name: string, value: number, fill: string }>,
 *   categoriesDistribution: Array<{ name: string, value: number }>,
 *   recipesByMonth: Array<{ month: string, label: string, count: number }>,
 *   savingsByMonth: Array<{ month: string, label: string, kgSaved: number, kgWasted: number, eurSaved: number, eurWasted: number }>,
 *   shoppingProgress: { pending: number, checked: number, percent: number },
 * }}
 */

const MONTHS_HISTORY = 6

function monthBuckets(builder) {
  const now = new Date()
  const buckets = []
  for (let i = MONTHS_HISTORY - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1))
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
    const label = d.toLocaleDateString('fr-FR', {
      month: 'short',
      year: '2-digit',
    })
    buckets.push(builder(key, label))
  }
  return buckets
}

function monthKey(date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`
}

/**
 * Lit weight_g / price_eur sur un product_event en tolérant les NULL :
 * la RPC `record_product_event` calcule la part proportionnelle, mais
 * pour les events backfillés ou les anciens produits sans estimations,
 * on retombe sur les valeurs par défaut multipliées par quantity_delta.
 */
function readEventKg(event) {
  const direct = Number(event.weight_g)
  if (Number.isFinite(direct) && direct > 0) return direct / 1000
  const qty = Number(event.quantity_delta) || 1
  return (DEFAULT_WEIGHT_G * qty) / 1000
}

function readEventEur(event) {
  const direct = Number(event.price_eur)
  if (Number.isFinite(direct) && direct >= 0) return direct
  const qty = Number(event.quantity_delta) || 1
  return DEFAULT_PRICE_EUR * qty
}

export function useStats() {
  const fridge = useFridge()
  const recipesHook = useRecipes()
  const shopping = useShoppingList()

  // Historique précis des consommations/dispositions, partielles incluses.
  // Source : table `product_events` (alimentée par la RPC `record_product_event`).
  const [events, setEvents] = useState([])
  const [eventsLoading, setEventsLoading] = useState(true)
  const [eventsError, setEventsError] = useState(null)

  const householdId = fridge.householdId

  const fetchEvents = useCallback(async () => {
    if (!householdId) {
      setEvents([])
      setEventsLoading(false)
      return
    }
    setEventsLoading(true)
    setEventsError(null)
    try {
      const { data, error } = await supabase
        .from('product_events')
        .select(
          'id, event_type, quantity_delta, weight_g, price_eur, product_category, product_name, created_at',
        )
        .eq('household_id', householdId)
        .order('created_at', { ascending: false })
        .limit(1000)
      if (error) throw error
      setEvents(data ?? [])
    } catch (err) {
      if (import.meta.env.DEV) {
        console.warn('[useStats] events fetch failed:', err?.message || err)
      }
      setEventsError(err)
      setEvents([])
    } finally {
      setEventsLoading(false)
    }
  }, [householdId])

  useEffect(() => {
    fetchEvents()
  }, [fetchEvents])

  // Realtime : un nouvel event (consommation partielle ou solde) → on rafraîchit.
  useEffect(() => {
    if (!householdId) return undefined
    let channel = null
    try {
      channel = supabase
        .channel(`stats:${householdId}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'product_events',
            filter: `household_id=eq.${householdId}`,
          },
          () => fetchEvents(),
        )
        .subscribe()
    } catch {
      /* realtime optionnel */
    }
    return () => {
      if (channel) {
        try {
          supabase.removeChannel(channel)
        } catch {
          /* ignore */
        }
      }
    }
  }, [householdId, fetchEvents])

  const loading =
    fridge.loading || recipesHook.loading || shopping.loading || eventsLoading

  const kpis = useMemo(() => {
    const now = new Date()
    const currentYear = now.getUTCFullYear()
    const currentMonth = now.getUTCMonth()
    const recipesThisMonth = recipesHook.recipes.filter((r) => {
      if (!r.created_at) return false
      const d = new Date(r.created_at)
      return (
        d.getUTCFullYear() === currentYear &&
        d.getUTCMonth() === currentMonth
      )
    }).length

    return {
      products: fridge.products.length,
      urgent: fridge.byStatus.urgent,
      warning: fridge.byStatus.warning,
      ok: fridge.byStatus.ok,
      recipes: recipesHook.recipes.length,
      recipesThisMonth,
      favorites: recipesHook.recipes.filter((r) => r.is_favorite).length,
      shopping: shopping.byStatus.total,
    }
  }, [
    fridge.products.length,
    fridge.byStatus.urgent,
    fridge.byStatus.warning,
    fridge.byStatus.ok,
    recipesHook.recipes,
    shopping.byStatus.total,
  ])

  const savings = useMemo(() => {
    let kgSaved = 0
    let kgWasted = 0
    let eurSaved = 0
    let eurWasted = 0
    let consumedUnits = 0
    let disposedUnits = 0

    for (const e of events) {
      const kg = readEventKg(e)
      const eur = readEventEur(e)
      const qty = Number(e.quantity_delta) || 0
      if (e.event_type === 'consumed') {
        kgSaved += kg
        eurSaved += eur
        consumedUnits += qty
      } else if (e.event_type === 'disposed') {
        kgWasted += kg
        eurWasted += eur
        disposedUnits += qty
      }
    }

    const totalKg = kgSaved + kgWasted
    const efficiency =
      totalKg === 0 ? null : Math.round((kgSaved / totalKg) * 100)

    return {
      kgSaved: Math.round(kgSaved * 100) / 100,
      kgWasted: Math.round(kgWasted * 100) / 100,
      eurSaved: Math.round(eurSaved * 100) / 100,
      eurWasted: Math.round(eurWasted * 100) / 100,
      consumedCount: consumedUnits,
      disposedCount: disposedUnits,
      efficiency,
    }
  }, [events])

  const dlcDistribution = useMemo(
    () => [
      { name: 'Urgent', value: fridge.byStatus.urgent, fill: '#EF4444' },
      { name: 'Bientôt', value: fridge.byStatus.warning, fill: '#F59E0B' },
      { name: 'OK', value: fridge.byStatus.ok, fill: '#10B981' },
    ].filter((d) => d.value > 0),
    [fridge.byStatus.urgent, fridge.byStatus.warning, fridge.byStatus.ok],
  )

  const categoriesDistribution = useMemo(() => {
    const counts = new Map()
    for (const product of fridge.products) {
      const cat = (product.category || 'Sans catégorie').trim()
      counts.set(cat, (counts.get(cat) || 0) + 1)
    }
    return Array.from(counts.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8)
  }, [fridge.products])

  const recipesByMonth = useMemo(() => {
    const buckets = monthBuckets((month, label) => ({ month, label, count: 0 }))
    const idx = new Map(buckets.map((b, i) => [b.month, i]))
    for (const r of recipesHook.recipes) {
      if (!r.created_at) continue
      const d = new Date(r.created_at)
      const i = idx.get(monthKey(d))
      if (i !== undefined) buckets[i].count += 1
    }
    return buckets
  }, [recipesHook.recipes])

  const savingsByMonth = useMemo(() => {
    const buckets = monthBuckets((month, label) => ({
      month,
      label,
      kgSaved: 0,
      kgWasted: 0,
      eurSaved: 0,
      eurWasted: 0,
    }))
    const idx = new Map(buckets.map((b, i) => [b.month, i]))
    for (const e of events) {
      if (!e.created_at) continue
      const d = new Date(e.created_at)
      const i = idx.get(monthKey(d))
      if (i === undefined) continue
      const kg = readEventKg(e)
      const eur = readEventEur(e)
      if (e.event_type === 'consumed') {
        buckets[i].kgSaved += kg
        buckets[i].eurSaved += eur
      } else if (e.event_type === 'disposed') {
        buckets[i].kgWasted += kg
        buckets[i].eurWasted += eur
      }
    }
    return buckets.map((b) => ({
      ...b,
      kgSaved: Math.round(b.kgSaved * 100) / 100,
      kgWasted: Math.round(b.kgWasted * 100) / 100,
      eurSaved: Math.round(b.eurSaved * 100) / 100,
      eurWasted: Math.round(b.eurWasted * 100) / 100,
    }))
  }, [events])

  const shoppingProgress = useMemo(() => {
    const { pending, checked, total } = shopping.byStatus
    const percent = total === 0 ? 0 : Math.round((checked / total) * 100)
    return { pending, checked, percent }
  }, [shopping.byStatus])

  return {
    loading,
    kpis,
    savings,
    dlcDistribution,
    categoriesDistribution,
    recipesByMonth,
    savingsByMonth,
    shoppingProgress,
    eventsError,
  }
}

export default useStats
