// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { makeChain, makeSupabaseMock } from '../test/supabaseMock.js'

// --- Mocks ---------------------------------------------------------------

vi.mock('../contexts/AuthContext.jsx', () => ({
  useAuth: () => ({ user: { id: 'user-1' } }),
}))

vi.mock('../lib/analytics.js', () => ({
  trackEvent: vi.fn(),
  Events: {
    MealPlanGenerated: 'meal_plan_generated',
    MealPlanShoppingAdded: 'meal_plan_shopping_added',
  },
}))

const generateMealPlanMock = vi.fn()
vi.mock('../services/menus.js', () => ({
  generateMealPlan: (...args) => generateMealPlanMock(...args),
}))

const supabaseFactory = { current: makeSupabaseMock() }
vi.mock('../lib/supabase.js', () => ({
  get supabase() {
    return supabaseFactory.current
  },
}))

const { useMealPlan, mondayOfThisWeekIso, formatWeekRange } = await import('./useMealPlan.js')

beforeEach(() => {
  vi.clearAllMocks()
})

// ----------------------------------------------------------------------
// Helpers
// ----------------------------------------------------------------------

function fakePlan(overrides = {}) {
  return {
    id: 'plan-1',
    household_id: 'house-1',
    user_id: 'user-1',
    week_start: mondayOfThisWeekIso(),
    meals: Array.from({ length: 7 }).map((_, i) => ({
      day: i + 1,
      day_label: 'Jour',
      title: `Plat ${i + 1}`,
      ingredients_used: ['yaourt'],
      ingredients_missing: ['riz'],
    })),
    preferences: { vegetarian: false, servings: 2 },
    generated_at: new Date().toISOString(),
    ...overrides,
  }
}

// ----------------------------------------------------------------------
// Tests
// ----------------------------------------------------------------------

describe('useMealPlan', () => {
  it('reste vide tant qu\u2019on n\u2019a pas de householdId', async () => {
    supabaseFactory.current = makeSupabaseMock()
    const { result } = renderHook(() => useMealPlan(null))
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.plan).toBeNull()
    expect(supabaseFactory.current.from).not.toHaveBeenCalled()
  })

  it('charge le plan de la semaine pour le household actif', async () => {
    const plan = fakePlan()
    supabaseFactory.current = makeSupabaseMock({
      from: {
        meal_plans: () => makeChain({ data: plan, error: null }),
      },
    })

    const { result } = renderHook(() => useMealPlan('house-1'))

    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(supabaseFactory.current.from).toHaveBeenCalledWith('meal_plans')
    expect(result.current.plan).toEqual(plan)
    expect(result.current.weekStart).toBe(mondayOfThisWeekIso())
  })

  it('generate appelle Mistral, upsert le plan, et tracke l\u2019event', async () => {
    const newPlan = fakePlan({ id: 'plan-2' })

    supabaseFactory.current = makeSupabaseMock({
      from: {
        meal_plans: () => makeChain({ data: newPlan, error: null }),
      },
    })

    generateMealPlanMock.mockResolvedValue({
      week_start: mondayOfThisWeekIso(),
      meals: newPlan.meals,
      preferences: { vegetarian: true, servings: 4 },
      quota: { used: 1, limit: 1, is_premium: false },
    })

    const { result } = renderHook(() => useMealPlan('house-1'))
    await waitFor(() => expect(result.current.loading).toBe(false))

    let saved
    await act(async () => {
      saved = await result.current.generate({
        fridge_items: [{ name: 'tomate', days_left: 1 }],
        vegetarian: true,
        servings: 4,
      })
    })

    expect(generateMealPlanMock).toHaveBeenCalledWith({
      fridge_items: [{ name: 'tomate', days_left: 1 }],
      vegetarian: true,
      servings: 4,
      week_start: mondayOfThisWeekIso(),
    })
    expect(saved).toEqual(newPlan)
    expect(result.current.plan).toEqual(newPlan)

    const analytics = await import('../lib/analytics.js')
    expect(analytics.trackEvent).toHaveBeenCalledWith(
      'meal_plan_generated',
      expect.objectContaining({ servings: 4, vegetarian: 'yes' })
    )
  })

  it('generate remonte l\u2019erreur si Mistral \u00e9choue (quota d\u00e9pass\u00e9)', async () => {
    supabaseFactory.current = makeSupabaseMock({
      from: { meal_plans: () => makeChain({ data: null, error: null }) },
    })

    const quotaErr = Object.assign(new Error('Limite atteinte'), {
      status: 429,
    })
    generateMealPlanMock.mockRejectedValue(quotaErr)

    const { result } = renderHook(() => useMealPlan('house-1'))
    await waitFor(() => expect(result.current.loading).toBe(false))

    await expect(
      act(async () => {
        await result.current.generate({ fridge_items: [] })
      })
    ).rejects.toThrow(/Limite atteinte/)
  })

  it('addMissingToShoppingList d\u00e9doublonne et insert dans shopping_items', async () => {
    const plan = fakePlan({
      meals: [
        {
          day: 1,
          day_label: 'Lundi',
          title: 'Pâtes',
          ingredients_used: [],
          ingredients_missing: ['Riz', 'Tomate'],
        },
        {
          day: 2,
          day_label: 'Mardi',
          title: 'Salade',
          ingredients_used: [],
          ingredients_missing: ['tomate', 'Concombre'], // doublon avec ligne 1
        },
        ...Array.from({ length: 5 }).map((_, i) => ({
          day: i + 3,
          day_label: 'X',
          title: `t${i}`,
          ingredients_used: [],
          ingredients_missing: [],
        })),
      ],
    })

    const insertedIds = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
    supabaseFactory.current = makeSupabaseMock({
      from: {
        meal_plans: () => makeChain({ data: plan, error: null }),
        shopping_items: () => makeChain({ data: insertedIds, error: null }),
      },
    })

    const { result } = renderHook(() => useMealPlan('house-1'))
    await waitFor(() => expect(result.current.loading).toBe(false))

    let outcome
    await act(async () => {
      outcome = await result.current.addMissingToShoppingList()
    })

    expect(outcome.added).toBe(3)
    // Vérifie que `shopping_items` a bien été ciblé
    expect(supabaseFactory.current.from).toHaveBeenCalledWith('shopping_items')
  })

  it('addMissingToShoppingList renvoie 0 si aucun ingredient manquant', async () => {
    const plan = fakePlan({
      meals: Array.from({ length: 7 }).map((_, i) => ({
        day: i + 1,
        day_label: 'X',
        title: `t${i}`,
        ingredients_used: [],
        ingredients_missing: [],
      })),
    })

    supabaseFactory.current = makeSupabaseMock({
      from: { meal_plans: () => makeChain({ data: plan, error: null }) },
    })

    const { result } = renderHook(() => useMealPlan('house-1'))
    await waitFor(() => expect(result.current.loading).toBe(false))

    let outcome
    await act(async () => {
      outcome = await result.current.addMissingToShoppingList()
    })

    expect(outcome).toEqual({ added: 0, skipped: 0 })
  })
})

describe('helpers', () => {
  it('mondayOfThisWeekIso retourne un YYYY-MM-DD valide', () => {
    const v = mondayOfThisWeekIso()
    expect(v).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    // Vérifie que c'est bien un lundi
    const d = new Date(`${v}T00:00:00`)
    expect(d.getDay()).toBe(1)
  })

  it('formatWeekRange formate correctement la plage', () => {
    const result = formatWeekRange('2026-04-27') // lundi 27 avril
    expect(result).toMatch(/27 avril/)
    expect(result).toMatch(/3 mai 2026/)
  })

  it('formatWeekRange renvoie une chaîne vide si pas de date', () => {
    expect(formatWeekRange('')).toBe('')
    expect(formatWeekRange(null)).toBe('')
  })
})
