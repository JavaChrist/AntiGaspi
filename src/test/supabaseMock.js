import { vi } from 'vitest'

/**
 * Helper de mock pour le client Supabase utilisé dans les tests Vitest.
 *
 * Pourquoi ce helper ?
 * Le SDK Supabase expose un query builder chainable (`from().select().eq()…`)
 * qui peut soit être await directement (thenable), soit terminer par `single()`
 * / `maybeSingle()`. Recoder ce builder à la main dans chaque test serait
 * fastidieux et source d'erreur. Ce helper crée une chaîne minimale qui :
 *
 * - Renvoie `this` sur toutes les méthodes intermédiaires (`select`, `eq`,
 *   `order`, `insert`, `update`, `delete`, `filter`).
 * - Résout le `result` quand on await directement la chaîne (via `then`).
 * - Résout le `result` quand on appelle `single()` ou `maybeSingle()`.
 *
 * @param {{ data?: any, error?: any }} result
 */
export function makeChain(result = { data: null, error: null }) {
  const chain = {}
  const passthroughs = [
    'select',
    'insert',
    'update',
    'delete',
    'upsert',
    'eq',
    'neq',
    'gt',
    'gte',
    'lt',
    'lte',
    'in',
    'is',
    'like',
    'ilike',
    'order',
    'limit',
    'range',
    'filter',
    'match',
    'or',
  ]
  for (const m of passthroughs) {
    chain[m] = vi.fn(() => chain)
  }
  chain.maybeSingle = vi.fn(() => Promise.resolve(result))
  chain.single = vi.fn(() => Promise.resolve(result))
  chain.then = (resolve, reject) => Promise.resolve(result).then(resolve, reject)
  return chain
}

/**
 * Construit un objet `supabase` mocké configurable.
 *
 * @param {object} [opts]
 * @param {Record<string, () => any>} [opts.from]   - Map { table: () => chain }
 * @param {Record<string, (args: any) => any>} [opts.rpc]  - Map { rpcName: (args) => result }
 * @param {(name: string) => object} [opts.channel] - Optionnel, factory de channel realtime
 */
export function makeSupabaseMock({ from = {}, rpc = {}, channel } = {}) {
  const channelObj = {
    on: vi.fn(function on() {
      return this
    }),
    subscribe: vi.fn(function subscribe() {
      return this
    }),
    unsubscribe: vi.fn(function unsubscribe() {
      return this
    }),
  }

  return {
    from: vi.fn((table) => {
      const handler = from[table]
      return handler ? handler() : makeChain({ data: [], error: null })
    }),
    rpc: vi.fn((name, args) => {
      const handler = rpc[name]
      const result = handler ? handler(args) : { data: null, error: null }
      return Promise.resolve(result)
    }),
    channel: vi.fn(channel ?? (() => channelObj)),
    removeChannel: vi.fn(),
    functions: {
      invoke: vi.fn(() => Promise.resolve({ data: null, error: null })),
    },
    auth: {
      getSession: vi.fn(() => Promise.resolve({ data: { session: null }, error: null })),
    },
  }
}
