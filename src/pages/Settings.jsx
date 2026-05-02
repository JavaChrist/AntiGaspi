import { useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { Link } from 'react-router-dom'
import {
  Bell,
  BellRing,
  Download,
  KeyRound,
  Mail,
  Save,
  Trash2,
  User as UserIcon,
  HelpCircle,
  Sparkles,
  Gift,
  Image as ImageIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import Button from '../components/ui/Button.jsx'
import PasswordInput from '../components/ui/PasswordInput.jsx'
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx'
import { useAuth } from '../contexts/AuthContext.jsx'
import { useUserSettings } from '../hooks/useUserSettings.js'
import { usePushNotifications } from '../hooks/usePushNotifications.js'
import { useFridge } from '../hooks/useFridge.js'
import { supabase } from '../lib/supabase.js'
import { searchProductByName } from '../lib/openfoodfacts.js'
import { restartOnboarding } from '../components/onboarding/OnboardingTour.jsx'
import { trackEvent, Events } from '../lib/analytics.js'

const NOTIFY_DAYS_OPTIONS = [1, 2, 3, 5, 7, 14]

function SectionCard({ icon: Icon, title, description, children, danger = false }) {
  return (
    <section
      className={`rounded-2xl bg-light-card dark:bg-dark-card shadow-xl p-6 space-y-4 ${
        danger ? 'border-2 border-red-500/30' : ''
      }`}
    >
      <header className="space-y-1">
        <h2
          className={`text-xl font-bold flex items-center gap-2 ${
            danger ? 'text-red-500' : 'text-gray-900 dark:text-white'
          }`}
        >
          <Icon
            size={20}
            className={danger ? 'text-red-500' : 'text-brand-500'}
            aria-hidden="true"
          />
          {title}
        </h2>
        {description && <p className="text-sm text-gray-600 dark:text-gray-400">{description}</p>}
      </header>
      {children}
    </section>
  )
}

function ToggleRow({ label, description, checked, onChange, disabled = false, id }) {
  const fieldId = id || `toggle-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <label
          htmlFor={fieldId}
          className="block font-medium text-gray-900 dark:text-white cursor-pointer"
        >
          {label}
        </label>
        {description && <p className="text-sm text-gray-600 dark:text-gray-400">{description}</p>}
      </div>
      <button
        id={fieldId}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${
          checked ? 'bg-brand-500' : 'bg-gray-300 dark:bg-gray-600'
        }`}
      >
        <span
          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0.5'
          }`}
        />
      </button>
    </div>
  )
}

export default function Settings() {
  const { user, signOut } = useAuth()
  const { settings, loading: settingsLoading, updateSettings } = useUserSettings()
  const {
    supported: pushSupported,
    permission: pushPermission,
    subscribed: pushSubscribed,
    loading: pushLoading,
    enable: enablePush,
    disable: disablePush,
  } = usePushNotifications()
  const { products, updateProduct } = useFridge()

  const [confirmDelete, setConfirmDelete] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [enriching, setEnriching] = useState(false)
  const [enrichProgress, setEnrichProgress] = useState({ done: 0, total: 0 })

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [pwdLoading, setPwdLoading] = useState(false)
  const [pwdError, setPwdError] = useState(null)

  // -------------- Préférences notifications --------------
  const handleToggleNotify = async (next) => {
    try {
      await updateSettings({ notify_expirations: next })
      toast.success(next ? 'Notifications activées' : 'Notifications désactivées')
    } catch {
      toast.error('Impossible de mettre à jour les préférences')
    }
  }

  const handleChangeDaysBefore = async (e) => {
    const value = Number(e.target.value)
    if (Number.isNaN(value)) return
    try {
      await updateSettings({ notify_days_before: value })
      toast.success('Préférence enregistrée')
    } catch {
      toast.error('Erreur lors de l\u2019enregistrement')
    }
  }

  // -------------- Notifications push --------------
  const handleTogglePush = async (next) => {
    try {
      if (next) {
        await enablePush()
        await updateSettings({ push_enabled: true })
        toast.success('Notifications push activées', {
          description: 'Tu recevras une alerte sur ce device pour tes produits urgents.',
        })
      } else {
        await disablePush()
        await updateSettings({ push_enabled: false })
        toast.success('Notifications push désactivées')
      }
    } catch (err) {
      toast.error(err?.message || 'Activation impossible')
    }
  }

  // -------------- Mot de passe --------------
  const handleChangePassword = async (e) => {
    e.preventDefault()
    setPwdError(null)

    if (newPassword.length < 8) {
      setPwdError('Le mot de passe doit faire au moins 8 caractères.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPwdError('Les deux mots de passe ne correspondent pas.')
      return
    }

    setPwdLoading(true)
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword })
      if (error) throw error
      toast.success('Mot de passe mis à jour')
      setNewPassword('')
      setConfirmPassword('')
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Impossible de mettre à jour le mot de passe.'
      setPwdError(message)
      toast.error(message)
    } finally {
      setPwdLoading(false)
    }
  }

  // -------------- Helper invoke avec extraction du vrai message d'erreur --------------
  const invokeFunction = async (slug) => {
    const {
      data: { session },
    } = await supabase.auth.getSession()
    if (!session?.access_token) {
      throw new Error('Session expirée. Reconnectez-vous.')
    }

    const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/${slug}`
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
        apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
      },
    })

    if (!response.ok) {
      let message = `Erreur ${response.status}`
      try {
        const body = await response.json()
        if (body?.error) message = body.error
        else if (body?.message) message = body.message
      } catch {
        try {
          const text = await response.text()
          if (text) message = text
        } catch {
          /* ignore */
        }
      }
      throw new Error(message)
    }

    return response
  }

  // -------------- Enrichissement photos OFF --------------
  // Concurrence limitée à 4 pour rester poli avec OpenFoodFacts.
  // Si forceRefresh = true, ré-enrichit TOUS les produits (utile pour
  // remplacer les mauvais matches après amélioration de l'algo de
  // pertinence) ; sinon traite uniquement les produits sans image_url.
  const enrichPhotos = async ({ forceRefresh = false } = {}) => {
    const targets = (products || []).filter((p) => {
      if (!p.name) return false
      return forceRefresh ? true : !p.image_url
    })
    if (targets.length === 0) {
      toast.info(
        forceRefresh ? 'Aucun produit dans le frigo.' : 'Tous tes produits ont déjà une photo.'
      )
      return
    }

    setEnriching(true)
    setEnrichProgress({ done: 0, total: targets.length })

    let updated = 0
    let cleared = 0
    let notFound = 0
    let cursor = 0
    const concurrency = 4

    const worker = async () => {
      while (cursor < targets.length) {
        const idx = cursor++
        const product = targets[idx]
        try {
          const result = await searchProductByName(product.name, {
            category: product.category,
          })
          if (result.found && result.image) {
            // Skip si l'image est déjà la même (pas de round-trip DB inutile)
            if (result.image !== product.image_url) {
              await updateProduct(product.id, { image_url: result.image })
              updated += 1
            }
          } else if (forceRefresh && product.image_url) {
            // En mode rafraîchissement : si plus rien de pertinent,
            // on retire la mauvaise photo plutôt que de la garder.
            await updateProduct(product.id, { image_url: null })
            cleared += 1
          } else {
            notFound += 1
          }
        } catch {
          notFound += 1
        } finally {
          setEnrichProgress((prev) => ({ ...prev, done: prev.done + 1 }))
        }
      }
    }

    await Promise.all(Array.from({ length: concurrency }, () => worker()))

    setEnriching(false)
    setEnrichProgress({ done: 0, total: 0 })

    const parts = []
    if (updated > 0)
      parts.push(`${updated} photo${updated > 1 ? 's' : ''} mise${updated > 1 ? 's' : ''} à jour`)
    if (cleared > 0)
      parts.push(`${cleared} photo${cleared > 1 ? 's' : ''} retirée${cleared > 1 ? 's' : ''}`)
    if (notFound > 0) parts.push(`${notFound} introuvable${notFound > 1 ? 's' : ''}`)

    if (updated > 0 || cleared > 0) {
      toast.success(parts.join(' · '))
    } else {
      toast.warning('Aucune correspondance fiable trouvée sur OpenFoodFacts.')
    }
  }

  const handleEnrichPhotos = () => enrichPhotos({ forceRefresh: false })
  const handleRefreshAllPhotos = () => enrichPhotos({ forceRefresh: true })

  // -------------- Export RGPD --------------
  const handleExport = async () => {
    setExporting(true)
    try {
      const response = await invokeFunction('export-user-data')
      const blob = await response.blob()

      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `antigaspi-export-${user?.id || 'me'}-${Date.now()}.json`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      trackEvent(Events.DataExported)
      toast.success('Vos données ont été exportées')
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Erreur lors de l\u2019export'
      toast.error(message)
    } finally {
      setExporting(false)
    }
  }

  // -------------- Suppression compte --------------
  const handleDelete = async () => {
    setDeleting(true)
    try {
      await invokeFunction('delete-user-account')
      trackEvent(Events.AccountDeleted)
      toast.success('Votre compte a été supprimé')
      await signOut()
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Erreur lors de la suppression'
      toast.error(message)
    } finally {
      setDeleting(false)
      setConfirmDelete(false)
    }
  }

  return (
    <>
      <Helmet>
        <title>Paramètres — AntiGaspi</title>
        <meta
          name="description"
          content="Gère ton compte, tes préférences et tes données AntiGaspi."
        />
      </Helmet>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6">
        <header>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white">
            Paramètres
          </h1>
          <p className="mt-1 text-gray-600 dark:text-gray-400">
            Compte, préférences et droits RGPD.
          </p>
        </header>

        {/* Compte */}
        <SectionCard icon={UserIcon} title="Mon compte" description="Informations de connexion.">
          <div className="space-y-1">
            <p className="text-sm text-gray-500 dark:text-gray-400 inline-flex items-center gap-1.5">
              <Mail size={14} aria-hidden="true" />
              Email
            </p>
            <p className="font-medium text-gray-900 dark:text-white break-all">{user?.email}</p>
          </div>
        </SectionCard>

        {/* Sécurité */}
        <SectionCard
          icon={KeyRound}
          title="Sécurité"
          description="Change ton mot de passe régulièrement."
        >
          <form onSubmit={handleChangePassword} className="space-y-4">
            {/* Champ username caché : exigé par Chrome a11y et les
                gestionnaires de mots de passe pour associer le nouveau
                password au bon compte. Voir https://goo.gl/9p2vKq */}
            <input
              type="text"
              name="username"
              autoComplete="username"
              value={user?.email || ''}
              readOnly
              hidden
              aria-hidden="true"
              tabIndex={-1}
            />
            <PasswordInput
              label="Nouveau mot de passe"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              minLength={8}
              required
            />
            <PasswordInput
              label="Confirmer le nouveau mot de passe"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              minLength={8}
              error={pwdError || undefined}
              required
            />
            <Button type="submit" loading={pwdLoading} icon={Save}>
              Mettre à jour
            </Button>
          </form>
        </SectionCard>

        {/* Préférences notifications */}
        <SectionCard
          icon={Bell}
          title="Notifications"
          description="Reçois un email quand des produits arrivent à péremption."
        >
          {settingsLoading ? (
            <div className="h-20 animate-pulse bg-light-input dark:bg-dark-input rounded-xl" />
          ) : (
            <div className="space-y-5">
              <ToggleRow
                label="Alertes péremption par email"
                description="Un email récapitulatif quotidien si des produits périment bientôt."
                checked={settings?.notify_expirations ?? true}
                onChange={handleToggleNotify}
              />

              <div
                className={`flex items-center justify-between gap-4 ${
                  settings?.notify_expirations ? '' : 'opacity-50'
                }`}
              >
                <label htmlFor="notify-days" className="font-medium text-gray-900 dark:text-white">
                  Délai avant péremption
                  <p className="font-normal text-sm text-gray-600 dark:text-gray-400">
                    Combien de jours avant la DLC veux-tu être prévenu ?
                  </p>
                </label>
                <select
                  id="notify-days"
                  value={settings?.notify_days_before ?? 3}
                  onChange={handleChangeDaysBefore}
                  disabled={!settings?.notify_expirations}
                  className="bg-light-input dark:bg-dark-input rounded-xl px-3 py-2 text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-500 outline-none disabled:cursor-not-allowed"
                >
                  {NOTIFY_DAYS_OPTIONS.map((d) => (
                    <option key={d} value={d}>
                      {d} jour{d > 1 ? 's' : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </SectionCard>

        {/* Notifications push */}
        <SectionCard
          icon={BellRing}
          title="Notifications push"
          description="Reçois une alerte directement sur ton téléphone (PWA installée) ou ton navigateur quand un produit périme."
        >
          {!pushSupported ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Ton navigateur ne supporte pas encore les notifications push (Safari iOS demande une
              PWA installée + iOS 16.4+).
            </p>
          ) : pushPermission === 'denied' ? (
            <div className="space-y-2">
              <p className="text-sm text-amber-600 dark:text-amber-400">
                Tu as refusé les notifications. Pour les réactiver, ouvre les paramètres de ton
                navigateur pour ce site et autorise-les manuellement.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <ToggleRow
                label="Alertes push sur ce device"
                description="Activé device par device : ton téléphone et ton ordi sont indépendants."
                checked={pushSubscribed && (settings?.push_enabled ?? false)}
                onChange={handleTogglePush}
                disabled={pushLoading}
              />
              {pushSubscribed && !settings?.push_enabled && (
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Push enregistré sur ce device mais désactivé globalement dans ton compte.
                </p>
              )}
            </div>
          )}
        </SectionCard>

        {/* Parrainage */}
        <SectionCard
          icon={Gift}
          title="Programme de parrainage"
          description="Invite tes proches et gagne 1 mois Premium gratuit pour chaque ami qui passe Premium."
        >
          <Link to="/parrainage">
            <Button variant="secondary" icon={Gift}>
              Voir mon code de parrainage
            </Button>
          </Link>
        </SectionCard>

        {/* Outils du frigo */}
        {(() => {
          const totalProducts = (products || []).filter((p) => p.name).length
          const missingCount = (products || []).filter((p) => !p.image_url && p.name).length
          return (
            <SectionCard
              icon={ImageIcon}
              title="Photos des produits"
              description={
                missingCount === 0
                  ? 'Tous tes produits ont une photo. Tu peux les rafraîchir si certaines te semblent incorrectes.'
                  : `${missingCount} produit${missingCount > 1 ? 's' : ''} sans photo. Récupère-les depuis OpenFoodFacts en un clic.`
              }
            >
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  icon={ImageIcon}
                  loading={enriching}
                  disabled={missingCount === 0 || enriching}
                  onClick={handleEnrichPhotos}
                >
                  {enriching
                    ? `Recherche en cours… (${enrichProgress.done}/${enrichProgress.total})`
                    : 'Récupérer les photos manquantes'}
                </Button>
                <Button
                  variant="ghost"
                  icon={ImageIcon}
                  disabled={totalProducts === 0 || enriching}
                  onClick={handleRefreshAllPhotos}
                >
                  Rafraîchir toutes les photos
                </Button>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Le bouton « Rafraîchir » remplace les photos par celles correspondant exactement au
                nom du produit, et retire celles trop incertaines.
              </p>
            </SectionCard>
          )
        })()}

        {/* Aide */}
        <SectionCard
          icon={HelpCircle}
          title="Aide & visite guidée"
          description="Revoir le tour de présentation des fonctionnalités d'AntiGaspi."
        >
          <Button variant="secondary" icon={Sparkles} onClick={() => restartOnboarding()}>
            Relancer la visite guidée
          </Button>
        </SectionCard>

        {/* Export RGPD */}
        <SectionCard
          icon={Download}
          title="Exporter mes données"
          description="Téléchargez l'ensemble de vos données au format JSON. Conformément au RGPD, vous pouvez les exporter à tout moment."
        >
          <Button onClick={handleExport} loading={exporting} icon={Download}>
            Télécharger mes données
          </Button>
        </SectionCard>

        {/* Suppression compte */}
        <SectionCard
          icon={Trash2}
          title="Zone dangereuse"
          description="La suppression de votre compte est irréversible. Toutes vos données seront effacées définitivement."
          danger
        >
          <Button variant="danger" onClick={() => setConfirmDelete(true)} icon={Trash2}>
            Supprimer mon compte
          </Button>
        </SectionCard>
      </div>

      <ConfirmDialog
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={handleDelete}
        title="Supprimer définitivement votre compte ?"
        message="Cette action est irréversible. Toutes vos données seront effacées et ne pourront pas être récupérées."
        confirmText="Oui, supprimer"
        cancelText="Annuler"
        variant="danger"
        loading={deleting}
      />
    </>
  )
}
