import { useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { Link } from 'react-router-dom'
import {
  Gift,
  Copy,
  Check,
  Share2,
  Users,
  Crown,
  Sparkles,
  Loader2,
  Hourglass,
  Trophy,
} from 'lucide-react'
import { toast } from 'sonner'
import Button from '../components/ui/Button.jsx'
import { useAuth } from '../contexts/AuthContext.jsx'
import { useReferral } from '../hooks/useReferral.js'
import { trackEvent, Events } from '../lib/analytics.js'

const STATUS_LABEL = {
  pending: {
    label: 'Inscrit',
    icon: Hourglass,
    tone: 'bg-gray-100 text-gray-700 dark:bg-dark-input dark:text-gray-300',
  },
  converted: {
    label: 'Premium',
    icon: Sparkles,
    tone: 'bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300',
  },
  rewarded: {
    label: 'Récompensé',
    icon: Trophy,
    tone: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
  },
}

function StatTile({ icon: Icon, label, value, accent }) {
  return (
    <div className="bg-light-card dark:bg-dark-card rounded-2xl p-5 shadow-sm border border-light-border dark:border-dark-border">
      <div className="flex items-center gap-3 mb-2">
        <div className={`p-2 rounded-xl ${accent}`}>
          <Icon size={20} aria-hidden="true" />
        </div>
        <span className="text-sm text-gray-500 dark:text-gray-400">{label}</span>
      </div>
      <p className="text-3xl font-bold text-gray-900 dark:text-white">{value}</p>
    </div>
  )
}

export default function Referral() {
  const { isAuthenticated, loading: authLoading } = useAuth()
  const { code, link, shareText, stats, referrals, loading } = useReferral()
  const [copiedCode, setCopiedCode] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)

  if (!authLoading && !isAuthenticated) {
    return (
      <>
        <Helmet>
          <title>Parrainage — AntiGaspi</title>
        </Helmet>
        <div className="max-w-2xl mx-auto px-4 py-16 text-center">
          <Gift className="text-brand-500 mx-auto mb-4" size={64} />
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-3">
            Parraine et offre 1 mois Premium
          </h1>
          <p className="text-gray-600 dark:text-gray-300 mb-6">
            Connecte-toi pour récupérer ton code de parrainage personnel.
          </p>
          <Link to="/login?redirect=/parrainage">
            <Button>Se connecter</Button>
          </Link>
        </div>
      </>
    )
  }

  const handleCopyCode = async () => {
    if (!code) return
    try {
      await navigator.clipboard.writeText(code)
      setCopiedCode(true)
      setTimeout(() => setCopiedCode(false), 2000)
      trackEvent(Events.ReferralLinkCopied, { type: 'code' })
      toast.success('Code copié')
    } catch {
      toast.error('Impossible de copier le code')
    }
  }

  const handleCopyLink = async () => {
    if (!link) return
    try {
      await navigator.clipboard.writeText(link)
      setCopiedLink(true)
      setTimeout(() => setCopiedLink(false), 2000)
      trackEvent(Events.ReferralLinkCopied, { type: 'link' })
      toast.success('Lien copié')
    } catch {
      toast.error('Impossible de copier le lien')
    }
  }

  const handleShare = async () => {
    if (!code) return
    // Web Share API si dispo (mobile), sinon fallback "copier le lien"
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'AntiGaspi',
          text: shareText,
          url: link,
        })
        trackEvent(Events.ReferralShared, { method: 'web_share' })
      } catch (err) {
        // L'utilisateur a annulé : on n'affiche rien.
        if (err?.name !== 'AbortError' && import.meta.env.DEV) {
          console.warn('[Referral] share failed:', err?.message)
        }
      }
    } else {
      handleCopyLink()
      trackEvent(Events.ReferralShared, { method: 'copy_fallback' })
    }
  }

  return (
    <>
      <Helmet>
        <title>Parrainage — AntiGaspi</title>
        <meta
          name="description"
          content="Invite tes proches à rejoindre AntiGaspi et reçois 1 mois Premium gratuit pour chaque ami qui passe à l'abonnement."
        />
      </Helmet>

      <div className="max-w-3xl mx-auto px-4 py-8 sm:py-12 space-y-8">
        <header className="text-center sm:text-left">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300 text-xs font-semibold mb-3">
            <Gift size={14} aria-hidden="true" />
            Programme de parrainage
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white mb-2">
            1 mois Premium offert pour chaque ami parrainé
          </h1>
          <p className="text-gray-600 dark:text-gray-300 max-w-xl">
            Partage ton code à tes proches. Quand ils passent Premium, on t&apos;ajoute
            automatiquement <strong>30 jours d&apos;abonnement</strong> à ton compte. Sans limite.
          </p>
        </header>

        {loading || !code ? (
          <div className="bg-light-card dark:bg-dark-card rounded-2xl p-8 shadow-sm border border-light-border dark:border-dark-border flex items-center justify-center gap-2 text-gray-500 dark:text-gray-400">
            <Loader2 className="animate-spin" size={18} aria-hidden="true" />
            Chargement de ton code…
          </div>
        ) : (
          <>
            <section className="bg-light-card dark:bg-dark-card rounded-2xl p-6 shadow-sm border border-light-border dark:border-dark-border space-y-5">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-2">
                  Ton code de parrainage
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="flex-1 px-4 py-3 rounded-xl bg-light-input dark:bg-dark-input border border-light-border dark:border-dark-border font-mono text-2xl text-center sm:text-left tracking-wider text-brand-600 dark:text-brand-300 select-all">
                    {code}
                  </div>
                  <Button
                    type="button"
                    variant={copiedCode ? 'primary' : 'secondary'}
                    icon={copiedCode ? Check : Copy}
                    onClick={handleCopyCode}
                  >
                    {copiedCode ? 'Copié' : 'Copier'}
                  </Button>
                </div>
              </div>

              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-2">
                  Lien d&apos;invitation
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <div
                    className="flex-1 px-4 py-3 rounded-xl bg-light-input dark:bg-dark-input border border-light-border dark:border-dark-border text-sm text-gray-700 dark:text-gray-200 break-all"
                    aria-label="Lien d'invitation"
                  >
                    {link}
                  </div>
                  <Button
                    type="button"
                    variant={copiedLink ? 'primary' : 'secondary'}
                    icon={copiedLink ? Check : Copy}
                    onClick={handleCopyLink}
                  >
                    {copiedLink ? 'Copié' : 'Copier'}
                  </Button>
                </div>
              </div>

              <Button
                type="button"
                icon={Share2}
                onClick={handleShare}
                className="w-full sm:w-auto"
              >
                Partager
              </Button>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-3">
                Tes statistiques
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <StatTile
                  icon={Users}
                  label="Filleuls inscrits"
                  value={stats.signups}
                  accent="bg-blue-100 text-blue-600 dark:bg-blue-500/20 dark:text-blue-300"
                />
                <StatTile
                  icon={Sparkles}
                  label="Passés Premium"
                  value={stats.conversions}
                  accent="bg-brand-100 text-brand-600 dark:bg-brand-500/20 dark:text-brand-300"
                />
                <StatTile
                  icon={Crown}
                  label="Mois Premium offerts"
                  value={stats.monthsEarned}
                  accent="bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300"
                />
              </div>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-3">
                Tes filleuls
              </h2>
              {referrals.length === 0 ? (
                <div className="bg-light-card dark:bg-dark-card rounded-2xl p-8 shadow-sm border border-light-border dark:border-dark-border text-center text-sm text-gray-500 dark:text-gray-400">
                  Personne n&apos;a encore utilisé ton code. Partage-le pour commencer à cumuler des
                  mois Premium.
                </div>
              ) : (
                <ul className="space-y-2">
                  {referrals.map((r) => {
                    const meta = STATUS_LABEL[r.status] || STATUS_LABEL.pending
                    const Icon = meta.icon
                    return (
                      <li
                        key={r.id}
                        className="bg-light-card dark:bg-dark-card rounded-xl p-4 shadow-sm border border-light-border dark:border-dark-border flex items-center justify-between gap-3"
                      >
                        <div>
                          <p className="text-sm font-medium text-gray-900 dark:text-white font-mono">
                            {r.referee_id.slice(0, 8)}…
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                            Inscrit le{' '}
                            {new Date(r.signed_up_at).toLocaleDateString('fr-FR', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </p>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${meta.tone}`}
                        >
                          <Icon size={12} aria-hidden="true" />
                          {meta.label}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>

            <section className="bg-brand-50 dark:bg-brand-500/10 border border-brand-200 dark:border-brand-500/30 rounded-2xl p-5 text-sm text-gray-700 dark:text-gray-200 space-y-2">
              <h3 className="font-semibold text-gray-900 dark:text-white">Comment ça marche ?</h3>
              <ol className="list-decimal list-inside space-y-1">
                <li>Partage ton code ou ton lien à tes proches.</li>
                <li>
                  Ils créent leur compte et collent ton code sur la page d&apos;inscription (ou
                  cliquent ton lien, ça pré-remplit tout seul).
                </li>
                <li>
                  Quand ton filleul passe Premium, on t&apos;offre automatiquement{' '}
                  <strong>30 jours d&apos;abonnement</strong>.
                </li>
                <li>
                  Si tu es déjà Premium, on étend ta date de fin de 30 jours. Sinon, on
                  t&apos;active Premium tout de suite, gratuitement.
                </li>
              </ol>
            </section>
          </>
        )}
      </div>
    </>
  )
}
