import { supabase } from '../lib/supabase.js'

/**
 * Service AntiGaspi — Programme de parrainage.
 *
 * Modèle : 1 mois Premium offert au parrain quand son filleul devient
 * Premium (cf. migration 0013_referrals.sql + trigger
 * `reward_referrer_on_premium`).
 */

/**
 * Récupère le code de parrainage du user courant + ses statistiques.
 * Le code est généré automatiquement par trigger à l'inscription.
 *
 * @returns {Promise<{
 *   code: string,
 *   total_signups: number,
 *   total_conversions: number,
 *   total_months_earned: number,
 *   created_at: string,
 * }|null>}
 */
export async function fetchMyReferralCode() {
  const { data, error } = await supabase
    .from('referral_codes')
    .select('code, total_signups, total_conversions, total_months_earned, created_at')
    .maybeSingle()

  if (error) throw error
  return data
}

/**
 * Liste les filleuls du user courant (parrain).
 * RLS : on ne voit que les referrals où on est referrer ou referee.
 *
 * @returns {Promise<Array<{
 *   id: string,
 *   referee_id: string,
 *   status: 'pending'|'converted'|'rewarded',
 *   signed_up_at: string,
 *   converted_at: string|null,
 *   rewarded_at: string|null,
 * }>>}
 */
export async function fetchMyReferrals() {
  const { data: auth } = await supabase.auth.getUser()
  const uid = auth?.user?.id
  if (!uid) return []

  const { data, error } = await supabase
    .from('referrals')
    .select('id, referee_id, status, signed_up_at, converted_at, rewarded_at')
    .eq('referrer_id', uid)
    .order('signed_up_at', { ascending: false })

  if (error) throw error
  return data ?? []
}

/**
 * Mappe un code d'erreur Postgres custom (RAISE EXCEPTION) en message
 * utilisateur lisible. La migration utilise des codes en majuscules
 * comme `CODE_NOT_FOUND`, `ALREADY_REFERRED`, etc. dans le message
 * d'erreur Postgres.
 *
 * @param {Error|object} err
 * @returns {string}
 */
function humanizeReferralError(err) {
  const message = String(err?.message || err || '')
  if (message.includes('CODE_NOT_FOUND')) {
    return 'Ce code de parrainage est inconnu.'
  }
  if (message.includes('CANNOT_USE_OWN_CODE')) {
    return 'Tu ne peux pas utiliser ton propre code de parrainage.'
  }
  if (message.includes('ALREADY_REFERRED')) {
    return 'Tu as déjà été parrainé par quelqu’un, on ne peut pas changer.'
  }
  if (message.includes('CODE_REQUIRED')) {
    return 'Code de parrainage manquant.'
  }
  if (message.includes('NOT_AUTHENTICATED')) {
    return 'Connexion requise pour appliquer un code.'
  }
  return message || 'Code invalide'
}

/**
 * Applique un code de parrainage pour le user courant.
 * À appeler juste après l'inscription si l'utilisateur a renseigné
 * un code (via formulaire ou URL `?ref=`).
 *
 * @param {string} code
 * @returns {Promise<{ ok: boolean, code: string, referrer_id: string }>}
 * @throws {Error} avec message lisible (`humanizeReferralError`)
 */
export async function applyReferralCode(code) {
  const cleaned = String(code || '')
    .trim()
    .toUpperCase()
  if (!cleaned) {
    throw new Error('Code de parrainage manquant.')
  }

  const { data, error } = await supabase.rpc('apply_referral_code', {
    p_code: cleaned,
  })

  if (error) {
    if (import.meta.env.DEV) {
      console.warn('[applyReferralCode] error:', error)
    }
    throw new Error(humanizeReferralError(error))
  }

  return data
}

/**
 * Construit l'URL de partage d'un code de parrainage.
 * On part du `window.location.origin` pour fonctionner en preview, prod
 * et localhost sans config statique.
 *
 * @param {string} code
 * @returns {string}
 */
export function buildReferralLink(code) {
  if (typeof window === 'undefined') return ''
  if (!code) return ''
  return `${window.location.origin}/signup?ref=${encodeURIComponent(code)}`
}

/**
 * Texte par défaut proposé pour le partage (Web Share API,
 * SMS, WhatsApp, etc.). Reste court pour passer dans un SMS.
 *
 * @param {string} code
 * @param {string} [link]
 * @returns {string}
 */
export function buildShareText(code, link) {
  const url = link || buildReferralLink(code)
  return `Découvre AntiGaspi pour réduire ton gaspillage alimentaire. Inscris-toi avec mon code ${code} : ${url}`
}
