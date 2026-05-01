// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { makeChain } from '../test/supabaseMock.js'

// --- Mocks ---------------------------------------------------------------

vi.mock('../contexts/AuthContext.jsx', () => ({
  useAuth: () => ({ user: { id: 'user-1' } }),
}))

const supabaseState = {
  fromHandlers: /** @type {Record<string, () => any>} */ ({}),
  invokeHandlers: /** @type {Record<string, (body: any) => any>} */ ({}),
}

vi.mock('../lib/supabase.js', () => ({
  supabase: {
    from: vi.fn((table) => {
      const h = supabaseState.fromHandlers[table]
      return h ? h() : makeChain({ data: null, error: null })
    }),
    channel: vi.fn(() => ({
      on: vi.fn().mockReturnThis(),
      subscribe: vi.fn().mockReturnThis(),
    })),
    removeChannel: vi.fn(),
    functions: {
      invoke: vi.fn((name, opts) => {
        const h = supabaseState.invokeHandlers[name]
        const result = h ? h(opts?.body ?? {}) : { data: null, error: null }
        return Promise.resolve(result)
      }),
    },
  },
}))

const { useSubscription } = await import('./useSubscription.js')

beforeEach(() => {
  supabaseState.fromHandlers = {}
  supabaseState.invokeHandlers = {}
})

function isoOffsetDays(offset) {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return d.toISOString()
}

describe('useSubscription', () => {
  it('expose isPremium=true quand status=active et valid_until dans le futur', async () => {
    supabaseState.fromHandlers['subscriptions'] = () =>
      makeChain({
        data: {
          id: 'sub1',
          status: 'active',
          valid_until: isoOffsetDays(30),
        },
        error: null,
      })

    const { result } = renderHook(() => useSubscription())
    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.subscription?.id).toBe('sub1')
    expect(result.current.isPremium).toBe(true)
    expect(result.current.isPending).toBe(false)
  })

  it('expose isPremium=false quand status=active mais valid_until expiré', async () => {
    supabaseState.fromHandlers['subscriptions'] = () =>
      makeChain({
        data: {
          id: 'sub1',
          status: 'active',
          valid_until: isoOffsetDays(-1),
        },
        error: null,
      })

    const { result } = renderHook(() => useSubscription())
    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.isPremium).toBe(false)
  })

  it('expose isPending=true quand status=pending', async () => {
    supabaseState.fromHandlers['subscriptions'] = () =>
      makeChain({
        data: { id: 'sub1', status: 'pending', valid_until: null },
        error: null,
      })

    const { result } = renderHook(() => useSubscription())
    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.isPending).toBe(true)
    expect(result.current.isPremium).toBe(false)
  })

  it('expose isPremium=false quand aucune subscription', async () => {
    supabaseState.fromHandlers['subscriptions'] = () => makeChain({ data: null, error: null })

    const { result } = renderHook(() => useSubscription())
    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.subscription).toBeNull()
    expect(result.current.isPremium).toBe(false)
    expect(result.current.isPending).toBe(false)
  })

  it('subscribe retourne le checkout_url et refetch la subscription', async () => {
    let fetchCount = 0
    supabaseState.fromHandlers['subscriptions'] = () => {
      fetchCount += 1
      return makeChain({
        data: { id: 'sub1', status: 'pending', valid_until: null },
        error: null,
      })
    }
    supabaseState.invokeHandlers['mollie-create-subscription'] = () => ({
      data: { checkout_url: 'https://mollie.test/pay/abc' },
      error: null,
    })

    const { result } = renderHook(() => useSubscription())
    await waitFor(() => expect(result.current.loading).toBe(false))
    const initialFetchCount = fetchCount

    let subscribeResult
    await act(async () => {
      subscribeResult = await result.current.subscribe()
    })

    expect(subscribeResult.checkout_url).toBe('https://mollie.test/pay/abc')
    // refetch après subscribe
    expect(fetchCount).toBeGreaterThan(initialFetchCount)
  })

  it('subscribe lève une erreur si checkout_url manquant', async () => {
    supabaseState.fromHandlers['subscriptions'] = () => makeChain({ data: null, error: null })
    supabaseState.invokeHandlers['mollie-create-subscription'] = () => ({
      data: { something: 'else' },
      error: null,
    })

    const { result } = renderHook(() => useSubscription())
    await waitFor(() => expect(result.current.loading).toBe(false))

    await expect(result.current.subscribe()).rejects.toThrow(/URL de paiement manquante/i)
  })

  it('cancel appelle l\u2019Edge Function mollie-cancel-subscription', async () => {
    supabaseState.fromHandlers['subscriptions'] = () =>
      makeChain({
        data: {
          id: 'sub1',
          status: 'active',
          valid_until: isoOffsetDays(30),
        },
        error: null,
      })
    supabaseState.invokeHandlers['mollie-cancel-subscription'] = () => ({
      data: { ok: true },
      error: null,
    })

    const { result } = renderHook(() => useSubscription())
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.cancel()
    })

    const { supabase } = await import('../lib/supabase.js')
    expect(supabase.functions.invoke).toHaveBeenCalledWith('mollie-cancel-subscription', {
      body: {},
    })
  })

  it('checkPaymentStatus retourne le status renvoyé par l\u2019Edge Function', async () => {
    supabaseState.fromHandlers['subscriptions'] = () => makeChain({ data: null, error: null })
    supabaseState.invokeHandlers['mollie-check-payment-status'] = () => ({
      data: { status: 'canceled' },
      error: null,
    })

    const { result } = renderHook(() => useSubscription())
    await waitFor(() => expect(result.current.loading).toBe(false))

    let status
    await act(async () => {
      status = await result.current.checkPaymentStatus()
    })

    expect(status).toBe('canceled')
  })
})
