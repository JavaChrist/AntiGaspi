import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { searchProductByName } from './openfoodfacts.js'

describe('searchProductByName', () => {
  let originalFetch

  beforeEach(() => {
    originalFetch = globalThis.fetch
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
    vi.restoreAllMocks()
  })

  it('retourne { found: false } pour une requête vide ou trop courte', async () => {
    const fetchSpy = vi.fn()
    globalThis.fetch = fetchSpy

    expect(await searchProductByName('')).toMatchObject({ found: false })
    expect(await searchProductByName('  ')).toMatchObject({ found: false })
    expect(await searchProductByName('a')).toMatchObject({ found: false })
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('nettoie les indications de poids/volume avant la recherche', async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ products: [] }),
    })
    globalThis.fetch = fetchSpy

    await searchProductByName('Pain complet 500G')

    expect(fetchSpy).toHaveBeenCalledTimes(1)
    const url = fetchSpy.mock.calls[0][0]
    expect(url).toContain('search_terms=Pain+complet')
    expect(url).not.toContain('500G')
  })

  it('retourne le premier produit normalisé avec son image', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          products: [
            {
              product_name_fr: 'Pain complet bio',
              brands: 'Marque A, Marque B',
              image_front_url: 'https://example.com/pain.jpg',
              categories_tags: ['en:breads', 'en:whole-breads'],
            },
          ],
        }),
    })

    const result = await searchProductByName('Pain complet')

    expect(result).toMatchObject({
      found: true,
      name: 'Pain complet bio',
      brand: 'Marque A',
      image: 'https://example.com/pain.jpg',
      category: 'Whole breads',
    })
  })

  it("retourne { found: false } quand l'API ne renvoie aucun produit", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ products: [] }),
    })

    const result = await searchProductByName('xyzqwertynonexistent')
    expect(result.found).toBe(false)
    expect(result.image).toBeNull()
  })

  it('retourne { found: false } sur erreur HTTP sans planter', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: () => Promise.resolve({}),
    })

    const result = await searchProductByName('Pain complet')
    expect(result.found).toBe(false)
  })

  it('retourne { found: false } sur erreur réseau sans planter', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('Network down'))

    const result = await searchProductByName('Pain complet')
    expect(result.found).toBe(false)
  })

  it('respecte un AbortSignal externe', async () => {
    const controller = new AbortController()
    globalThis.fetch = vi.fn(
      (_url, opts) =>
        new Promise((_resolve, reject) => {
          opts.signal?.addEventListener('abort', () => {
            const err = new Error('aborted')
            err.name = 'AbortError'
            reject(err)
          })
        })
    )

    const promise = searchProductByName('Pain complet', { signal: controller.signal })
    controller.abort()
    const result = await promise
    expect(result.found).toBe(false)
  })
})
