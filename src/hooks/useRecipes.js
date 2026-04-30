import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '../contexts/AuthContext.jsx'
import {
  deleteRecipe,
  fetchUsageQuota,
  generateRecipe,
  listRecipes,
  saveRecipe,
  toggleFavorite,
} from '../services/recipes.js'
import { trackEvent, Events } from '../lib/analytics.js'

/**
 * Hook AntiGaspi — recettes IA.
 *
 * - recipes  : historique trié par date desc (avec is_favorite)
 * - quota    : { used, limit, isPremium } pour le freemium (5 / mois)
 * - generate : appelle l'Edge Function Mistral (ne sauvegarde PAS)
 * - save     : persiste une recette générée
 * - favorite : toggle is_favorite
 * - remove   : delete une recette
 * - refresh  : re-fetch list + quota
 *
 * @returns {{
 *   recipes: Array<object>,
 *   favorites: Array<object>,
 *   quota: { used: number, limit: number, isPremium: boolean },
 *   loading: boolean,
 *   error: Error|null,
 *   generate: (params: { ingredients: string[], servings?: number, difficulty?: 'easy'|'medium'|'hard' }) => Promise<object>,
 *   save: (recipe: object, householdId?: string|null) => Promise<object>,
 *   favorite: (id: string, isFavorite: boolean) => Promise<object>,
 *   remove: (id: string) => Promise<void>,
 *   refresh: () => Promise<void>,
 * }}
 */
export function useRecipes() {
  const { user } = useAuth()
  const userId = user?.id ?? null

  const [recipes, setRecipes] = useState([])
  const [quota, setQuota] = useState({ used: 0, limit: 5, isPremium: false })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const activeUserIdRef = useRef(userId)
  useEffect(() => {
    activeUserIdRef.current = userId
  }, [userId])

  const refresh = useCallback(async () => {
    if (!userId) {
      setRecipes([])
      setQuota({ used: 0, limit: 5, isPremium: false })
      setLoading(false)
      return
    }

    const requestedFor = userId
    setLoading(true)
    setError(null)

    try {
      const [list, q] = await Promise.all([
        listRecipes({ limit: 100 }),
        fetchUsageQuota(userId),
      ])
      if (activeUserIdRef.current !== requestedFor) return
      setRecipes(list)
      setQuota(q)
    } catch (err) {
      if (activeUserIdRef.current !== requestedFor) return
      if (import.meta.env.DEV) {
        console.warn('[useRecipes] refresh failed:', err?.message || err)
      }
      setError(err instanceof Error ? err : new Error(String(err)))
    } finally {
      if (activeUserIdRef.current === requestedFor) {
        setLoading(false)
      }
    }
  }, [userId])

  useEffect(() => {
    refresh()
  }, [refresh])

  const generate = useCallback(
    async ({ ingredients, servings, difficulty, vegetarian }) => {
      const recipe = await generateRecipe({
        ingredients,
        servings,
        difficulty,
        vegetarian,
      })
      if (recipe?.quota) {
        setQuota({
          used: recipe.quota.used ?? 0,
          limit: recipe.quota.limit ?? 5,
          isPremium: !!recipe.quota.is_premium,
        })
      }
      trackEvent(Events.RecipeGenerated, {
        ingredients_count: Array.isArray(ingredients) ? ingredients.length : 0,
        servings: servings || 2,
        difficulty: difficulty || 'easy',
        vegetarian: vegetarian ? 'yes' : 'no',
      })
      return recipe
    },
    [],
  )

  const save = useCallback(
    async (recipe, householdId = null) => {
      if (!userId) throw new Error('Utilisateur non authentifié')
      const inserted = await saveRecipe({ userId, householdId, recipe })
      setRecipes((prev) => [inserted, ...prev])
      return inserted
    },
    [userId],
  )

  const favorite = useCallback(async (id, isFav) => {
    const updated = await toggleFavorite(id, isFav)
    setRecipes((prev) => prev.map((r) => (r.id === id ? updated : r)))
    if (isFav) {
      trackEvent(Events.RecipeFavorited)
    }
    return updated
  }, [])

  const remove = useCallback(async (id) => {
    await deleteRecipe(id)
    setRecipes((prev) => prev.filter((r) => r.id !== id))
  }, [])

  const favorites = recipes.filter((r) => r.is_favorite)

  return {
    recipes,
    favorites,
    quota,
    loading,
    error,
    generate,
    save,
    favorite,
    remove,
    refresh,
  }
}

export default useRecipes
