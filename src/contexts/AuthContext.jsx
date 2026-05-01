import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { setSentryUser } from '../lib/sentry.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true

    /**
     * Récupération de la session au démarrage.
     * Si le refresh token stocké est invalide ou expiré, Supabase
     * renvoie une erreur 400. On nettoie alors silencieusement
     * pour éviter de polluer la console à chaque chargement.
     */
    const initSession = async () => {
      try {
        const { data, error } = await supabase.auth.getSession()
        if (error) {
          if (import.meta.env.DEV) {
            console.warn('[auth] session invalid, clearing local state:', error.message)
          }
          await supabase.auth.signOut().catch(() => {})
          if (!mounted) return
          setSession(null)
          setUser(null)
          setSentryUser(null)
        } else {
          if (!mounted) return
          setSession(data.session)
          setUser(data.session?.user ?? null)
          setSentryUser(data.session?.user ?? null)
        }
      } catch (err) {
        if (import.meta.env.DEV) {
          console.warn('[auth] init failed:', err?.message || err)
        }
        if (!mounted) return
        setSession(null)
        setUser(null)
        setSentryUser(null)
      } finally {
        if (mounted) setLoading(false)
      }
    }

    initSession()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      if (!mounted) return
      setSession(newSession)
      setUser(newSession?.user ?? null)
      setSentryUser(newSession?.user ?? null)
    })

    /**
     * Filet de sécurité : Supabase tente parfois un refresh
     * automatique en arrière-plan (timer interne `_recoverAndRefresh`)
     * dont l'erreur "Invalid Refresh Token" est jetée hors de notre
     * try/catch. On capte le rejet non géré et on purge proprement.
     */
    const handleRejection = (event) => {
      const reason = event?.reason
      const message =
        reason instanceof Error
          ? reason.message
          : typeof reason === 'string'
            ? reason
            : reason?.message || ''

      if (
        typeof message === 'string' &&
        /Invalid Refresh Token|Refresh Token Not Found/i.test(message)
      ) {
        event.preventDefault?.()
        if (import.meta.env.DEV) {
          console.warn('[auth] caught stale refresh rejection, signing out')
        }
        supabase.auth.signOut().catch(() => {})
        if (mounted) {
          setSession(null)
          setUser(null)
          setSentryUser(null)
        }
      }
    }

    window.addEventListener('unhandledrejection', handleRejection)

    return () => {
      mounted = false
      subscription.unsubscribe()
      window.removeEventListener('unhandledrejection', handleRejection)
    }
  }, [])

  const signIn = async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
    return data
  }

  const signUp = async (email, password, metadata = {}) => {
    // emailRedirectTo construit dynamiquement le lien du mail de confirmation
    // → fonctionne en dev (localhost) ET en prod sans dépendre uniquement
    // du Site URL Supabase. Doit être whitelisté dans les Redirect URLs Supabase.
    const redirectTo = typeof window !== 'undefined' ? `${window.location.origin}/login` : undefined
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: metadata,
        emailRedirectTo: redirectTo,
      },
    })
    if (error) throw error
    return data
  }

  const signOut = async () => {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
  }

  const resetPassword = async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    if (error) throw error
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        isAuthenticated: !!user,
        signIn,
        signUp,
        signOut,
        resetPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
