import { useEffect, useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import {
  Refrigerator,
  Plus,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Leaf,
  RotateCcw,
  Sparkles,
  ChefHat,
  Crown,
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext.jsx'
import { useFridge } from '../hooks/useFridge.js'
import Button from '../components/ui/Button.jsx'
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx'
import ProductCard from '../components/fridge/ProductCard.jsx'
import EditProductModal from '../components/fridge/EditProductModal.jsx'
import PartialActionModal from '../components/fridge/PartialActionModal.jsx'
import { cn } from '../lib/utils.js'

const STATS_ACCENTS = {
  urgent: {
    bg: 'bg-dlc-urgent/10 dark:bg-dlc-urgent/20',
    iconBg: 'bg-dlc-urgent/20 dark:bg-dlc-urgent/30',
    fg: 'text-dlc-urgent',
  },
  warning: {
    bg: 'bg-dlc-warning/10 dark:bg-dlc-warning/20',
    iconBg: 'bg-dlc-warning/20 dark:bg-dlc-warning/30',
    fg: 'text-dlc-warning',
  },
  ok: {
    bg: 'bg-dlc-ok/10 dark:bg-dlc-ok/20',
    iconBg: 'bg-dlc-ok/20 dark:bg-dlc-ok/30',
    fg: 'text-dlc-ok',
  },
}

function StatCard({ icon: Icon, label, sublabel, value, accent }) {
  return (
    <div
      className={cn(
        'rounded-2xl p-5 flex items-center gap-4 shadow-xl transition-colors',
        accent.bg,
      )}
    >
      <div
        className={cn(
          'w-12 h-12 rounded-xl flex items-center justify-center shrink-0',
          accent.iconBg,
        )}
      >
        <Icon size={24} className={accent.fg} aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-medium text-gray-700 dark:text-gray-200">
          {label}
        </p>
        <p className={cn('text-3xl font-bold leading-tight', accent.fg)}>
          {value}
        </p>
        {sublabel && (
          <p className="text-xs text-gray-600 dark:text-gray-400 truncate">
            {sublabel}
          </p>
        )}
      </div>
    </div>
  )
}

function ProductCardSkeleton() {
  return (
    <div
      className="rounded-2xl bg-light-card dark:bg-dark-card shadow-xl p-4 animate-pulse"
      aria-hidden="true"
    >
      <div className="flex items-center gap-4">
        <div className="w-16 h-16 rounded-xl bg-light-input dark:bg-dark-input shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="h-4 rounded bg-light-input dark:bg-dark-input w-3/4" />
          <div className="h-3 rounded bg-light-input dark:bg-dark-input w-1/2" />
          <div className="h-3 rounded bg-light-input dark:bg-dark-input w-1/3" />
        </div>
        <div className="flex flex-col items-end gap-2 shrink-0">
          <div className="h-6 rounded-full bg-light-input dark:bg-dark-input w-24" />
          <div className="h-6 rounded bg-light-input dark:bg-dark-input w-16" />
        </div>
      </div>
    </div>
  )
}

function ProductsGridSkeleton({ count = 6 }) {
  return (
    <div
      role="status"
      aria-label="Chargement des produits"
      className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <ProductCardSkeleton key={idx} />
      ))}
      <span className="sr-only">Chargement…</span>
    </div>
  )
}

function EmptyFridgeState() {
  return (
    <div
      className={cn(
        'text-center py-16 px-4 rounded-2xl shadow-xl',
        'bg-light-card dark:bg-dark-card',
      )}
    >
      <div
        className={cn(
          'mx-auto mb-4 w-24 h-24 rounded-2xl flex items-center justify-center',
          'bg-brand-100 dark:bg-brand-900/30',
        )}
      >
        <Refrigerator size={64} className="text-brand-500" aria-hidden="true" />
      </div>
      <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-2">
        Ton frigo est vide&nbsp;!
      </h2>
      <p className="text-gray-600 dark:text-gray-400 mb-6 max-w-md mx-auto">
        Commence par ajouter un produit pour suivre ses dates de péremption et
        recevoir des suggestions de recettes.
      </p>
      <Link to="/add" className="inline-block">
        <Button icon={Plus}>Ajouter un produit</Button>
      </Link>
    </div>
  )
}

function FridgeErrorState({ onRetry }) {
  return (
    <div
      className={cn(
        'text-center py-16 px-4 rounded-2xl shadow-xl',
        'bg-light-card dark:bg-dark-card',
      )}
    >
      <div
        className={cn(
          'mx-auto mb-4 w-16 h-16 rounded-2xl flex items-center justify-center',
          'bg-dlc-urgent/10 dark:bg-dlc-urgent/20',
        )}
      >
        <AlertTriangle size={36} className="text-dlc-urgent" aria-hidden="true" />
      </div>
      <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
        Impossible de charger ton frigo
      </h2>
      <p className="text-gray-600 dark:text-gray-400 mb-6 max-w-md mx-auto">
        Vérifie ta connexion ou réessaie dans un instant.
      </p>
      <Button onClick={onRetry} icon={RotateCcw}>
        Réessayer
      </Button>
    </div>
  )
}

/**
 * Bandeau quota Free : visible uniquement si le owner du household
 * n'est pas Premium. Devient warning à 80%, danger à 100%.
 */
function FreeQuotaBanner({ count, limit }) {
  const ratio = limit > 0 ? count / limit : 0
  const isFull = count >= limit
  const isWarning = ratio >= 0.8

  const tone = isFull
    ? 'bg-dlc-urgent/10 dark:bg-dlc-urgent/20 text-dlc-urgent'
    : isWarning
      ? 'bg-dlc-warning/10 dark:bg-dlc-warning/20 text-dlc-warning'
      : 'bg-light-card dark:bg-dark-card text-gray-600 dark:text-gray-300'

  return (
    <div
      className={cn(
        'mb-6 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-md',
        tone,
      )}
    >
      <div className="flex items-center gap-3 min-w-0">
        <Crown size={22} aria-hidden="true" className="shrink-0" />
        <p className="text-sm font-medium leading-snug">
          {isFull ? (
            <>
              Tu as atteint la limite de <strong>{limit}</strong> produits du
              plan gratuit. Passe Premium pour des produits illimités.
            </>
          ) : isWarning ? (
            <>
              Tu utilises <strong>{count}</strong> sur <strong>{limit}</strong>{' '}
              produits gratuits. Pense à passer Premium si tu veux pouvoir en
              ajouter plus.
            </>
          ) : (
            <>
              Plan gratuit&nbsp;: <strong>{count}</strong> /{' '}
              <strong>{limit}</strong> produits utilisés.
            </>
          )}
        </p>
      </div>
      <Link to="/premium" className="shrink-0">
        <Button
          size="sm"
          variant={isFull || isWarning ? 'primary' : 'secondary'}
          icon={Crown}
        >
          Passer Premium
        </Button>
      </Link>
    </div>
  )
}

function UnauthenticatedLanding() {
  return (
    <>
      <Helmet>
        <title>AntiGaspi — Anti-gaspi alimentaire</title>
      </Helmet>
      <div className="min-h-[calc(100vh-12rem)] flex items-center justify-center px-4 py-12">
        <div className="max-w-2xl text-center">
          <Sparkles className="text-brand-500 mx-auto mb-6" size={64} />
          <h1 className="text-5xl font-bold text-gray-900 dark:text-white mb-4">
            Bienvenue sur <span className="text-brand-500">AntiGaspi</span>
          </h1>
          <p className="text-xl text-gray-600 dark:text-gray-400 mb-8">
            Suis ton frigo, évite le gaspillage et génère des recettes IA selon
            ce qui périme.
          </p>
          <div className="flex gap-4 justify-center">
            <Link to="/login">
              <Button>Se connecter</Button>
            </Link>
            <Link to="/signup">
              <Button variant="secondary">Créer un compte</Button>
            </Link>
          </div>
        </div>
      </div>
    </>
  )
}

export default function Dashboard() {
  const { user, isAuthenticated, loading: authLoading } = useAuth()
  const {
    products,
    byStatus,
    productsCount,
    productsLimit,
    isAtLimit,
    isOwnerPremium,
    loading: fridgeLoading,
    error,
    refresh,
    updateProduct,
    consumeOne,
    disposeOne,
    consumePartial,
    disposePartial,
    markConsumed,
    markDisposed,
  } = useFridge()

  const [editTarget, setEditTarget] = useState(null)
  const [disposeTarget, setDisposeTarget] = useState(null)
  const [partialTarget, setPartialTarget] = useState(null)
  const [saving, setSaving] = useState(false)
  const [disposing, setDisposing] = useState(false)
  const [partialLoading, setPartialLoading] = useState(false)

  // Toast d'erreur déclenché à chaque nouvelle erreur, avec action "Réessayer".
  // Ne se redéclenche pas tant que la même référence d'erreur reste.
  useEffect(() => {
    if (!error) return
    toast.error('Erreur lors du chargement du frigo', {
      description: error.message || 'Une erreur inattendue est survenue.',
      action: {
        label: 'Réessayer',
        onClick: () => refresh(),
      },
    })
  }, [error, refresh])

  const handleSaveEdit = async (id, payload) => {
    setSaving(true)
    try {
      await updateProduct(id, payload)
      toast.success('Produit mis à jour')
      setEditTarget(null)
    } catch (err) {
      toast.error('Impossible de mettre à jour', {
        description: err?.message || 'Erreur inconnue',
      })
    } finally {
      setSaving(false)
    }
  }

  // Action rapide "Consommé" : 1 unité si quantity > 1, sinon solde le produit.
  const handleConsume = async (product) => {
    const qtyRemaining = Number(product.quantity) || 0
    const isPartial = qtyRemaining > 1
    try {
      const updated = isPartial
        ? await consumeOne(product.id)
        : await markConsumed(product.id)
      const allGone = !updated || updated.status !== 'active'
      toast.success(
        isPartial && !allGone
          ? `1 ${product.unit && product.unit !== 'piece' ? product.unit : 'unité'} de ${product.name} consommé`
          : `${product.name} consommé`,
        {
          description: allGone
            ? 'Belle action anti-gaspi !'
            : `Reste : ${updated.quantity} ${product.unit && product.unit !== 'piece' ? product.unit : updated.quantity > 1 ? 'unités' : 'unité'}`,
        },
      )
    } catch (err) {
      toast.error('Impossible de marquer comme consommé', {
        description: err?.message || 'Erreur inconnue',
      })
    }
  }

  // Click sur "Jeté" → si quantity > 1, on demande confirmation + jette 1 unité.
  // Si quantity == 1, on ouvre le ConfirmDialog standard pour solder le produit.
  const handleDisposeClick = (product) => {
    setDisposeTarget(product)
  }

  const handleConfirmDispose = async () => {
    if (!disposeTarget) return
    const qtyRemaining = Number(disposeTarget.quantity) || 0
    const isPartial = qtyRemaining > 1
    setDisposing(true)
    try {
      const updated = isPartial
        ? await disposeOne(disposeTarget.id)
        : await markDisposed(disposeTarget.id)
      const allGone = !updated || updated.status !== 'active'
      toast.info(
        isPartial && !allGone
          ? `1 ${disposeTarget.unit && disposeTarget.unit !== 'piece' ? disposeTarget.unit : 'unité'} jetée`
          : `${disposeTarget.name} jeté`,
        {
          description: allGone
            ? 'On essaiera de mieux le sauver la prochaine fois.'
            : `Reste : ${updated.quantity}`,
        },
      )
      setDisposeTarget(null)
    } catch (err) {
      toast.error('Impossible de marquer comme jeté', {
        description: err?.message || 'Erreur inconnue',
      })
    } finally {
      setDisposing(false)
    }
  }

  // Modale "Combien ?" — quantité custom + choix consommé/jeté
  const handlePartialSubmit = async (productId, qty, mode) => {
    setPartialLoading(true)
    try {
      const updated =
        mode === 'consumed'
          ? await consumePartial(productId, qty)
          : await disposePartial(productId, qty)
      const allGone = !updated || updated.status !== 'active'
      const product = partialTarget
      const unitLabel =
        product?.unit && product.unit !== 'piece'
          ? product.unit
          : qty > 1
            ? 'unités'
            : 'unité'
      const verbe = mode === 'consumed' ? 'consommé(s)' : 'jeté(s)'
      const toaster = mode === 'consumed' ? toast.success : toast.info
      toaster(`${qty} ${unitLabel} ${verbe}`, {
        description: allGone
          ? `${product?.name ?? 'Produit'} retiré du frigo.`
          : `Reste : ${updated.quantity}`,
      })
      setPartialTarget(null)
    } catch (err) {
      toast.error('Action impossible', {
        description: err?.message || 'Erreur inconnue',
      })
    } finally {
      setPartialLoading(false)
    }
  }

  if (!authLoading && !isAuthenticated) {
    return <UnauthenticatedLanding />
  }

  const showSkeletons = authLoading || fridgeLoading
  const showError = !showSkeletons && error && products.length === 0
  const showEmpty = !showSkeletons && !showError && products.length === 0
  const greetingName = user?.email?.split('@')[0]

  return (
    <>
      <Helmet>
        <title>Mon frigo — AntiGaspi</title>
      </Helmet>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
          <div className="min-w-0">
            <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white mb-1 flex items-center gap-2">
              <Leaf className="text-brand-500" size={32} aria-hidden="true" />
              Mon frigo
            </h1>
            <p className="text-gray-600 dark:text-gray-400">
              {greetingName
                ? `Bonjour ${greetingName}, voici l'état de ton frigo.`
                : "Voici l'état de ton frigo."}
            </p>
          </div>

          <div className="flex flex-wrap gap-2 self-start sm:self-auto">
            {products.length >= 2 && (
              <Link
                to={
                  byStatus.urgent + byStatus.warning > 0
                    ? '/recipes?auto=1'
                    : '/recipes'
                }
              >
                <Button variant="secondary" icon={ChefHat}>
                  Générer une recette
                </Button>
              </Link>
            )}
            {isAtLimit ? (
              <Link to="/premium">
                <Button icon={Crown}>Passer Premium</Button>
              </Link>
            ) : (
              <Link to="/add">
                <Button icon={Plus}>Ajouter un produit</Button>
              </Link>
            )}
          </div>
        </header>

        {!isOwnerPremium && !showSkeletons && productsCount > 0 && (
          <FreeQuotaBanner count={productsCount} limit={productsLimit} />
        )}

        <section
          aria-label="Statistiques DLC"
          className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-10"
        >
          <StatCard
            icon={AlertTriangle}
            label="Urgent"
            sublabel="À consommer sous 1 jour"
            value={byStatus.urgent}
            accent={STATS_ACCENTS.urgent}
          />
          <StatCard
            icon={Clock}
            label="Bientôt"
            sublabel="À consommer sous 3 jours"
            value={byStatus.warning}
            accent={STATS_ACCENTS.warning}
          />
          <StatCard
            icon={CheckCircle2}
            label="OK"
            sublabel="Consommables tranquilles"
            value={byStatus.ok}
            accent={STATS_ACCENTS.ok}
          />
        </section>

        {showSkeletons ? (
          <ProductsGridSkeleton count={6} />
        ) : showError ? (
          <FridgeErrorState onRetry={refresh} />
        ) : showEmpty ? (
          <EmptyFridgeState />
        ) : (
          <div
            className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
            role="list"
            aria-label={`${products.length} produit${products.length > 1 ? 's' : ''} dans le frigo`}
          >
            {products.map((product) => (
              <div role="listitem" key={product.id}>
                <ProductCard
                  product={product}
                  onEdit={setEditTarget}
                  onConsume={handleConsume}
                  onDispose={handleDisposeClick}
                  onPartial={setPartialTarget}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      <EditProductModal
        isOpen={!!editTarget}
        product={editTarget}
        onClose={() => !saving && setEditTarget(null)}
        onSave={handleSaveEdit}
        loading={saving}
      />

      <ConfirmDialog
        isOpen={!!disposeTarget}
        onClose={() => !disposing && setDisposeTarget(null)}
        onConfirm={handleConfirmDispose}
        title={
          disposeTarget && Number(disposeTarget.quantity) > 1
            ? `Jeter 1 ${disposeTarget.unit && disposeTarget.unit !== 'piece' ? disposeTarget.unit : 'unité'} ?`
            : 'Marquer comme jeté ?'
        }
        message={
          disposeTarget
            ? Number(disposeTarget.quantity) > 1
              ? `Une unité de « ${disposeTarget.name} » comptera comme gaspillage. Pour jeter une quantité différente, utilise le bouton « … ».`
              : `« ${disposeTarget.name} » comptera comme gaspillage dans tes statistiques. Si tu l'as consommé, utilise plutôt le bouton vert.`
            : ''
        }
        confirmText="Oui, jeté"
        variant="danger"
        loading={disposing}
      />

      <PartialActionModal
        isOpen={!!partialTarget}
        product={partialTarget}
        defaultMode="consumed"
        onClose={() => !partialLoading && setPartialTarget(null)}
        onSubmit={handlePartialSubmit}
        loading={partialLoading}
      />
    </>
  )
}
