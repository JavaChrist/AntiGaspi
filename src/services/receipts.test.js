// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock du client Supabase : on ne teste que la couche service
const invokeMock = vi.fn()
vi.mock('../lib/supabase.js', () => ({
  supabase: {
    functions: { invoke: (...args) => invokeMock(...args) },
  },
}))

const { scanReceipt, compressImage } = await import('./receipts.js')

beforeEach(() => {
  invokeMock.mockReset()
})

describe('scanReceipt', () => {
  it('rejette si l\u2019image n\u2019est pas une data URL', async () => {
    await expect(scanReceipt('pas une image')).rejects.toThrow(/data URL/)
    expect(invokeMock).not.toHaveBeenCalled()
  })

  it('appelle l\u2019Edge Function scan-receipt avec le payload image', async () => {
    invokeMock.mockResolvedValue({
      data: {
        items: [{ name: 'Pain', quantity: 1, unit: 'piece', category: 'boulangerie' }],
        quota: { used: 1, limit: 1, is_premium: false },
      },
      error: null,
    })

    const dataUrl = 'data:image/jpeg;base64,AAAA'
    const result = await scanReceipt(dataUrl)

    expect(invokeMock).toHaveBeenCalledTimes(1)
    expect(invokeMock).toHaveBeenCalledWith('scan-receipt', {
      body: { image: dataUrl },
    })
    expect(result.items).toHaveLength(1)
    expect(result.items[0].name).toBe('Pain')
  })

  it('jette une erreur si la fonction renvoie aucun item', async () => {
    invokeMock.mockResolvedValue({
      data: { items: [] },
      error: null,
    })
    await expect(scanReceipt('data:image/jpeg;base64,AAAA')).rejects.toThrow(/Aucun produit/i)
  })

  it('extrait le message d\u2019erreur depuis le contexte de la fonction', async () => {
    const fakeContext = {
      status: 429,
      clone: () => ({
        json: async () => ({
          error: 'Limite gratuite atteinte (1/1 scan ce mois).',
          quota: { used: 1, limit: 1, is_premium: false },
        }),
      }),
    }

    invokeMock.mockResolvedValue({
      data: null,
      error: Object.assign(new Error('Edge Function returned a non-2xx status code'), {
        context: fakeContext,
      }),
    })

    let caught
    try {
      await scanReceipt('data:image/jpeg;base64,AAAA')
    } catch (err) {
      caught = err
    }

    expect(caught).toBeInstanceOf(Error)
    expect(caught.message).toMatch(/Limite gratuite atteinte/)
    expect(caught.status).toBe(429)
    expect(caught.quota).toEqual({ used: 1, limit: 1, is_premium: false })
  })

  it('garde le message d\u2019origine si le body n\u2019est pas parsable', async () => {
    invokeMock.mockResolvedValue({
      data: null,
      error: Object.assign(new Error('Network error'), { context: null }),
    })
    await expect(scanReceipt('data:image/jpeg;base64,AAAA')).rejects.toThrow(/Network error/)
  })
})

describe('compressImage', () => {
  it('rejette les non-images', async () => {
    const fakeFile = new Blob(['hello'], { type: 'text/plain' })
    await expect(compressImage(fakeFile)).rejects.toThrow(/image/i)
  })

  it('rejette si aucun fichier n\u2019est fourni', async () => {
    await expect(compressImage(null)).rejects.toThrow(/manquante/i)
  })

  // Note : le test "compresse vraiment une image" demande un canvas
  // fonctionnel, ce que jsdom ne fournit pas par défaut. On laisse
  // ce cas de côté pour ne pas dépendre de canvas.node ou puppeteer.
})
