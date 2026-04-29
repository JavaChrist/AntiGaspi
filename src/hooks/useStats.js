import { useMemo } from 'react'
import { useFridge } from './useFridge.js'
import { useRecipes } from './useRecipes.js'
import { useShoppingList } from './useShoppingList.js'

/**
 * Hook agrégateur pour la page Stats.
 *
 * Réutilise les hooks existants (cache local, realtime déjà câblé) et
 * dérive des séries prêtes pour recharts.
 *
 * @returns {{
 *   loading: boolean,
 *   kpis: { products: number, urgent: number, warning: number, ok: number, recipes: number, recipesThisMonth: number, favorites: number, shopping: number },
 *   dlcDistribution: Array<{ name: string, value: number, fill: string }>,
 *   categoriesDistribution: Array<{ name: string, value: number }>,
 *   recipesByMonth: Array<{ month: string, label: string, count: number }>,
 *   shoppingProgress: { pending: number, checked: number, percent: number },
 * }}
 */
export function useStats() {
  const fridge = useFridge()
  const recipesHook = useRecipes()
  const shopping = useShoppingList()

  const loading = fridge.loading || recipesHook.loading || shopping.loading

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
    // Buckets pour les 6 derniers mois (mois courant inclus)
    const now = new Date()
    const buckets = []
    for (let i = 5; i >= 0; i--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1))
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
      const label = d.toLocaleDateString('fr-FR', {
        month: 'short',
        year: '2-digit',
      })
      buckets.push({ month: key, label, count: 0 })
    }

    const idx = new Map(buckets.map((b, i) => [b.month, i]))

    for (const r of recipesHook.recipes) {
      if (!r.created_at) continue
      const d = new Date(r.created_at)
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
      const i = idx.get(key)
      if (i !== undefined) buckets[i].count += 1
    }

    return buckets
  }, [recipesHook.recipes])

  const shoppingProgress = useMemo(() => {
    const { pending, checked, total } = shopping.byStatus
    const percent = total === 0 ? 0 : Math.round((checked / total) * 100)
    return { pending, checked, percent }
  }, [shopping.byStatus])

  return {
    loading,
    kpis,
    dlcDistribution,
    categoriesDistribution,
    recipesByMonth,
    shoppingProgress,
  }
}

export default useStats
