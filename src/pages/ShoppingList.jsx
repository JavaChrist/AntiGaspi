import { useEffect, useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import {
  ShoppingCart,
  Plus,
  Trash2,
  Check,
  Eraser,
  Sparkles,
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext.jsx'
import { useShoppingList } from '../hooks/useShoppingList.js'
import Button from '../components/ui/Button.jsx'
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx'
import Input from '../components/ui/Input.jsx'
import { cn } from '../lib/utils.js'

function UnauthenticatedLanding() {
  return (
    <>
      <Helmet>
        <title>Liste de courses — AntiGaspi</title>
      </Helmet>
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <ShoppingCart className="text-brand-500 mx-auto mb-4" size={64} />
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-4">
          Connecte-toi pour gérer ta liste de courses
        </h1>
        <Link to="/login">
          <Button>Se connecter</Button>
        </Link>
      </div>
    </>
  )
}

function ListSkeleton() {
  return (
    <div role="status" aria-label="Chargement" className="space-y-2">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          aria-hidden="true"
          className="rounded-2xl bg-light-card dark:bg-dark-card shadow-xl p-4 animate-pulse flex items-center gap-3"
        >
          <div className="w-6 h-6 rounded-md bg-light-input dark:bg-dark-input shrink-0" />
          <div className="flex-1 h-4 rounded bg-light-input dark:bg-dark-input" />
        </div>
      ))}
      <span className="sr-only">Chargement…</span>
    </div>
  )
}

function EmptyState({ onFocusInput }) {
  return (
    <div className="text-center py-12 px-4 rounded-2xl bg-light-card dark:bg-dark-card shadow-xl">
      <div className="mx-auto mb-4 w-20 h-20 rounded-2xl bg-brand-100 dark:bg-brand-900/30 flex items-center justify-center">
        <ShoppingCart size={48} className="text-brand-500" aria-hidden="true" />
      </div>
      <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
        Liste vide
      </h2>
      <p className="text-gray-600 dark:text-gray-400 mb-6 max-w-sm mx-auto">
        Ajoute ce qui te manque pour la prochaine virée au supermarché.
      </p>
      <Button icon={Plus} onClick={onFocusInput}>
        Ajouter un article
      </Button>
    </div>
  )
}

function ShoppingItem({ item, onToggle, onDelete }) {
  return (
    <li
      className={cn(
        'group flex items-center gap-3 rounded-2xl p-3 sm:p-4 shadow-xl',
        'bg-light-card dark:bg-dark-card transition-all duration-150',
        item.checked && 'opacity-60',
      )}
    >
      <button
        type="button"
        onClick={() => onToggle(item.id, !item.checked)}
        aria-label={
          item.checked ? `Décocher ${item.name}` : `Marquer ${item.name} comme acheté`
        }
        aria-pressed={item.checked}
        className={cn(
          'shrink-0 w-7 h-7 rounded-lg border-2 flex items-center justify-center transition',
          item.checked
            ? 'bg-brand-500 border-brand-500 text-white'
            : 'border-light-border dark:border-dark-border hover:border-brand-500',
        )}
      >
        {item.checked && <Check size={18} aria-hidden="true" />}
      </button>

      <div className="flex-1 min-w-0">
        <p
          className={cn(
            'font-medium text-gray-900 dark:text-white truncate',
            item.checked && 'line-through text-gray-500 dark:text-gray-500',
          )}
        >
          {item.name}
        </p>
        {(item.quantity > 1 || (item.unit && item.unit !== 'piece')) && (
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {item.unit === 'piece'
              ? `${item.quantity} ${item.quantity > 1 ? 'unités' : 'unité'}`
              : `${item.quantity} ${item.unit}`}
            {item.category && ` · ${item.category}`}
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={() => onDelete(item)}
        aria-label={`Supprimer ${item.name}`}
        className={cn(
          'p-2 rounded-xl text-gray-400 hover:text-dlc-urgent transition',
          'hover:bg-light-hover dark:hover:bg-dark-hover',
          'opacity-0 group-hover:opacity-100 focus:opacity-100',
        )}
      >
        <Trash2 size={18} />
      </button>
    </li>
  )
}

export default function ShoppingList() {
  const { isAuthenticated, loading: authLoading } = useAuth()
  const {
    items,
    byStatus,
    loading,
    error,
    addItem,
    toggleItem,
    removeItem,
    clearChecked,
    refresh,
  } = useShoppingList()

  const [newItem, setNewItem] = useState('')
  const [adding, setAdding] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [removing, setRemoving] = useState(false)
  const [showClearConfirm, setShowClearConfirm] = useState(false)
  const [clearing, setClearing] = useState(false)

  useEffect(() => {
    if (!error) return
    toast.error('Erreur de chargement de la liste', {
      description: error.message,
      action: { label: 'Réessayer', onClick: () => refresh() },
    })
  }, [error, refresh])

  const handleAdd = async (e) => {
    e.preventDefault()
    const name = newItem.trim()
    if (!name) return
    setAdding(true)
    try {
      await addItem({ name })
      setNewItem('')
    } catch (err) {
      toast.error("Impossible d'ajouter l'article", {
        description: err?.message,
      })
    } finally {
      setAdding(false)
    }
  }

  const handleToggle = async (id, checked) => {
    try {
      await toggleItem(id, checked)
    } catch (err) {
      toast.error('Impossible de mettre à jour', { description: err?.message })
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setRemoving(true)
    try {
      await removeItem(deleteTarget.id)
      toast.success(`${deleteTarget.name} supprimé`)
      setDeleteTarget(null)
    } catch (err) {
      toast.error('Impossible de supprimer', { description: err?.message })
    } finally {
      setRemoving(false)
    }
  }

  const handleClearChecked = async () => {
    setClearing(true)
    try {
      const count = await clearChecked()
      toast.success(
        count === 0
          ? 'Aucun article coché à supprimer'
          : `${count} article${count > 1 ? 's supprimés' : ' supprimé'}`,
      )
      setShowClearConfirm(false)
    } catch (err) {
      toast.error('Impossible de vider', { description: err?.message })
    } finally {
      setClearing(false)
    }
  }

  if (!authLoading && !isAuthenticated) {
    return <UnauthenticatedLanding />
  }

  const showSkeletons = authLoading || loading
  const showEmpty = !showSkeletons && items.length === 0
  const focusInput = () => {
    document.getElementById('new-shopping-item')?.focus()
  }

  return (
    <>
      <Helmet>
        <title>Liste de courses — AntiGaspi</title>
        <meta
          name="description"
          content="Gère ta liste de courses partagée avec ton foyer."
        />
      </Helmet>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white mb-1 flex items-center gap-2">
              <ShoppingCart className="text-brand-500" size={32} aria-hidden="true" />
              Liste de courses
            </h1>
            <p className="text-gray-600 dark:text-gray-400">
              {byStatus.total === 0
                ? 'Ajoute ce qu\'il te manque.'
                : `${byStatus.pending} à acheter · ${byStatus.checked} coché${byStatus.checked > 1 ? 's' : ''}`}
            </p>
          </div>

          {byStatus.checked > 0 && (
            <Button
              variant="secondary"
              icon={Eraser}
              onClick={() => setShowClearConfirm(true)}
            >
              Vider les cochés
            </Button>
          )}
        </header>

        <form
          onSubmit={handleAdd}
          className="mb-6 rounded-2xl bg-light-card dark:bg-dark-card shadow-xl p-3 flex items-center gap-2"
        >
          <Input
            id="new-shopping-item"
            placeholder="Lait, pain, tomates…"
            value={newItem}
            onChange={(e) => setNewItem(e.target.value)}
            maxLength={120}
            className="bg-transparent dark:bg-transparent"
            aria-label="Nouvel article"
          />
          <Button
            type="submit"
            icon={Plus}
            loading={adding}
            disabled={!newItem.trim() || adding}
            className="shrink-0"
          >
            Ajouter
          </Button>
        </form>

        {showSkeletons ? (
          <ListSkeleton />
        ) : showEmpty ? (
          <EmptyState onFocusInput={focusInput} />
        ) : (
          <ul
            className="space-y-2"
            aria-label={`${items.length} article${items.length > 1 ? 's' : ''}`}
          >
            {items.map((item) => (
              <ShoppingItem
                key={item.id}
                item={item}
                onToggle={handleToggle}
                onDelete={setDeleteTarget}
              />
            ))}
          </ul>
        )}

        {!showSkeletons && byStatus.total > 0 && (
          <p className="mt-8 flex items-center justify-center gap-2 text-sm text-gray-500 dark:text-gray-400">
            <Sparkles size={14} aria-hidden="true" />
            Astuce : depuis une recette, tu peux ajouter ses ingrédients en un clic.
          </p>
        )}
      </div>

      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => !removing && setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Supprimer cet article ?"
        message={
          deleteTarget ? `« ${deleteTarget.name} » sera retiré de la liste.` : ''
        }
        confirmText="Supprimer"
        variant="danger"
        loading={removing}
      />

      <ConfirmDialog
        isOpen={showClearConfirm}
        onClose={() => !clearing && setShowClearConfirm(false)}
        onConfirm={handleClearChecked}
        title="Vider les articles cochés ?"
        message={`Cela retirera ${byStatus.checked} article${byStatus.checked > 1 ? 's' : ''} cochés de ta liste.`}
        confirmText="Vider"
        variant="danger"
        loading={clearing}
      />
    </>
  )
}
