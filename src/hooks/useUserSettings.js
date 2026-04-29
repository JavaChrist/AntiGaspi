import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { useAuth } from '../contexts/AuthContext.jsx'

const DEFAULTS = {
  theme: 'dark',
  language: 'fr',
  onboarding_completed: false,
  marketing_consent: false,
  notify_expirations: true,
  notify_days_before: 3,
}

/**
 * Hook pour gérer la table public.user_settings (préférences utilisateur).
 *
 * Une ligne est créée automatiquement à l'inscription via le trigger
 * `on_auth_user_created` (cf migration 0001). Si la ligne est manquante
 * (ex: trigger désactivé), on la crée à la volée.
 *
 * @returns {{
 *   settings: object|null,
 *   loading: boolean,
 *   error: Error|null,
 *   updateSettings: (patch: object) => Promise<object>,
 *   refresh: () => Promise<void>,
 * }}
 */
export function useUserSettings() {
  const { user } = useAuth()
  const [settings, setSettings] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchSettings = useCallback(async () => {
    if (!user?.id) {
      setSettings(null)
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    try {
      const { data, error: selectErr } = await supabase
        .from('user_settings')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle()

      if (selectErr) throw selectErr

      if (!data) {
        // Filet de sécurité : si le trigger n'a pas créé la ligne
        const { data: created, error: insertErr } = await supabase
          .from('user_settings')
          .insert({ user_id: user.id })
          .select('*')
          .single()
        if (insertErr) throw insertErr
        setSettings({ ...DEFAULTS, ...created })
      } else {
        setSettings({ ...DEFAULTS, ...data })
      }
    } catch (e) {
      if (import.meta.env.DEV) {
        // eslint-disable-next-line no-console
        console.warn('[useUserSettings] fetch failed', e)
      }
      setError(e)
    } finally {
      setLoading(false)
    }
  }, [user?.id])

  useEffect(() => {
    fetchSettings()
  }, [fetchSettings])

  const updateSettings = useCallback(
    async (patch) => {
      if (!user?.id) throw new Error('Non authentifié')
      const { data, error: updateErr } = await supabase
        .from('user_settings')
        .update(patch)
        .eq('user_id', user.id)
        .select('*')
        .single()
      if (updateErr) throw updateErr
      setSettings((prev) => ({ ...DEFAULTS, ...prev, ...data }))
      return data
    },
    [user?.id],
  )

  return {
    settings,
    loading,
    error,
    updateSettings,
    refresh: fetchSettings,
  }
}

export default useUserSettings
