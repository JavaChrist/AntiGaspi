import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { useAuth } from '../contexts/AuthContext.jsx'
import { generateMealPlan } from '../services/menus.js'
import { trackEvent, Events } from '../lib/analytics.js'

/**
 * Hook AntiGaspi — Plan de menus de la semaine.
 *
 * Charge le plan associé à `householdId` pour la semaine courante,
 * gère la génération via Mistral, la persistance Supabase, et la
 * synchro Realtime entre membres d'une même household.
 *
 * @param {string|null} householdId
 * @param {string|null} userId  (optionnel : sinon récupéré via useAuth)
 *
 * @returns {{
 *   plan: object|null,
 *   weekStart: string,
 *   loading: boolean,
 *   generating: boolean,
 *   error: Error|null,
 *   generate: (opts: { fridge_items?: Array, vegetarian?: boolean, servings?: number }) => Promise<object>,
 *   addMissingToShoppingList: (mealIndices?: number[]) => Promise<{ added: number, skipped: number }>,
 *   refresh: () => Promise<void>,
 * }}
 */
export function useMealPlan(householdId) {
  const { user } = useAuth()
  const userId = user?.id ?? null

  const [plan, setPlan] = useState(null)
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState(null)

  const weekStart = useMemo(() => mondayOfThisWeekIso(), [])

  const activeRef = useRef({ householdId, weekStart })
  useEffect(() => {
    activeRef.current = { householdId, weekStart }
  }, [householdId, weekStart])

  // ----------------------------------------------------------
  // Refresh : charge le plan de la semaine courante (s'il existe)
  // ----------------------------------------------------------

  const refresh = useCallback(async () => {
    if (!householdId) {
      setPlan(null)
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    const requested = { householdId, weekStart }

    try {
      const { data, error: err } = await supabase
        .from('meal_plans')
        .select('*')
        .eq('household_id', householdId)
        .eq('week_start', weekStart)
        .maybeSingle()

      if (err) throw err

      if (
        activeRef.current.householdId !== requested.householdId ||
        activeRef.current.weekStart !== requested.weekStart
      ) {
        return
      }

      setPlan(data ?? null)
    } catch (err) {
      const wrapped = err instanceof Error ? err : new Error(String(err))
      if (import.meta.env.DEV) {
        console.warn('[useMealPlan] refresh failed:', wrapped.message)
      }
      setError(wrapped)
    } finally {
      setLoading(false)
    }
  }, [householdId, weekStart])

  useEffect(() => {
    refresh()
  }, [refresh])

  // ----------------------------------------------------------
  // Realtime : un autre membre régénère / supprime le plan
  // ----------------------------------------------------------

  useEffect(() => {
    if (!householdId) return

    let channel
    try {
      channel = supabase
        .channel(`meal_plans:${householdId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'meal_plans',
            filter: `household_id=eq.${householdId}`,
          },
          () => {
            refresh()
          }
        )
        .subscribe((status) => {
          if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            if (import.meta.env.DEV) {
              console.warn('[useMealPlan] realtime status:', status)
            }
          }
        })
    } catch (err) {
      if (import.meta.env.DEV) {
        console.warn('[useMealPlan] realtime subscribe failed:', err)
      }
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
  }, [householdId, refresh])

  // ----------------------------------------------------------
  // Génération via Mistral + upsert
  // ----------------------------------------------------------

  const generate = useCallback(
    async ({ fridge_items = [], vegetarian = false, servings = 2 } = {}) => {
      if (!householdId || !userId) {
        throw new Error('Aucun frigo actif pour générer un plan')
      }

      setGenerating(true)
      setError(null)

      try {
        const data = await generateMealPlan({
          fridge_items,
          vegetarian,
          servings,
          week_start: weekStart,
        })

        const payload = {
          household_id: householdId,
          user_id: userId,
          week_start: weekStart,
          meals: data.meals,
          preferences: data.preferences,
          generated_at: new Date().toISOString(),
        }

        const { data: saved, error: upsertErr } = await supabase
          .from('meal_plans')
          .upsert(payload, { onConflict: 'household_id,week_start' })
          .select()
          .single()

        if (upsertErr) throw upsertErr

        setPlan(saved)

        trackEvent(Events.MealPlanGenerated, {
          servings,
          vegetarian: vegetarian ? 'yes' : 'no',
          fridge_items: fridge_items.length,
          is_premium: data.quota?.is_premium ? 'yes' : 'no',
        })

        return saved
      } catch (err) {
        const wrapped = err instanceof Error ? err : new Error(String(err))
        setError(wrapped)
        throw wrapped
      } finally {
        setGenerating(false)
      }
    },
    [householdId, userId, weekStart]
  )

  // ----------------------------------------------------------
  // Ajoute les ingrédients manquants à la liste de courses
  // ----------------------------------------------------------

  const addMissingToShoppingList = useCallback(
    async (mealIndices) => {
      if (!plan?.meals?.length) return { added: 0, skipped: 0 }
      if (!householdId || !userId) return { added: 0, skipped: 0 }

      const meals = Array.isArray(mealIndices)
        ? plan.meals.filter((_, idx) => mealIndices.includes(idx))
        : plan.meals

      // Dédoublonne par nom (insensible à la casse)
      const seen = new Set()
      const items = []
      for (const m of meals) {
        for (const ing of m.ingredients_missing ?? []) {
          const key = String(ing).trim().toLowerCase()
          if (!key || seen.has(key)) continue
          seen.add(key)
          items.push({
            household_id: householdId,
            user_id: userId,
            name: String(ing).trim().slice(0, 160),
            quantity: 1,
            checked: false,
          })
        }
      }

      if (items.length === 0) return { added: 0, skipped: 0 }

      const { data, error: insertErr } = await supabase
        .from('shopping_items')
        .insert(items)
        .select('id')

      if (insertErr) {
        if (import.meta.env.DEV) {
          console.warn('[useMealPlan] add to shopping failed:', insertErr)
        }
        throw insertErr
      }

      trackEvent(Events.MealPlanShoppingAdded, {
        added: data?.length ?? items.length,
      })

      return { added: data?.length ?? items.length, skipped: 0 }
    },
    [plan, householdId, userId]
  )

  return {
    plan,
    weekStart,
    loading,
    generating,
    error,
    generate,
    addMissingToShoppingList,
    refresh,
  }
}

// ============================================================
// Helpers exportés (utilisables côté UI)
// ============================================================

/**
 * Renvoie la date du lundi de la semaine en cours au format YYYY-MM-DD
 * en heure locale (ce que l'utilisateur attend, pas UTC).
 *
 * @returns {string}
 */
export function mondayOfThisWeekIso() {
  const d = new Date()
  const day = d.getDay() // 0 = dimanche, 1 = lundi, ...
  const diff = day === 0 ? -6 : 1 - day
  d.setDate(d.getDate() + diff)
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

/**
 * Format lisible : "Sem. du 28 avril au 4 mai 2026"
 */
export function formatWeekRange(weekStartIso) {
  if (!weekStartIso) return ''
  const start = new Date(weekStartIso)
  const end = new Date(start)
  end.setDate(end.getDate() + 6)
  const fmt = new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'long',
  })
  const fmtFull = new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  return `Du ${fmt.format(start)} au ${fmtFull.format(end)}`
}

export default useMealPlan
