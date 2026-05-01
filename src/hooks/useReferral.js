import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../contexts/AuthContext.jsx'
import {
  fetchMyReferralCode,
  fetchMyReferrals,
  buildReferralLink,
  buildShareText,
} from '../services/referrals.js'

/**
 * Hook AntiGaspi — Programme de parrainage.
 *
 * Charge le code de parrainage du user courant + la liste de ses
 * filleuls. Le code est créé automatiquement à l'inscription par
 * trigger DB.
 *
 * @returns {{
 *   code: string|null,
 *   link: string,
 *   shareText: string,
 *   stats: { signups: number, conversions: number, monthsEarned: number },
 *   referrals: Array<object>,
 *   loading: boolean,
 *   error: Error|null,
 *   refresh: () => Promise<void>,
 * }}
 */
export function useReferral() {
  const { user } = useAuth()
  const userId = user?.id ?? null

  const [codeRow, setCodeRow] = useState(null)
  const [referrals, setReferrals] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const activeUserRef = useRef(userId)
  useEffect(() => {
    activeUserRef.current = userId
  }, [userId])

  const refresh = useCallback(async () => {
    if (!userId) {
      setCodeRow(null)
      setReferrals([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)
    const requested = userId

    try {
      const [code, refs] = await Promise.all([fetchMyReferralCode(), fetchMyReferrals()])
      if (activeUserRef.current !== requested) return
      setCodeRow(code)
      setReferrals(refs)
    } catch (err) {
      const wrapped = err instanceof Error ? err : new Error(String(err))
      if (import.meta.env.DEV) {
        console.warn('[useReferral] refresh failed:', wrapped.message)
      }
      setError(wrapped)
    } finally {
      if (activeUserRef.current === requested) setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    refresh()
  }, [refresh])

  const code = codeRow?.code ?? null

  const link = useMemo(() => buildReferralLink(code), [code])
  const shareText = useMemo(() => buildShareText(code, link), [code, link])

  const stats = useMemo(
    () => ({
      signups: codeRow?.total_signups ?? 0,
      conversions: codeRow?.total_conversions ?? 0,
      monthsEarned: codeRow?.total_months_earned ?? 0,
    }),
    [codeRow]
  )

  return {
    code,
    link,
    shareText,
    stats,
    referrals,
    loading,
    error,
    refresh,
  }
}

export default useReferral
