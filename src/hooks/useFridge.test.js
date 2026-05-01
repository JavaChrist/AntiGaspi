// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { makeChain } from '../test/supabaseMock.js'

// --- Mocks de modules (doivent être hoistés AVANT l'import du hook) -------

vi.mock('../contexts/AuthContext.jsx', () => ({
  useAuth: () => ({ user: { id: 'user-1' } }),
}))

vi.mock('../lib/analytics.js', () => ({
  trackEvent: vi.fn(),
  Events: {
    ProductAdded: 'product_added',
    ProductConsumed: 'product_consumed',
    ProductDisposed: 'product_disposed',
  },
}))

// État partagé reconfigurable par chaque test (les handlers sont remis à zéro
// dans `beforeEach`).
const supabaseState = {
  fromHandlers: /** @type {Record<string, () => any>} */ ({}),
  rpcHandlers: /** @type {Record<string, (args: any) => any>} */ ({}),
}

vi.mock('../lib/supabase.js', () => ({
  supabase: {
    from: vi.fn((table) => {
      const h = supabaseState.fromHandlers[table]
      return h ? h() : makeChain({ data: [], error: null })
    }),
    rpc: vi.fn((name, args) => {
      const h = supabaseState.rpcHandlers[name]
      const result = h ? h(args) : { data: null, error: null }
      return Promise.resolve(result)
    }),
    channel: vi.fn(() => ({
      on: vi.fn().mockReturnThis(),
      subscribe: vi.fn().mockReturnThis(),
    })),
    removeChannel: vi.fn(),
  },
}))

// Imports APRÈS les vi.mock pour que le hook récupère bien la version mockée
const { useFridge, FREE_PRODUCTS_LIMIT, DEFAULT_WEIGHT_G, DEFAULT_PRICE_EUR } =
  await import('./useFridge.js')

function isoOffsetDays(offset) {
  // On veut une date locale (pas UTC) parce que getDaysUntilExpiry compare
  // en heures locales. Passer par toISOString décale d'un jour quand on est
  // dans un fuseau positif (ex: UTC+2 en France).
  const d = new Date()
  d.setDate(d.getDate() + offset)
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

beforeEach(() => {
  supabaseState.fromHandlers = {}
  supabaseState.rpcHandlers = {}
})

describe('useFridge', () => {
  it('charge le frigo solo, calcule byStatus et expose le quota Free', async () => {
    supabaseState.fromHandlers['household_members'] = () =>
      makeChain({
        data: [
          {
            household_id: 'h1',
            joined_at: '2025-01-01',
            households: { id: 'h1', owner_id: 'user-1' },
          },
        ],
        error: null,
      })

    supabaseState.rpcHandlers['is_premium'] = () => ({
      data: false,
      error: null,
    })

    supabaseState.fromHandlers['products'] = () =>
      makeChain({
        data: [
          {
            id: 'p1',
            name: 'Yaourt',
            expiry_date: isoOffsetDays(0),
            status: 'active',
          },
          {
            id: 'p2',
            name: 'Pain',
            expiry_date: isoOffsetDays(2),
            status: 'active',
          },
          {
            id: 'p3',
            name: 'Conserve',
            expiry_date: isoOffsetDays(30),
            status: 'active',
          },
        ],
        error: null,
      })

    const { result } = renderHook(() => useFridge())

    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.householdId).toBe('h1')
    expect(result.current.products).toHaveLength(3)
    // Le tri urgent → ok est appliqué (urgent en premier)
    expect(result.current.products[0].id).toBe('p1')
    expect(result.current.byStatus).toEqual({ urgent: 1, warning: 1, ok: 1 })
    expect(result.current.productsCount).toBe(3)
    expect(result.current.productsLimit).toBe(FREE_PRODUCTS_LIMIT)
    expect(result.current.isOwnerPremium).toBe(false)
    expect(result.current.isAtLimit).toBe(false)
  })

  it('priorise un frigo partagé sur le frigo solo (mode famille)', async () => {
    supabaseState.fromHandlers['household_members'] = () =>
      makeChain({
        data: [
          // Solo, créé à l'inscription
          {
            household_id: 'h-solo',
            joined_at: '2025-01-01',
            households: { id: 'h-solo', owner_id: 'user-1' },
          },
          // Partagé : owner != moi → doit être préféré
          {
            household_id: 'h-shared',
            joined_at: '2025-02-01',
            households: { id: 'h-shared', owner_id: 'someone-else' },
          },
        ],
        error: null,
      })

    supabaseState.rpcHandlers['is_premium'] = () => ({
      data: true,
      error: null,
    })

    supabaseState.fromHandlers['products'] = () => makeChain({ data: [], error: null })

    const { result } = renderHook(() => useFridge())

    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.householdId).toBe('h-shared')
    expect(result.current.ownerId).toBe('someone-else')
    expect(result.current.isOwnerPremium).toBe(true)
    expect(result.current.productsLimit).toBe(Infinity)
    expect(result.current.isAtLimit).toBe(false)
  })

  it('addProduct insère avec les valeurs par défaut weight_g / price_eur', async () => {
    supabaseState.fromHandlers['household_members'] = () =>
      makeChain({
        data: [
          {
            household_id: 'h1',
            joined_at: '2025-01-01',
            households: { id: 'h1', owner_id: 'user-1' },
          },
        ],
        error: null,
      })
    supabaseState.rpcHandlers['is_premium'] = () => ({
      data: false,
      error: null,
    })

    let insertPayload = null
    const productsChain = makeChain({
      data: { id: 'new-p', name: 'Tomate', household_id: 'h1' },
      error: null,
    })
    productsChain.insert = vi.fn((payload) => {
      insertPayload = payload
      return productsChain
    })

    let called = 0
    supabaseState.fromHandlers['products'] = () => {
      called += 1
      // 1er appel = SELECT initial (refresh), 2ème = INSERT
      if (called === 1) return makeChain({ data: [], error: null })
      return productsChain
    }

    const { result } = renderHook(() => useFridge())
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.addProduct({
        name: '  Tomate  ',
        quantity: 3,
        category: 'fruits',
      })
    })

    expect(insertPayload).toBeTruthy()
    expect(insertPayload.name).toBe('Tomate')
    expect(insertPayload.household_id).toBe('h1')
    expect(insertPayload.user_id).toBe('user-1')
    expect(insertPayload.quantity).toBe(3)
    expect(insertPayload.initial_quantity).toBe(3)
    expect(insertPayload.weight_g).toBe(DEFAULT_WEIGHT_G)
    expect(insertPayload.price_eur).toBe(DEFAULT_PRICE_EUR)
  })

  it('addProduct lève une erreur typée FREE_PRODUCTS_LIMIT_REACHED', async () => {
    supabaseState.fromHandlers['household_members'] = () =>
      makeChain({
        data: [
          {
            household_id: 'h1',
            joined_at: '2025-01-01',
            households: { id: 'h1', owner_id: 'user-1' },
          },
        ],
        error: null,
      })
    supabaseState.rpcHandlers['is_premium'] = () => ({
      data: false,
      error: null,
    })

    const productsChain = makeChain({
      data: null,
      error: {
        message: 'FREE_PRODUCTS_LIMIT_REACHED',
        hint: 'Limite atteinte sur le plan gratuit, passe en Premium.',
      },
    })

    let called = 0
    supabaseState.fromHandlers['products'] = () => {
      called += 1
      if (called === 1) return makeChain({ data: [], error: null })
      return productsChain
    }

    const { result } = renderHook(() => useFridge())
    await waitFor(() => expect(result.current.loading).toBe(false))

    await expect(result.current.addProduct({ name: 'Carotte' })).rejects.toMatchObject({
      code: 'FREE_PRODUCTS_LIMIT_REACHED',
    })
  })

  it('consumeOne appelle la RPC record_product_event et met à jour le state', async () => {
    supabaseState.fromHandlers['household_members'] = () =>
      makeChain({
        data: [
          {
            household_id: 'h1',
            joined_at: '2025-01-01',
            households: { id: 'h1', owner_id: 'user-1' },
          },
        ],
        error: null,
      })
    supabaseState.rpcHandlers['is_premium'] = () => ({
      data: false,
      error: null,
    })
    supabaseState.fromHandlers['products'] = () =>
      makeChain({
        data: [
          {
            id: 'p1',
            name: 'Œufs',
            quantity: 12,
            initial_quantity: 12,
            expiry_date: isoOffsetDays(5),
            status: 'active',
          },
        ],
        error: null,
      })

    const rpcCalls = []
    supabaseState.rpcHandlers['record_product_event'] = (args) => {
      rpcCalls.push(args)
      return {
        data: {
          id: 'p1',
          name: 'Œufs',
          quantity: 11,
          initial_quantity: 12,
          status: 'active',
        },
        error: null,
      }
    }

    const { result } = renderHook(() => useFridge())
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.products[0].quantity).toBe(12)

    await act(async () => {
      await result.current.consumeOne('p1')
    })

    expect(rpcCalls).toHaveLength(1)
    expect(rpcCalls[0]).toEqual({
      p_product_id: 'p1',
      p_event_type: 'consumed',
      p_quantity: 1,
    })
    // Le produit est toujours présent (status active) mais la quantité est mise à jour
    expect(result.current.products).toHaveLength(1)
    expect(result.current.products[0].quantity).toBe(11)
  })

  it('markConsumed retire le produit du state quand status devient consumed', async () => {
    supabaseState.fromHandlers['household_members'] = () =>
      makeChain({
        data: [
          {
            household_id: 'h1',
            joined_at: '2025-01-01',
            households: { id: 'h1', owner_id: 'user-1' },
          },
        ],
        error: null,
      })
    supabaseState.rpcHandlers['is_premium'] = () => ({
      data: false,
      error: null,
    })
    supabaseState.fromHandlers['products'] = () =>
      makeChain({
        data: [
          {
            id: 'p1',
            name: 'Yaourt',
            quantity: 1,
            initial_quantity: 1,
            expiry_date: isoOffsetDays(2),
            status: 'active',
          },
        ],
        error: null,
      })

    supabaseState.rpcHandlers['record_product_event'] = () => ({
      data: { id: 'p1', name: 'Yaourt', quantity: 0, status: 'consumed' },
      error: null,
    })

    const { result } = renderHook(() => useFridge())
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.products).toHaveLength(1)

    await act(async () => {
      await result.current.markConsumed('p1')
    })

    expect(result.current.products).toHaveLength(0)
  })
})
