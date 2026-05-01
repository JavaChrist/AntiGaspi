// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// Mock du client Supabase
const rpcMock = vi.fn()
const fromMock = vi.fn()
const getUserMock = vi.fn()
vi.mock('../lib/supabase.js', () => ({
  supabase: {
    rpc: (...args) => rpcMock(...args),
    from: (...args) => fromMock(...args),
    auth: {
      getUser: () => getUserMock(),
    },
  },
}))

const {
  applyReferralCode,
  buildReferralLink,
  buildShareText,
  fetchMyReferralCode,
  fetchMyReferrals,
} = await import('./referrals.js')

beforeEach(() => {
  rpcMock.mockReset()
  fromMock.mockReset()
  getUserMock.mockReset()
})

describe('buildReferralLink', () => {
  const ORIGINAL_LOCATION = window.location

  afterEach(() => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      writable: true,
      value: ORIGINAL_LOCATION,
    })
  })

  it('construit un lien /signup?ref=CODE basé sur window.location.origin', () => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      writable: true,
      value: { origin: 'https://antigaspi.javachrist.fr' },
    })
    expect(buildReferralLink('AG-X9K2')).toBe('https://antigaspi.javachrist.fr/signup?ref=AG-X9K2')
  })

  it('renvoie une chaîne vide si le code est vide', () => {
    expect(buildReferralLink('')).toBe('')
    expect(buildReferralLink(null)).toBe('')
  })
})

describe('buildShareText', () => {
  it('inclut le code et le lien dans le texte de partage', () => {
    const text = buildShareText('AG-X9K2', 'https://demo.test/signup?ref=AG-X9K2')
    expect(text).toContain('AG-X9K2')
    expect(text).toContain('https://demo.test/signup?ref=AG-X9K2')
  })
})

describe('applyReferralCode', () => {
  it('refuse un code vide', async () => {
    await expect(applyReferralCode('   ')).rejects.toThrow(/Code de parrainage manquant/)
    expect(rpcMock).not.toHaveBeenCalled()
  })

  it('appelle le RPC avec le code en MAJUSCULES et trimmed', async () => {
    rpcMock.mockResolvedValue({
      data: { ok: true, code: 'AG-X9K2', referrer_id: 'uuid-parrain' },
      error: null,
    })
    const res = await applyReferralCode('  ag-x9k2  ')
    expect(rpcMock).toHaveBeenCalledWith('apply_referral_code', {
      p_code: 'AG-X9K2',
    })
    expect(res.ok).toBe(true)
  })

  it('humanize une erreur CODE_NOT_FOUND en message lisible', async () => {
    rpcMock.mockResolvedValue({
      data: null,
      error: { message: 'CODE_NOT_FOUND' },
    })
    await expect(applyReferralCode('AG-XXXX')).rejects.toThrow(/Ce code de parrainage est inconnu/)
  })

  it('humanize ALREADY_REFERRED', async () => {
    rpcMock.mockResolvedValue({
      data: null,
      error: { message: 'ALREADY_REFERRED' },
    })
    await expect(applyReferralCode('AG-XXXX')).rejects.toThrow(/déjà été parrainé/)
  })

  it('humanize CANNOT_USE_OWN_CODE', async () => {
    rpcMock.mockResolvedValue({
      data: null,
      error: { message: 'CANNOT_USE_OWN_CODE' },
    })
    await expect(applyReferralCode('AG-XXXX')).rejects.toThrow(/ton propre code/)
  })
})

describe('fetchMyReferralCode', () => {
  it('renvoie la ligne referral_codes du user courant', async () => {
    const maybeSingle = vi.fn().mockResolvedValue({
      data: {
        code: 'AG-X9K2',
        total_signups: 1,
        total_conversions: 0,
        total_months_earned: 0,
        created_at: '2026-04-01T00:00:00Z',
      },
      error: null,
    })
    const select = vi.fn().mockReturnValue({ maybeSingle })
    fromMock.mockReturnValue({ select })

    const row = await fetchMyReferralCode()
    expect(fromMock).toHaveBeenCalledWith('referral_codes')
    expect(row.code).toBe('AG-X9K2')
    expect(row.total_signups).toBe(1)
  })

  it('propage les erreurs Supabase', async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: { message: 'boom' } })
    fromMock.mockReturnValue({ select: () => ({ maybeSingle }) })
    await expect(fetchMyReferralCode()).rejects.toMatchObject({
      message: 'boom',
    })
  })
})

describe('fetchMyReferrals', () => {
  it('renvoie [] si aucun user authentifié', async () => {
    getUserMock.mockResolvedValue({ data: { user: null } })
    const list = await fetchMyReferrals()
    expect(list).toEqual([])
    expect(fromMock).not.toHaveBeenCalled()
  })

  it('liste les referrals où le user est referrer', async () => {
    getUserMock.mockResolvedValue({
      data: { user: { id: 'uuid-parrain' } },
    })
    const order = vi.fn().mockResolvedValue({
      data: [
        {
          id: 'r1',
          referee_id: 'uuid-filleul',
          status: 'pending',
          signed_up_at: '2026-04-01T00:00:00Z',
          converted_at: null,
          rewarded_at: null,
        },
      ],
      error: null,
    })
    const eq = vi.fn().mockReturnValue({ order })
    const select = vi.fn().mockReturnValue({ eq })
    fromMock.mockReturnValue({ select })

    const list = await fetchMyReferrals()
    expect(eq).toHaveBeenCalledWith('referrer_id', 'uuid-parrain')
    expect(list).toHaveLength(1)
    expect(list[0].status).toBe('pending')
  })
})
