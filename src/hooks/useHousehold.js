import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { useAuth } from '../contexts/AuthContext.jsx'

/**
 * Hook pour gérer le foyer (household) actif :
 * - lecture du household actif (le premier où le user est membre)
 * - liste des membres (rôle, identité partielle pour la vie privée)
 * - liste des invitations (pending et historique)
 * - actions owner : invite, cancelInvitation, removeMember
 * - actions membre : leave
 *
 * Stratégie d'affichage des emails :
 * - l'email du user courant est toujours connu
 * - pour les autres membres, on essaie de retrouver l'email dans
 *   `household_invitations` (invitation acceptée par ce user)
 * - sinon, on tombe sur un libellé générique
 *
 * @returns {{
 *   household: object|null,
 *   members: Array<{ user_id: string, role: string, joined_at: string, email_hint: string|null, is_self: boolean }>,
 *   invitations: Array<object>,
 *   isOwner: boolean,
 *   loading: boolean,
 *   error: Error|null,
 *   inviteMember: (email: string, role?: string) => Promise<object>,
 *   cancelInvitation: (id: string) => Promise<void>,
 *   removeMember: (userId: string) => Promise<void>,
 *   leaveHousehold: () => Promise<void>,
 *   refresh: () => Promise<void>,
 * }}
 */
export function useHousehold() {
  const { user } = useAuth()
  const [household, setHousehold] = useState(null)
  const [rawMembers, setRawMembers] = useState([])
  const [invitations, setInvitations] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchAll = useCallback(async () => {
    if (!user?.id) {
      setHousehold(null)
      setRawMembers([])
      setInvitations([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    try {
      // 1. Tous les memberships du user
      const { data: memberships, error: membershipsErr } = await supabase
        .from('household_members')
        .select('household_id, role')
        .eq('user_id', user.id)

      if (membershipsErr) throw membershipsErr

      const householdIds = (memberships ?? []).map((m) => m.household_id)
      if (householdIds.length === 0) {
        setHousehold(null)
        setRawMembers([])
        setInvitations([])
        return
      }

      // 2. Le premier household (MVP — switch multi-foyer plus tard)
      const { data: households, error: hhErr } = await supabase
        .from('households')
        .select('*')
        .in('id', householdIds)
        .order('created_at', { ascending: true })
        .limit(1)

      if (hhErr) throw hhErr
      const activeHousehold = households?.[0] ?? null
      setHousehold(activeHousehold)
      if (!activeHousehold) {
        setRawMembers([])
        setInvitations([])
        return
      }

      // 3. Membres et invitations en parallèle
      const [{ data: members, error: memErr }, { data: invits, error: invErr }] =
        await Promise.all([
          supabase
            .from('household_members')
            .select('user_id, role, joined_at')
            .eq('household_id', activeHousehold.id)
            .order('joined_at', { ascending: true }),
          supabase
            .from('household_invitations')
            .select('*')
            .eq('household_id', activeHousehold.id)
            .order('created_at', { ascending: false }),
        ])

      if (memErr) throw memErr
      if (invErr) throw invErr

      setRawMembers(members ?? [])
      setInvitations(invits ?? [])
    } catch (e) {
      if (import.meta.env.DEV) {
        // eslint-disable-next-line no-console
        console.warn('[useHousehold] fetch failed', e)
      }
      setError(e)
    } finally {
      setLoading(false)
    }
  }, [user?.id])

  useEffect(() => {
    fetchAll()
  }, [fetchAll])

  // ------------------------------------------------------------
  // Realtime : un autre device coche/ajoute un membre → rafraîchit
  // ------------------------------------------------------------
  useEffect(() => {
    if (!household?.id) return undefined

    const channel = supabase
      .channel(`household-${household.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'household_members',
          filter: `household_id=eq.${household.id}`,
        },
        () => fetchAll(),
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'household_invitations',
          filter: `household_id=eq.${household.id}`,
        },
        () => fetchAll(),
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [household?.id, fetchAll])

  // ------------------------------------------------------------
  // Décoration : email_hint pour chaque membre
  // ------------------------------------------------------------
  const members = useMemo(() => {
    const acceptedByMap = new Map()
    for (const inv of invitations) {
      if (inv.status === 'accepted' && inv.accepted_by) {
        acceptedByMap.set(inv.accepted_by, inv.email)
      }
    }
    return rawMembers.map((m) => ({
      ...m,
      is_self: m.user_id === user?.id,
      email_hint:
        m.user_id === user?.id ? user?.email ?? null : (acceptedByMap.get(m.user_id) ?? null),
    }))
  }, [rawMembers, invitations, user?.id, user?.email])

  const isOwner = household?.owner_id === user?.id

  // ------------------------------------------------------------
  // Actions
  // ------------------------------------------------------------
  const inviteMember = useCallback(
    async (email, role = 'member') => {
      if (!household) throw new Error('Aucun foyer actif.')

      // supabase.functions.invoke transforme silencieusement les status non-2xx
      // en FunctionsHttpError sans exposer le body → on appelle l'Edge Function
      // via fetch direct pour pouvoir extraire le `error` renvoyé par le backend.
      const supabaseUrl = supabase.supabaseUrl
      const session = (await supabase.auth.getSession())?.data?.session
      const accessToken = session?.access_token
      if (!accessToken) throw new Error('Session expirée, reconnecte-toi.')

      const res = await fetch(`${supabaseUrl}/functions/v1/invite-member`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
          apikey: supabase.supabaseKey,
        },
        body: JSON.stringify({ household_id: household.id, email, role }),
      })

      let body = null
      try {
        body = await res.json()
      } catch {
        body = null
      }

      if (!res.ok) {
        const message =
          body?.error ||
          body?.message ||
          `Erreur Edge Function (HTTP ${res.status})`
        const err = new Error(message)
        err.code = body?.code
        err.status = res.status
        throw err
      }

      await fetchAll()
      return body
    },
    [household, fetchAll],
  )

  const cancelInvitation = useCallback(
    async (id) => {
      const { error: updateErr } = await supabase
        .from('household_invitations')
        .update({ status: 'cancelled' })
        .eq('id', id)
      if (updateErr) throw updateErr
      await fetchAll()
    },
    [fetchAll],
  )

  const removeMember = useCallback(
    async (userId) => {
      if (!household) throw new Error('Aucun foyer actif.')
      if (userId === household.owner_id) {
        throw new Error("L'owner ne peut pas être retiré du foyer.")
      }
      const { error: deleteErr } = await supabase
        .from('household_members')
        .delete()
        .eq('household_id', household.id)
        .eq('user_id', userId)
      if (deleteErr) throw deleteErr
      await fetchAll()
    },
    [household, fetchAll],
  )

  const leaveHousehold = useCallback(async () => {
    if (!household) throw new Error('Aucun foyer actif.')
    if (household.owner_id === user?.id) {
      throw new Error("L'owner ne peut pas quitter son propre foyer.")
    }
    const { error: deleteErr } = await supabase
      .from('household_members')
      .delete()
      .eq('household_id', household.id)
      .eq('user_id', user.id)
    if (deleteErr) throw deleteErr
    await fetchAll()
  }, [household, user?.id, fetchAll])

  return {
    household,
    members,
    invitations,
    isOwner,
    loading,
    error,
    inviteMember,
    cancelInvitation,
    removeMember,
    leaveHousehold,
    refresh: fetchAll,
  }
}

export default useHousehold
