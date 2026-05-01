// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'

// --- Mocks ---------------------------------------------------------------

vi.mock('../contexts/AuthContext.jsx', () => ({
  useAuth: () => ({ user: { id: 'user-1' } }),
}))

vi.mock('../lib/analytics.js', () => ({
  trackEvent: vi.fn(),
  Events: {
    RecipeGenerated: 'recipe_generated',
    RecipeFavorited: 'recipe_favorited',
  },
}))

const servicesMock = {
  generateRecipe: vi.fn(),
  saveRecipe: vi.fn(),
  listRecipes: vi.fn(),
  toggleFavorite: vi.fn(),
  deleteRecipe: vi.fn(),
  fetchUsageQuota: vi.fn(),
  extractRecipeIngredients: vi.fn(() => []),
}

vi.mock('../services/recipes.js', () => servicesMock)

const { useRecipes } = await import('./useRecipes.js')
const analytics = await import('../lib/analytics.js')

beforeEach(() => {
  vi.clearAllMocks()
})

describe('useRecipes', () => {
  it('charge la liste, le quota et expose les favoris', async () => {
    servicesMock.listRecipes.mockResolvedValue([
      { id: 'r1', title: 'Soupe', is_favorite: false },
      { id: 'r2', title: 'Tarte', is_favorite: true },
    ])
    servicesMock.fetchUsageQuota.mockResolvedValue({
      used: 2,
      limit: 5,
      isPremium: false,
    })

    const { result } = renderHook(() => useRecipes())

    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(servicesMock.listRecipes).toHaveBeenCalledWith({ limit: 100 })
    expect(servicesMock.fetchUsageQuota).toHaveBeenCalledWith('user-1')
    expect(result.current.recipes).toHaveLength(2)
    expect(result.current.favorites).toHaveLength(1)
    expect(result.current.favorites[0].id).toBe('r2')
    expect(result.current.quota).toEqual({
      used: 2,
      limit: 5,
      isPremium: false,
    })
  })

  it('generate met à jour le quota retourné et tracke un événement Plausible', async () => {
    servicesMock.listRecipes.mockResolvedValue([])
    servicesMock.fetchUsageQuota.mockResolvedValue({
      used: 0,
      limit: 5,
      isPremium: false,
    })
    servicesMock.generateRecipe.mockResolvedValue({
      title: 'Quiche Lorraine',
      content_md: '## Recette',
      quota: { used: 1, limit: 5, is_premium: false },
    })

    const { result } = renderHook(() => useRecipes())
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.generate({
        ingredients: ['oeufs', 'lardons'],
        servings: 4,
        difficulty: 'easy',
        vegetarian: false,
      })
    })

    expect(servicesMock.generateRecipe).toHaveBeenCalledWith({
      ingredients: ['oeufs', 'lardons'],
      servings: 4,
      difficulty: 'easy',
      vegetarian: false,
    })
    expect(result.current.quota).toEqual({
      used: 1,
      limit: 5,
      isPremium: false,
    })
    expect(analytics.trackEvent).toHaveBeenCalledWith('recipe_generated', {
      ingredients_count: 2,
      servings: 4,
      difficulty: 'easy',
      vegetarian: 'no',
    })
  })

  it('save ajoute la recette en tête de liste', async () => {
    servicesMock.listRecipes.mockResolvedValue([
      { id: 'old', title: 'Vieille', is_favorite: false },
    ])
    servicesMock.fetchUsageQuota.mockResolvedValue({
      used: 0,
      limit: 5,
      isPremium: false,
    })
    servicesMock.saveRecipe.mockResolvedValue({
      id: 'new',
      title: 'Nouvelle',
      is_favorite: false,
    })

    const { result } = renderHook(() => useRecipes())
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.save({ title: 'Nouvelle', content_md: '...' }, 'h1')
    })

    expect(servicesMock.saveRecipe).toHaveBeenCalledWith({
      userId: 'user-1',
      householdId: 'h1',
      recipe: { title: 'Nouvelle', content_md: '...' },
    })
    expect(result.current.recipes[0].id).toBe('new')
    expect(result.current.recipes).toHaveLength(2)
  })

  it('favorite met à jour la recette en place et tracke quand on ajoute', async () => {
    servicesMock.listRecipes.mockResolvedValue([{ id: 'r1', title: 'Soupe', is_favorite: false }])
    servicesMock.fetchUsageQuota.mockResolvedValue({
      used: 0,
      limit: 5,
      isPremium: false,
    })
    servicesMock.toggleFavorite.mockResolvedValue({
      id: 'r1',
      title: 'Soupe',
      is_favorite: true,
    })

    const { result } = renderHook(() => useRecipes())
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.favorite('r1', true)
    })

    expect(servicesMock.toggleFavorite).toHaveBeenCalledWith('r1', true)
    expect(result.current.recipes[0].is_favorite).toBe(true)
    expect(result.current.favorites).toHaveLength(1)
    expect(analytics.trackEvent).toHaveBeenCalledWith('recipe_favorited')
  })

  it('remove supprime la recette du state', async () => {
    servicesMock.listRecipes.mockResolvedValue([
      { id: 'r1', title: 'A', is_favorite: false },
      { id: 'r2', title: 'B', is_favorite: false },
    ])
    servicesMock.fetchUsageQuota.mockResolvedValue({
      used: 0,
      limit: 5,
      isPremium: false,
    })
    servicesMock.deleteRecipe.mockResolvedValue(undefined)

    const { result } = renderHook(() => useRecipes())
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.remove('r1')
    })

    expect(servicesMock.deleteRecipe).toHaveBeenCalledWith('r1')
    expect(result.current.recipes).toHaveLength(1)
    expect(result.current.recipes[0].id).toBe('r2')
  })

  it('refresh signale les erreurs via state.error sans planter', async () => {
    servicesMock.listRecipes.mockRejectedValue(new Error('Réseau KO'))
    servicesMock.fetchUsageQuota.mockResolvedValue({
      used: 0,
      limit: 5,
      isPremium: false,
    })

    const { result } = renderHook(() => useRecipes())
    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.error).toBeInstanceOf(Error)
    expect(result.current.error.message).toBe('Réseau KO')
    expect(result.current.recipes).toEqual([])
  })
})
