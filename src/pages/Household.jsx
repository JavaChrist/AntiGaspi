import { useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { Link } from 'react-router-dom'
import {
  Users,
  Mail,
  UserPlus,
  Crown,
  X,
  Copy,
  Check,
  LogOut,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import Button from '../components/ui/Button.jsx'
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx'
import { useAuth } from '../contexts/AuthContext.jsx'
import { useHousehold } from '../hooks/useHousehold.js'
import { useSubscription } from '../hooks/useSubscription.js'
import { trackEvent, Events } from '../lib/analytics.js'

function CopyButton({ value }) {
  const [copied, setCopied] = useState(false)
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      toast.error('Impossible de copier le lien')
    }
  }
  return (
    <button
      type="button"
      onClick={handleCopy}
      className="p-2 rounded-xl text-gray-600 dark:text-gray-300 hover:bg-light-hover dark:hover:bg-dark-hover hover:text-brand-500 transition"
      aria-label="Copier le lien d'invitation"
    >
      {copied ? <Check size={18} className="text-brand-500" /> : <Copy size={18} />}
    </button>
  )
}

function MemberRow({ member, isOwnerView, householdOwnerId, onRemove }) {
  const isOwner = member.user_id === householdOwnerId
  const display =
    member.email_hint ||
    (member.is_self ? 'Toi' : `Membre #${member.user_id.slice(0, 6)}`)

  return (
    <li className="flex items-center justify-between gap-3 py-3 border-b border-light-border dark:border-dark-border last:border-0">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-10 h-10 rounded-full bg-brand-100 dark:bg-brand-900/30 flex items-center justify-center text-brand-600 dark:text-brand-400 font-semibold shrink-0">
          {(member.email_hint || (member.is_self && 'M') || 'M')
            .charAt(0)
            .toUpperCase()}
        </div>
        <div className="min-w-0">
          <p className="font-medium text-gray-900 dark:text-white truncate">
            {display}
            {member.is_self && (
              <span className="ml-2 text-xs text-gray-500 dark:text-gray-400">
                (toi)
              </span>
            )}
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400 inline-flex items-center gap-1">
            {isOwner ? (
              <>
                <Crown size={12} aria-hidden="true" /> Owner
              </>
            ) : (
              'Membre'
            )}
          </p>
        </div>
      </div>
      {isOwnerView && !isOwner && (
        <button
          type="button"
          onClick={() => onRemove(member)}
          className="p-2 rounded-xl text-gray-500 hover:text-red-500 hover:bg-red-500/10 transition"
          aria-label="Retirer ce membre"
        >
          <Trash2 size={18} />
        </button>
      )}
    </li>
  )
}

function InvitationRow({ invitation, onCancel, onShowLink }) {
  const statusBadge =
    invitation.status === 'pending'
      ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
      : invitation.status === 'accepted'
        ? 'bg-brand-500/15 text-brand-600 dark:text-brand-400'
        : 'bg-gray-500/15 text-gray-500'

  const statusLabel =
    {
      pending: 'En attente',
      accepted: 'Acceptée',
      cancelled: 'Annulée',
      expired: 'Expirée',
    }[invitation.status] ?? invitation.status

  return (
    <li className="flex items-center justify-between gap-3 py-3 border-b border-light-border dark:border-dark-border last:border-0">
      <div className="min-w-0">
        <p className="font-medium text-gray-900 dark:text-white truncate inline-flex items-center gap-1.5">
          <Mail size={14} aria-hidden="true" className="text-gray-400" />
          {invitation.email}
        </p>
        <p className="text-xs text-gray-500 dark:text-gray-400">
          <span
            className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${statusBadge}`}
          >
            {statusLabel}
          </span>
          {invitation.status === 'pending' && (
            <span className="ml-2">
              expire le{' '}
              {new Date(invitation.expires_at).toLocaleDateString('fr-FR')}
            </span>
          )}
        </p>
      </div>
      {invitation.status === 'pending' && (
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onShowLink(invitation)}
            className="p-2 rounded-xl text-gray-500 hover:text-brand-500 hover:bg-light-hover dark:hover:bg-dark-hover transition"
            aria-label="Voir le lien d'invitation"
            title="Voir le lien d'invitation"
          >
            <Copy size={18} />
          </button>
          <button
            type="button"
            onClick={() => onCancel(invitation)}
            className="p-2 rounded-xl text-gray-500 hover:text-red-500 hover:bg-red-500/10 transition"
            aria-label="Annuler cette invitation"
          >
            <X size={18} />
          </button>
        </div>
      )}
    </li>
  )
}

function UnauthenticatedLanding() {
  return (
    <>
      <Helmet>
        <title>Mon foyer — AntiGaspi</title>
      </Helmet>
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <Users className="text-brand-500 mx-auto mb-4" size={64} />
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-4">
          Connecte-toi pour gérer ton foyer
        </h1>
        <Link to="/login">
          <Button>Se connecter</Button>
        </Link>
      </div>
    </>
  )
}

export default function Household() {
  const { isAuthenticated, loading: authLoading } = useAuth()
  const { isPremium } = useSubscription()
  const {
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
  } = useHousehold()

  const [email, setEmail] = useState('')
  const [inviting, setInviting] = useState(false)
  const [lastLink, setLastLink] = useState(null)
  const [memberToRemove, setMemberToRemove] = useState(null)
  const [confirmLeave, setConfirmLeave] = useState(false)

  if (!authLoading && !isAuthenticated) {
    return <UnauthenticatedLanding />
  }

  const pendingInvitations = invitations.filter((i) => i.status === 'pending')
  const pastInvitations = invitations.filter((i) => i.status !== 'pending')

  const handleInvite = async (e) => {
    e.preventDefault()
    if (!email.trim()) return

    setInviting(true)
    try {
      const result = await inviteMember(email.trim().toLowerCase())
      setEmail('')
      trackEvent(Events.HouseholdInvited, {
        email_sent: result?.email_sent ? 'yes' : 'no',
      })
      if (result?.email_sent) {
        toast.success(`Invitation envoyée à ${result.invitation.email}`)
      } else {
        // Resend pas configuré → on affiche le lien
        setLastLink(result?.link ?? null)
        toast.success(
          'Invitation créée. Copie le lien et envoie-le à la personne invitée.',
        )
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Impossible de créer l\u2019invitation'
      toast.error(message)
    } finally {
      setInviting(false)
    }
  }

  const handleCancelInvitation = async (invitation) => {
    try {
      await cancelInvitation(invitation.id)
      toast.success('Invitation annulée')
    } catch {
      toast.error('Erreur lors de l\u2019annulation')
    }
  }

  const handleShowLink = async (invitation) => {
    const origin = window.location.origin
    const link = `${origin}/invite/${invitation.token}`
    try {
      await navigator.clipboard.writeText(link)
      toast.success('Lien copié dans le presse-papier')
    } catch {
      setLastLink(link)
    }
  }

  const handleRemoveMember = async () => {
    if (!memberToRemove) return
    try {
      await removeMember(memberToRemove.user_id)
      toast.success('Membre retiré du foyer')
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Impossible de retirer ce membre'
      toast.error(message)
    } finally {
      setMemberToRemove(null)
    }
  }

  const handleLeave = async () => {
    try {
      await leaveHousehold()
      toast.success('Tu as quitté le foyer')
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Impossible de quitter le foyer'
      toast.error(message)
    } finally {
      setConfirmLeave(false)
    }
  }

  return (
    <>
      <Helmet>
        <title>Mon foyer — AntiGaspi</title>
        <meta
          name="description"
          content="Invite ta famille ou tes colocataires à partager ton frigo AntiGaspi."
        />
      </Helmet>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6">
        <header>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Users size={32} className="text-brand-500" aria-hidden="true" />
            Mon foyer
          </h1>
          <p className="mt-1 text-gray-600 dark:text-gray-400">
            {household
              ? `Frigo «\u00a0${household.name}\u00a0» partagé avec ${members.length} membre${members.length > 1 ? 's' : ''}.`
              : 'Aucun foyer actif pour le moment.'}
          </p>
        </header>

        {error && (
          <div
            role="alert"
            className="rounded-xl bg-red-500/10 text-red-600 dark:text-red-400 p-4 text-sm"
          >
            {error.message}
          </div>
        )}

        {loading && !household ? (
          <div
            aria-hidden="true"
            className="h-40 rounded-2xl bg-light-card dark:bg-dark-card shadow-xl animate-pulse"
          />
        ) : (
          household && (
            <>
              {/* Inviter (owner uniquement) */}
              {isOwner &&
                (isPremium ? (
                  <section className="rounded-2xl bg-light-card dark:bg-dark-card shadow-xl p-6 space-y-4">
                    <header className="space-y-1">
                      <h2 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                        <UserPlus size={20} className="text-brand-500" aria-hidden="true" />
                        Inviter quelqu'un
                      </h2>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        Saisis l'email de la personne. Elle recevra un lien pour rejoindre ton frigo.
                      </p>
                    </header>
                    <form onSubmit={handleInvite} className="flex flex-col sm:flex-row gap-3">
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="email@exemple.fr"
                        required
                        aria-label="Email \u00e0 inviter"
                        className="flex-1 bg-light-input dark:bg-dark-input rounded-xl px-4 py-3 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 transition focus:ring-2 focus:ring-brand-500 outline-none"
                      />
                      <Button type="submit" loading={inviting} icon={UserPlus}>
                        Inviter
                      </Button>
                    </form>

                    {lastLink && (
                      <div className="rounded-xl bg-light-input dark:bg-dark-input p-4 space-y-2">
                        <p className="text-sm text-gray-700 dark:text-gray-300 font-medium">
                          Lien d'invitation à partager :
                        </p>
                        <div className="flex items-center gap-2">
                          <code className="flex-1 text-xs text-gray-600 dark:text-gray-400 break-all">
                            {lastLink}
                          </code>
                          <CopyButton value={lastLink} />
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          L'email Resend n'a pas pu être envoyé — copie ce lien manuellement.
                        </p>
                      </div>
                    )}
                  </section>
                ) : (
                  <section className="rounded-2xl bg-gradient-to-br from-brand-50 to-light-card dark:from-brand-900/20 dark:to-dark-card shadow-xl p-6 space-y-4 border-2 border-brand-500/30">
                    <header className="space-y-2">
                      <h2 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                        <Crown size={20} className="text-brand-500" aria-hidden="true" />
                        Mode famille — réservé aux abonnés Premium
                      </h2>
                      <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
                        Le mode famille te permet d'inviter ta femme, tes
                        enfants ou tes colocataires à partager ton frigo, ta
                        liste de courses et tes recettes. C'est l'une des
                        fonctionnalités phares du plan Premium à 2,99{'\u00a0'}€
                        par mois.
                      </p>
                    </header>
                    <ul className="text-sm text-gray-600 dark:text-gray-300 space-y-1 list-disc pl-5">
                      <li>Invitations par email avec lien sécurisé</li>
                      <li>Frigo synchronisé en temps réel</li>
                      <li>Liste de courses partagée</li>
                      <li>Notifications DLC pour tout le foyer</li>
                    </ul>
                    <div className="pt-2">
                      <Link to="/premium">
                        <Button icon={Crown} className="w-full sm:w-auto">
                          Découvrir Premium
                        </Button>
                      </Link>
                    </div>
                  </section>
                ))}

              {/* Membres */}
              <section className="rounded-2xl bg-light-card dark:bg-dark-card shadow-xl p-6">
                <header className="mb-4">
                  <h2 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                    <Users size={20} className="text-brand-500" aria-hidden="true" />
                    Membres ({members.length})
                  </h2>
                </header>
                <ul className="divide-y divide-light-border dark:divide-dark-border">
                  {members.map((m) => (
                    <MemberRow
                      key={m.user_id}
                      member={m}
                      isOwnerView={isOwner}
                      householdOwnerId={household.owner_id}
                      onRemove={setMemberToRemove}
                    />
                  ))}
                </ul>

                {!isOwner && (
                  <div className="pt-4 mt-4 border-t border-light-border dark:border-dark-border">
                    <Button
                      variant="secondary"
                      icon={LogOut}
                      onClick={() => setConfirmLeave(true)}
                    >
                      Quitter ce foyer
                    </Button>
                  </div>
                )}
              </section>

              {/* Invitations */}
              {isOwner && (pendingInvitations.length > 0 || pastInvitations.length > 0) && (
                <section className="rounded-2xl bg-light-card dark:bg-dark-card shadow-xl p-6">
                  <header className="mb-4">
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                      <Mail size={20} className="text-brand-500" aria-hidden="true" />
                      Invitations
                    </h2>
                  </header>

                  {pendingInvitations.length > 0 && (
                    <>
                      <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                        En attente
                      </h3>
                      <ul className="divide-y divide-light-border dark:divide-dark-border mb-4">
                        {pendingInvitations.map((inv) => (
                          <InvitationRow
                            key={inv.id}
                            invitation={inv}
                            onCancel={handleCancelInvitation}
                            onShowLink={handleShowLink}
                          />
                        ))}
                      </ul>
                    </>
                  )}

                  {pastInvitations.length > 0 && (
                    <>
                      <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                        Historique
                      </h3>
                      <ul className="divide-y divide-light-border dark:divide-dark-border">
                        {pastInvitations.slice(0, 10).map((inv) => (
                          <InvitationRow
                            key={inv.id}
                            invitation={inv}
                            onCancel={handleCancelInvitation}
                            onShowLink={handleShowLink}
                          />
                        ))}
                      </ul>
                    </>
                  )}
                </section>
              )}

              <p className="text-xs text-gray-500 dark:text-gray-400 text-center">
                Vie privée : les autres membres ne voient que les emails associés à des invitations explicites.
                {' '}
                <Link to="/politique-confidentialite" className="text-brand-500 hover:underline">
                  En savoir plus.
                </Link>
              </p>
            </>
          )
        )}
      </div>

      <ConfirmDialog
        isOpen={!!memberToRemove}
        onClose={() => setMemberToRemove(null)}
        onConfirm={handleRemoveMember}
        title="Retirer ce membre du foyer ?"
        message={`${memberToRemove?.email_hint || 'Ce membre'} perdra l'accès au frigo partagé. Cette action est immédiate.`}
        confirmText="Oui, retirer"
        variant="danger"
      />

      <ConfirmDialog
        isOpen={confirmLeave}
        onClose={() => setConfirmLeave(false)}
        onConfirm={handleLeave}
        title="Quitter ce foyer ?"
        message="Tu n'auras plus accès aux produits et recettes partagés du frigo."
        confirmText="Oui, quitter"
        variant="danger"
      />
    </>
  )
}
