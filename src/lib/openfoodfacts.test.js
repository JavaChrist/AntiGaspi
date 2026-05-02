import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// On mocke le client supabase AVANT d'importer le module testé,
// car searchProductByName l'importe au top-level.
const invokeMock = vi.fn()
vi.mock('./supabase.js', () => ({
  supabase: {
    functions: {
      invoke: (...args) => invokeMock(...args),
    },
  },
}))

const { searchProductByName } = await import('./openfoodfacts.js')

describe('searchProductByName', () => {
  beforeEach(() => {
    invokeMock.mockReset()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('retourne { found: false } pour une requête vide ou trop courte', async () => {
    expect(await searchProductByName('')).toMatchObject({ found: false })
    expect(await searchProductByName('  ')).toMatchObject({ found: false })
    expect(await searchProductByName('a')).toMatchObject({ found: false })
    expect(invokeMock).not.toHaveBeenCalled()
  })

  it('nettoie les indications de poids/volume avant la recherche', async () => {
    invokeMock.mockResolvedValue({ data: { found: false }, error: null })

    await searchProductByName('Pain complet 500G')

    expect(invokeMock).toHaveBeenCalledTimes(1)
    const [name, opts] = invokeMock.mock.calls[0]
    expect(name).toBe('search-product')
    expect(opts.body.query).toBe('Pain complet')
    expect(opts.body.query).not.toContain('500G')
  })

  it('transmet bien la query nettoyée et un page_size par défaut', async () => {
    invokeMock.mockResolvedValue({ data: { found: false }, error: null })

    await searchProductByName('Yaourt nature')

    const [, opts] = invokeMock.mock.calls[0]
    expect(opts.body.query).toBe('Yaourt nature')
    expect(opts.body.page_size).toBe(8)
  })

  it("propage l'indice de catégorie quand fourni", async () => {
    invokeMock.mockResolvedValue({ data: { found: false }, error: null })

    await searchProductByName('Yaourt nature', { category: 'laitages' })

    const [, opts] = invokeMock.mock.calls[0]
    expect(opts.body.category).toBe('laitages')
  })

  it('omet la catégorie quand non fournie', async () => {
    invokeMock.mockResolvedValue({ data: { found: false }, error: null })

    await searchProductByName('Pain complet')

    const [, opts] = invokeMock.mock.calls[0]
    expect(opts.body.category).toBeUndefined()
  })

  it("retourne directement l'objet renvoyé par l'Edge Function quand found=true", async () => {
    invokeMock.mockResolvedValue({
      data: {
        found: true,
        name: 'Pain complet bio',
        brand: 'Marque A',
        image: 'https://example.com/pain.jpg',
        category: 'Whole breads',
      },
      error: null,
    })

    const result = await searchProductByName('Pain complet')
    expect(result).toMatchObject({
      found: true,
      name: 'Pain complet bio',
      brand: 'Marque A',
      image: 'https://example.com/pain.jpg',
    })
  })

  it("retourne { found: false } si l'Edge Function renvoie found=false", async () => {
    invokeMock.mockResolvedValue({ data: { found: false }, error: null })

    const result = await searchProductByName('xyzqwertynonexistent')
    expect(result.found).toBe(false)
    expect(result.image).toBeNull()
  })

  it("retourne { found: false } si l'Edge Function renvoie une erreur", async () => {
    invokeMock.mockResolvedValue({
      data: null,
      error: { message: 'Edge Function non déployée' },
    })

    const result = await searchProductByName('Pain complet')
    expect(result.found).toBe(false)
  })

  it('retourne { found: false } sur exception réseau sans planter', async () => {
    invokeMock.mockRejectedValue(new Error('Network down'))

    const result = await searchProductByName('Pain complet')
    expect(result.found).toBe(false)
  })

  it('propage le AbortSignal externe à supabase.functions.invoke', async () => {
    invokeMock.mockResolvedValue({ data: { found: false }, error: null })
    const controller = new AbortController()

    await searchProductByName('Pain complet', { signal: controller.signal })

    const [, opts] = invokeMock.mock.calls[0]
    expect(opts.signal).toBe(controller.signal)
  })
})
