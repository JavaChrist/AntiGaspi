import { useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { useAuth } from '../contexts/AuthContext.jsx'
import { applyReferralCode } from '../services/referrals.js'

const PENDING_REF_KEY = 'antigaspi_pending_referral'

/**
 * Hook AntiGaspi — Applique le code de parrainage en attente.
 *
 * Pourquoi ce hook ?
 * Le RPC `apply_referral_code` nécessite `auth.uid()`, donc on ne peut
 * pas l'appeler au moment du `signUp()` (le user n'est pas encore
 * authentifié tant que l'email n'est pas confirmé).
 *
 * À la place :
 *   1. Signup.jsx stocke le code dans localStorage (`PENDING_REF_KEY`)
 *      avant de lancer le signUp().
 *   2. Ce hook (monté dans App.jsx) écoute les changements d'auth.
 *      Dès qu'un user devient authentifié et qu'il a un code en attente,
 *      on appelle apply_referral_code et on nettoie le localStorage.
 *
 * Idempotent : si le RPC échoue (déjà parrainé, propre code, etc.), on
 * affiche un toast discret et on supprime quand même la clé pour ne pas
 * réessayer en boucle.
 */
export function usePendingReferral() {
  const { user, isAuthenticated } = useAuth()
  // Garde-fou pour ne traiter qu'une seule fois par session
  const consumedRef = useRef(false)

  useEffect(() => {
    if (!isAuthenticated || !user?.id) return
    if (consumedRef.current) return

    let pending
    try {
      pending = localStorage.getItem(PENDING_REF_KEY)
    } catch {
      return
    }
    if (!pending) return

    consumedRef.current = true

    applyReferralCode(pending)
      .then(() => {
        toast.success('Parrainage validé !', {
          description: 'Ton parrain recevra son mois Premium gratuit dès que tu passeras Premium.',
        })
      })
      .catch((err) => {
        if (import.meta.env.DEV) {
          console.warn('[usePendingReferral] apply failed:', err?.message)
        }
        // On affiche seulement si l'erreur est pertinente pour l'utilisateur
        // (les erreurs "déjà parrainé" peuvent venir d'un retry, on ignore).
        const msg = String(err?.message || '')
        if (!msg.includes('Tu as déjà été parrainé') && !msg.includes('Code invalide')) {
          toast.error('Code de parrainage non appliqué', {
            description: msg,
          })
        }
      })
      .finally(() => {
        try {
          localStorage.removeItem(PENDING_REF_KEY)
        } catch {
          /* ignore */
        }
      })
  }, [isAuthenticated, user?.id])
}

export default usePendingReferral
