import { useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { Link } from 'react-router-dom'
import {
  Check,
  Crown,
  Infinity as InfinityIcon,
  Loader2,
  Sparkles,
  Users,
  X,
  XCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import Button from '../components/ui/Button.jsx'
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx'
import { useAuth } from '../contexts/AuthContext.jsx'
import { useSubscription } from '../hooks/useSubscription.js'
import { trackEvent, Events } from '../lib/analytics.js'

const NBSP = '\u00a0'

const FREE_FEATURES = [
  { label: 'Jusqu’à 30 produits dans le frigo', ok: true },
  { label: '5 recettes IA par mois', ok: true },
  { label: 'Frigo solo (mode famille indisponible)', ok: false },
  { label: 'Liste de courses partagée', ok: false },
]

const PREMIUM_FEATURES = [
  { label: 'Produits illimités', ok: true },
  { label: 'Recettes IA illimitées (Mistral)', ok: true },
  { label: 'Mode famille — invitations & frigo partagé', ok: true },
  { label: 'Notifications email DLC personnalisées', ok: true },
  { label: 'Statistiques avancées et historique complet', ok: true },
  { label: 'Soutien d’un dev indé qui code en France', ok: true },
]

function FeatureRow({ ok, label }) {
  return (
    <li className="flex items-start gap-3 py-1">
      {ok ? (
        <Check size={18} className="text-brand-500 mt-0.5 shrink-0" aria-hidden="true" />
      ) : (
        <X size={18} className="text-gray-400 mt-0.5 shrink-0" aria-hidden="true" />
      )}
      <span
        className={ok ? 'text-gray-700 dark:text-gray-200' : 'text-gray-500 dark:text-gray-500'}
      >
        {label}
      </span>
    </li>
  )
}

function UnauthenticatedLanding() {
  return (
    <>
      <Helmet>
        <title>Premium — AntiGaspi</title>
      </Helmet>
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <Crown className="text-brand-500 mx-auto mb-4" size={64} />
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-4">
          Connecte-toi pour t’abonner
        </h1>
        <Link to="/login?redirect=/premium">
          <Button>Se connecter</Button>
        </Link>
      </div>
    </>
  )
}

export default function Premium() {
  const { isAuthenticated, loading: authLoading } = useAuth()
  const {
    subscription,
    isPremium,
    isPending,
    loading: subLoading,
    subscribe,
    cancel,
  } = useSubscription()

  const [busy, setBusy] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)

  if (!authLoading && !isAuthenticated) {
    return <UnauthenticatedLanding />
  }

  const handleSubscribe = async () => {
    setBusy(true)
    try {
      const { checkout_url } = await subscribe()
      trackEvent(Events.PremiumStarted)
      window.location.href = checkout_url
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Impossible de démarrer le paiement'
      toast.error(message)
      setBusy(false)
    }
  }

  const handleCancel = async () => {
    setBusy(true)
    try {
      await cancel()
      trackEvent(Events.PremiumCanceled)
      toast.success('Abonnement annulé. Tu gardes Premium jusqu’à la fin de la période payée.')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Impossible d’annuler l’abonnement'
      toast.error(message)
    } finally {
      setBusy(false)
      setConfirmCancel(false)
    }
  }

  const validUntil = subscription?.valid_until
    ? new Date(subscription.valid_until).toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : null

  return (
    <>
      <Helmet>
        <title>Premium — AntiGaspi</title>
        <meta
          name="description"
          content="Passe AntiGaspi en Premium pour 4,99 € / mois : produits illimités, recettes IA illimitées, scan ticket illimité, mode famille."
        />
      </Helmet>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <header className="text-center mb-10">
          <div className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-brand-500/10 text-brand-500 text-sm font-semibold mb-4">
            <Crown size={16} aria-hidden="true" />
            Premium
          </div>
          <h1 className="text-3xl sm:text-5xl font-bold text-gray-900 dark:text-white mb-3">
            Va plus loin avec ton anti-gaspi
          </h1>
          <p className="text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
            Recettes illimitées, mode famille, statistiques avancées — pour le prix d’un café tous
            les mois.
          </p>
        </header>

        {/* Statut actuel */}
        {!subLoading && (
          <div className="max-w-2xl mx-auto mb-10">
            {isPremium ? (
              <div className="rounded-2xl bg-gradient-to-br from-brand-500 to-brand-600 text-white p-6 shadow-xl">
                <div className="flex items-start gap-4">
                  <Sparkles size={32} aria-hidden="true" />
                  <div className="flex-1">
                    <h2 className="text-xl font-bold mb-1">Tu es Premium&nbsp;!</h2>
                    <p className="opacity-90 text-sm">
                      {subscription?.canceled_at
                        ? `Abonnement annulé. Tu gardes l’accès jusqu’au ${validUntil ?? 'la fin de la période payée'}.`
                        : `Prochaine facturation le ${validUntil ?? '—'}.`}
                    </p>
                  </div>
                </div>
              </div>
            ) : isPending ? (
              <div className="rounded-2xl bg-amber-500/10 text-amber-700 dark:text-amber-300 p-6 flex items-center gap-3">
                <Loader2 size={24} className="animate-spin" aria-hidden="true" />
                <p className="text-sm">
                  Paiement en attente de validation par Mollie. Cette page se mettra à jour
                  automatiquement.
                </p>
              </div>
            ) : null}
          </div>
        )}

        {/* Plans */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-4xl mx-auto">
          {/* Plan Free */}
          <div className="rounded-2xl bg-light-card dark:bg-dark-card shadow-xl p-6 sm:p-8">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Free</h2>
            <p className="text-gray-600 dark:text-gray-400 text-sm mb-4">
              Pour découvrir l’anti-gaspi tranquillement.
            </p>
            <p className="text-4xl font-bold text-gray-900 dark:text-white mb-6">
              0&nbsp;€
              <span className="text-base font-normal text-gray-500 dark:text-gray-400">
                {NBSP}/ mois
              </span>
            </p>
            <ul className="space-y-1 mb-2">
              {FREE_FEATURES.map((f) => (
                <FeatureRow key={f.label} {...f} />
              ))}
            </ul>
          </div>

          {/* Plan Premium */}
          <div className="relative rounded-2xl bg-gradient-to-br from-brand-50 to-light-card dark:from-brand-900/20 dark:to-dark-card shadow-xl p-6 sm:p-8 border-2 border-brand-500">
            <div className="absolute -top-3 right-6 bg-brand-500 text-white text-xs font-bold px-3 py-1 rounded-full inline-flex items-center gap-1">
              <Crown size={12} aria-hidden="true" />
              Recommandé
            </div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2 inline-flex items-center gap-2">
              Premium
              <InfinityIcon size={20} className="text-brand-500" aria-hidden="true" />
            </h2>
            <p className="text-gray-600 dark:text-gray-400 text-sm mb-4">
              Pour les foyers qui veulent vraiment réduire leur gaspi.
            </p>
            <p className="text-4xl font-bold text-gray-900 dark:text-white mb-1">
              4,99&nbsp;€
              <span className="text-base font-normal text-gray-500 dark:text-gray-400">
                {NBSP}/ mois
              </span>
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-6">
              Sans engagement, annulable à tout moment.
            </p>
            <ul className="space-y-1 mb-6">
              {PREMIUM_FEATURES.map((f) => (
                <FeatureRow key={f.label} {...f} />
              ))}
            </ul>

            {isPremium ? (
              <Button
                variant="secondary"
                icon={XCircle}
                onClick={() => setConfirmCancel(true)}
                disabled={!!subscription?.canceled_at || busy}
                className="w-full"
              >
                {subscription?.canceled_at ? 'Annulation programmée' : 'Annuler mon abonnement'}
              </Button>
            ) : (
              <Button
                icon={Crown}
                onClick={handleSubscribe}
                loading={busy || isPending}
                className="w-full"
              >
                {isPending ? 'Paiement en cours…' : `Passer Premium — 4,99${NBSP}€ / mois`}
              </Button>
            )}
            <p className="text-center text-xs text-gray-500 dark:text-gray-400 mt-3 inline-flex items-center gap-1 justify-center w-full">
              <Users size={12} aria-hidden="true" />
              Paiement sécurisé via Mollie (Carte, iDEAL, Bancontact, PayPal…)
            </p>
          </div>
        </div>

        {/* FAQ rapide */}
        <section className="max-w-3xl mx-auto mt-16 space-y-4">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white text-center mb-6">
            Questions fréquentes
          </h2>
          {[
            {
              q: 'Puis-je annuler à tout moment ?',
              a: 'Oui. L’annulation est immédiate côté Mollie, mais tu conserves les fonctionnalités Premium jusqu’à la fin du mois déjà payé.',
            },
            {
              q: 'Puis-je récupérer un remboursement ?',
              a: 'Conformément à l’article L221-28 du Code de la consommation pour les services numériques, le droit de rétractation ne s’applique pas une fois le service activé. Tu peux annuler la prochaine facturation à tout moment.',
            },
            {
              q: 'Comment fonctionne le mode famille ?',
              a: 'Tu invites les autres membres de ton foyer par email depuis la page « Mon foyer ». Ils rejoignent ton frigo partagé, voient les produits, peuvent ajouter à la liste de courses et générer des recettes en commun.',
            },
            {
              q: 'Mes données sont-elles en sécurité ?',
              a: 'Oui. Toutes les données sont stockées en Europe (Supabase Frankfurt) avec des Row Level Security strictes. Tu peux exporter ou supprimer ton compte à tout moment depuis les paramètres.',
            },
          ].map((item) => (
            <details
              key={item.q}
              className="rounded-xl bg-light-card dark:bg-dark-card shadow-md p-5 group"
            >
              <summary className="font-semibold text-gray-900 dark:text-white cursor-pointer list-none flex items-center justify-between gap-3">
                <span>{item.q}</span>
                <span className="text-brand-500 transition-transform group-open:rotate-45 text-xl leading-none">
                  +
                </span>
              </summary>
              <p className="mt-3 text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
                {item.a}
              </p>
            </details>
          ))}
        </section>

        <p className="text-center text-xs text-gray-500 dark:text-gray-400 mt-12">
          Voir les{' '}
          <Link to="/cgv" className="text-brand-500 hover:underline">
            CGV
          </Link>{' '}
          et la{' '}
          <Link to="/politique-confidentialite" className="text-brand-500 hover:underline">
            politique de confidentialité
          </Link>
          .
        </p>
      </div>

      <ConfirmDialog
        isOpen={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        onConfirm={handleCancel}
        title="Annuler ton abonnement Premium ?"
        message={`Tu garderas l’accès Premium jusqu’au ${validUntil ?? 'la fin de la période payée'}, puis tu repasseras automatiquement en Free. Tu peux te réabonner à tout moment.`}
        confirmText="Oui, annuler"
        cancelText="Garder Premium"
        variant="danger"
        loading={busy}
      />
    </>
  )
}
