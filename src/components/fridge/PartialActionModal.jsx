import { useEffect, useMemo, useState } from 'react'
import { Check, Trash2, Minus, Plus } from 'lucide-react'
import Modal from '../ui/Modal.jsx'
import Button from '../ui/Button.jsx'
import { cn } from '../../lib/utils.js'

/**
 * Modale "Combien ?" pour consommer ou jeter une quantité personnalisée
 * d'un produit. Idéal pour les boîtes de 12 œufs, packs de yaourts, etc.
 *
 * Props :
 *  - isOpen      : bool
 *  - product     : { id, name, quantity, unit, ... } (ou null)
 *  - defaultMode : 'consumed' | 'disposed' (mode initial, bascule possible)
 *  - onClose     : () => void
 *  - onSubmit    : (productId, qty: number, mode: 'consumed'|'disposed') => Promise<void>
 *  - loading     : bool
 */
export default function PartialActionModal({
  isOpen,
  product,
  defaultMode = 'consumed',
  onClose,
  onSubmit,
  loading = false,
}) {
  const remaining = Number(product?.quantity) || 0
  const unit = product?.unit || 'piece'
  const [qty, setQty] = useState(1)
  const [mode, setMode] = useState(defaultMode)
  const [error, setError] = useState(null)

  // Réinitialise à chaque ouverture / changement de produit
  useEffect(() => {
    if (isOpen && product) {
      setQty(remaining > 1 ? 1 : remaining)
      setMode(defaultMode)
      setError(null)
    }
  }, [isOpen, product, remaining, defaultMode])

  const isConsume = mode === 'consumed'
  const accent = isConsume
    ? {
        actionLabel: 'Consommé',
        ActionIcon: Check,
        variant: 'primary',
        ringClass: 'focus-visible:ring-dlc-ok',
      }
    : {
        actionLabel: 'Jeté',
        ActionIcon: Trash2,
        variant: 'danger',
        ringClass: 'focus-visible:ring-dlc-urgent',
      }

  const unitLabel = useMemo(() => {
    if (!unit || unit === 'piece') {
      return Number(qty) <= 1 ? 'unité' : 'unités'
    }
    return unit
  }, [unit, qty])

  const setBounded = (next) => {
    if (Number.isNaN(next)) {
      setQty(1)
      return
    }
    if (next < 1) {
      setQty(1)
    } else if (next > remaining) {
      setQty(remaining)
    } else {
      setQty(next)
    }
  }

  const handleSubmit = async () => {
    setError(null)
    const value = Number(qty)
    if (!Number.isFinite(value) || value <= 0) {
      setError('Quantité invalide')
      return
    }
    if (value > remaining) {
      setError(`Il ne reste que ${remaining} ${unitLabel}.`)
      return
    }
    try {
      await onSubmit?.(product.id, value, mode)
    } catch (err) {
      setError(err?.message || 'Erreur inattendue')
    }
  }

  const handleAll = async () => {
    setError(null)
    try {
      await onSubmit?.(product.id, remaining, mode)
    } catch (err) {
      setError(err?.message || 'Erreur inattendue')
    }
  }

  if (!product) return null

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => !loading && onClose?.()}
      title="Combien ?"
      size="sm"
      closable={!loading}
    >
      <div className="space-y-5">
        <div className="text-center">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Produit
          </p>
          <p className="text-lg font-semibold text-gray-900 dark:text-white truncate">
            {product.name}
          </p>
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            Restant&nbsp;: <strong>{remaining}</strong> {unitLabel}
          </p>
        </div>

        {/* Toggle Consommé / Jeté */}
        <div
          role="tablist"
          aria-label="Type d'action"
          className={cn(
            'flex p-1 rounded-2xl',
            'bg-light-input dark:bg-dark-input',
          )}
        >
          <button
            type="button"
            role="tab"
            aria-selected={isConsume}
            onClick={() => setMode('consumed')}
            disabled={loading}
            className={cn(
              'flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-sm font-medium transition',
              isConsume
                ? 'bg-dlc-ok text-white shadow'
                : 'text-gray-600 dark:text-gray-300 hover:text-dlc-ok',
              'disabled:opacity-60',
            )}
          >
            <Check size={16} aria-hidden="true" />
            Consommé
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={!isConsume}
            onClick={() => setMode('disposed')}
            disabled={loading}
            className={cn(
              'flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-sm font-medium transition',
              !isConsume
                ? 'bg-dlc-urgent text-white shadow'
                : 'text-gray-600 dark:text-gray-300 hover:text-dlc-urgent',
              'disabled:opacity-60',
            )}
          >
            <Trash2 size={16} aria-hidden="true" />
            Jeté
          </button>
        </div>

        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setBounded(Number(qty) - 1)}
            disabled={loading || qty <= 1}
            aria-label="Diminuer la quantité"
            className={cn(
              'w-12 h-12 rounded-2xl flex items-center justify-center',
              'bg-light-input dark:bg-dark-input',
              'text-gray-700 dark:text-gray-200',
              'hover:bg-light-hover dark:hover:bg-dark-hover',
              'disabled:opacity-40 disabled:cursor-not-allowed',
              'focus:outline-none focus-visible:ring-2',
              accent.ringClass,
            )}
          >
            <Minus size={20} />
          </button>

          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={remaining}
            step={1}
            value={qty}
            onChange={(e) => setBounded(Number(e.target.value))}
            disabled={loading}
            aria-label="Quantité"
            className={cn(
              'w-24 text-center text-3xl font-bold',
              'rounded-2xl bg-light-input dark:bg-dark-input',
              'text-gray-900 dark:text-white',
              'py-3 outline-none',
              'focus:ring-2',
              accent.ringClass,
            )}
          />

          <button
            type="button"
            onClick={() => setBounded(Number(qty) + 1)}
            disabled={loading || qty >= remaining}
            aria-label="Augmenter la quantité"
            className={cn(
              'w-12 h-12 rounded-2xl flex items-center justify-center',
              'bg-light-input dark:bg-dark-input',
              'text-gray-700 dark:text-gray-200',
              'hover:bg-light-hover dark:hover:bg-dark-hover',
              'disabled:opacity-40 disabled:cursor-not-allowed',
              'focus:outline-none focus-visible:ring-2',
              accent.ringClass,
            )}
          >
            <Plus size={20} />
          </button>
        </div>

        {error && (
          <p
            role="alert"
            className="text-sm text-center text-dlc-urgent"
          >
            {error}
          </p>
        )}

        <div className="flex flex-col-reverse sm:flex-row gap-3 sm:justify-between pt-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleAll}
            disabled={loading}
          >
            Tout ({remaining})
          </Button>
          <div className="flex flex-col sm:flex-row-reverse gap-3 sm:gap-2">
            <Button
              type="button"
              variant={accent.variant}
              icon={accent.ActionIcon}
              onClick={handleSubmit}
              loading={loading}
              disabled={loading || remaining <= 0}
            >
              {accent.actionLabel} {qty} {unitLabel}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={onClose}
              disabled={loading}
            >
              Annuler
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
