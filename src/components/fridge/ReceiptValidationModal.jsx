import { useEffect, useMemo, useState } from 'react'
import { Check, Trash2, Minus, Plus, ShoppingBag, Crown, Package } from 'lucide-react'
import Modal from '../ui/Modal.jsx'
import Button from '../ui/Button.jsx'
import { cn } from '../../lib/utils.js'
import { searchProductByName } from '../../lib/openfoodfacts.js'

/**
 * Modale de validation des produits parsés depuis un ticket de caisse.
 *
 * Affiche la liste éditable retournée par l'OCR Pixtral. L'utilisateur peut :
 *   - Décocher les lignes parasites (TOTAL, etc. — déjà filtrées par
 *     Pixtral mais on a une 2ᵉ chance ici).
 *   - Modifier le nom, la quantité, la catégorie et la DLC de chaque item.
 *   - Importer en lot ce qui reste coché dans son frigo.
 *
 * Props :
 *  - isOpen   : bool
 *  - result   : { store_name, total_eur, items: [...], quota }
 *  - onClose  : () => void
 *  - onImport : (items: ParsedItem[]) => Promise<{ added: number, skipped: number }>
 *  - loading  : bool
 */

const CATEGORY_LABELS = {
  fruits: 'Fruits',
  legumes: 'Légumes',
  viandes: 'Viandes',
  poissons: 'Poissons',
  laitages: 'Laitages',
  boulangerie: 'Boulangerie',
  epicerie: 'Épicerie',
  surgeles: 'Surgelés',
  boissons: 'Boissons',
  autres: 'Autres',
}

// Catégories "fraîches" pour lesquelles on pré-remplit une DLC suggérée
const FRESH_CATEGORIES = new Set([
  'fruits',
  'legumes',
  'viandes',
  'poissons',
  'laitages',
  'boulangerie',
])

const DEFAULT_FRESH_DAYS = 4

function suggestExpiryDate(category) {
  if (!FRESH_CATEGORIES.has(category)) return ''
  const d = new Date()
  d.setDate(d.getDate() + DEFAULT_FRESH_DAYS)
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

function buildInitialRows(items) {
  return items.map((item, idx) => ({
    key: `${idx}-${item.name}`,
    selected: true,
    name: item.name,
    quantity: Number(item.quantity) || 1,
    unit: item.unit || 'piece',
    price_eur: item.price_eur,
    category: item.category || 'autres',
    expiry_date: suggestExpiryDate(item.category || 'autres'),
    image_url: null,
    image_loading: true,
  }))
}

/**
 * Enrichit la liste de rows avec les photos OpenFoodFacts.
 * Concurrence limitée à 4 pour rester poli avec OFF (~10 req/min/IP).
 *
 * @param {Array} rows
 * @param {(updater: (prev: Array) => Array) => void} setRows
 * @param {AbortSignal} signal
 */
async function enrichRowsWithPhotos(rows, setRows, signal) {
  const concurrency = 4
  let cursor = 0

  async function worker() {
    while (cursor < rows.length) {
      const idx = cursor++
      const row = rows[idx]
      if (signal.aborted) return
      try {
        const result = await searchProductByName(row.name, {
          signal,
          category: row.category,
        })
        if (signal.aborted) return
        setRows((prev) =>
          prev.map((r) =>
            r.key === row.key ? { ...r, image_url: result.image, image_loading: false } : r
          )
        )
      } catch {
        setRows((prev) => prev.map((r) => (r.key === row.key ? { ...r, image_loading: false } : r)))
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()))
}

export default function ReceiptValidationModal({
  isOpen,
  result,
  onClose,
  onImport,
  loading = false,
}) {
  const [rows, setRows] = useState([])

  useEffect(() => {
    if (!result?.items) return
    const initial = buildInitialRows(result.items)
    setRows(initial)

    const controller = new AbortController()
    enrichRowsWithPhotos(initial, setRows, controller.signal)
    return () => controller.abort()
  }, [result])

  const selectedCount = useMemo(() => rows.filter((r) => r.selected).length, [rows])

  const allSelected = rows.length > 0 && selectedCount === rows.length

  function update(key, patch) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  }

  function toggleAll() {
    const next = !allSelected
    setRows((prev) => prev.map((r) => ({ ...r, selected: next })))
  }

  function removeRow(key) {
    setRows((prev) => prev.filter((r) => r.key !== key))
  }

  async function handleImport() {
    const items = rows
      .filter((r) => r.selected && r.name.trim().length > 0)
      .map((r) => ({
        name: r.name.trim(),
        quantity: r.quantity,
        unit: r.unit,
        category: r.category,
        price_eur: r.price_eur ?? null,
        expiry_date: r.expiry_date || null,
        image_url: r.image_url ?? null,
      }))
    if (items.length === 0) return
    await onImport(items)
  }

  if (!isOpen || !result) return null

  return (
    <Modal
      isOpen={isOpen}
      onClose={loading ? () => {} : onClose}
      title="Vérifie ton ticket avant import"
      size="xl"
    >
      <div className="space-y-4">
        {/* En-tête : récap du ticket */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-light-input dark:bg-dark-input p-3">
          <div className="flex items-center gap-2 text-sm">
            <ShoppingBag className="text-brand-500" size={18} aria-hidden="true" />
            <span className="text-gray-700 dark:text-gray-200 font-medium">
              {result.store_name || 'Ticket de caisse'}
            </span>
            {result.total_eur != null && (
              <span className="text-gray-500 dark:text-gray-400">
                · {result.total_eur.toFixed(2)} €
              </span>
            )}
          </div>
          <div className="text-xs text-gray-500 dark:text-gray-400">
            {result.quota?.is_premium ? (
              <span className="inline-flex items-center gap-1 text-amber-500">
                <Crown size={12} aria-hidden="true" />
                Premium · scans illimités
              </span>
            ) : (
              <span>
                Quota : {result.quota?.used ?? '?'}/{result.quota?.limit ?? '?'} ce mois
              </span>
            )}
          </div>
        </div>

        {/* Sélection groupée */}
        <div className="flex items-center justify-between text-sm">
          <button
            type="button"
            onClick={toggleAll}
            className="text-brand-500 hover:underline font-medium"
          >
            {allSelected ? 'Tout désélectionner' : 'Tout sélectionner'}
          </button>
          <span className="text-gray-500 dark:text-gray-400">
            {selectedCount} produit{selectedCount > 1 ? 's' : ''} à importer
          </span>
        </div>

        {/* Liste éditable */}
        <ul className="space-y-2 max-h-[55vh] overflow-y-auto pr-1">
          {rows.map((row) => (
            <li
              key={row.key}
              className={cn(
                'rounded-xl border p-3 transition',
                row.selected
                  ? 'border-brand-500/40 bg-light-base dark:bg-dark-card'
                  : 'border-light-border dark:border-dark-border bg-light-input/40 dark:bg-dark-input/40 opacity-60'
              )}
            >
              <div className="flex items-start gap-2">
                {/* Checkbox */}
                <button
                  type="button"
                  onClick={() => update(row.key, { selected: !row.selected })}
                  aria-label={row.selected ? 'Décocher' : 'Cocher'}
                  className={cn(
                    'shrink-0 mt-1 w-5 h-5 rounded border-2 flex items-center justify-center transition',
                    row.selected
                      ? 'bg-brand-500 border-brand-500 text-white'
                      : 'border-gray-300 dark:border-gray-600'
                  )}
                >
                  {row.selected && <Check size={14} aria-hidden="true" />}
                </button>

                {/* Thumbnail OFF (chargée en arrière-plan, fallback icône) */}
                <div
                  className={cn(
                    'shrink-0 w-12 h-12 rounded-lg overflow-hidden flex items-center justify-center',
                    row.image_url
                      ? 'bg-white dark:bg-white/10'
                      : 'bg-emerald-100 dark:bg-emerald-500/10',
                    row.image_loading && 'animate-pulse'
                  )}
                  aria-hidden="true"
                >
                  {row.image_url ? (
                    <img
                      src={row.image_url}
                      alt=""
                      loading="lazy"
                      className="w-full h-full object-contain"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none'
                      }}
                    />
                  ) : (
                    <Package
                      size={20}
                      className={
                        row.image_loading ? 'text-gray-300 dark:text-gray-600' : 'text-brand-500'
                      }
                    />
                  )}
                </div>

                <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-12 gap-2">
                  {/* Nom */}
                  <input
                    type="text"
                    value={row.name}
                    onChange={(e) => update(row.key, { name: e.target.value })}
                    placeholder="Nom"
                    className="sm:col-span-5 bg-light-input dark:bg-dark-input rounded-lg px-2 py-1.5 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-brand-500"
                    disabled={!row.selected}
                  />

                  {/* Quantité */}
                  <div className="sm:col-span-3 flex items-center gap-1 bg-light-input dark:bg-dark-input rounded-lg px-2">
                    <button
                      type="button"
                      onClick={() =>
                        update(row.key, {
                          quantity: Math.max(1, (row.quantity || 1) - 1),
                        })
                      }
                      className="text-gray-500 hover:text-brand-500"
                      aria-label="Diminuer"
                      disabled={!row.selected}
                    >
                      <Minus size={14} />
                    </button>
                    <input
                      type="number"
                      min="1"
                      max="999"
                      step="1"
                      value={row.quantity}
                      onChange={(e) =>
                        update(row.key, {
                          quantity: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                      className="w-12 bg-transparent py-1.5 text-sm text-center text-gray-900 dark:text-white outline-none"
                      disabled={!row.selected}
                    />
                    <button
                      type="button"
                      onClick={() => update(row.key, { quantity: (row.quantity || 1) + 1 })}
                      className="text-gray-500 hover:text-brand-500"
                      aria-label="Augmenter"
                      disabled={!row.selected}
                    >
                      <Plus size={14} />
                    </button>
                  </div>

                  {/* Catégorie */}
                  <select
                    value={row.category}
                    onChange={(e) =>
                      update(row.key, {
                        category: e.target.value,
                        expiry_date: row.expiry_date
                          ? row.expiry_date
                          : suggestExpiryDate(e.target.value),
                      })
                    }
                    className="sm:col-span-4 bg-light-input dark:bg-dark-input rounded-lg px-2 py-1.5 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-brand-500"
                    disabled={!row.selected}
                  >
                    {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>

                  {/* DLC */}
                  <input
                    type="date"
                    value={row.expiry_date}
                    onChange={(e) => update(row.key, { expiry_date: e.target.value })}
                    className="sm:col-span-12 bg-light-input dark:bg-dark-input rounded-lg px-2 py-1.5 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-brand-500"
                    aria-label="DLC"
                    placeholder="DLC (optionnel)"
                    disabled={!row.selected}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => removeRow(row.key)}
                  className="shrink-0 mt-1 text-gray-400 hover:text-red-500"
                  aria-label={`Supprimer ${row.name}`}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </li>
          ))}
        </ul>

        {/* Footer actions */}
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2 border-t border-light-border dark:border-dark-border">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Annuler
          </Button>
          <Button
            onClick={handleImport}
            loading={loading}
            disabled={selectedCount === 0}
            icon={Check}
          >
            Importer {selectedCount} produit{selectedCount > 1 ? 's' : ''}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
