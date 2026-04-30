import { useEffect, useState } from 'react'
import { Save } from 'lucide-react'
import Modal from '../ui/Modal.jsx'
import Input from '../ui/Input.jsx'
import Button from '../ui/Button.jsx'
import { cn } from '../../lib/utils.js'

const UNITS = [
  { value: 'piece', label: 'unité(s)' },
  { value: 'g', label: 'g' },
  { value: 'kg', label: 'kg' },
  { value: 'ml', label: 'ml' },
  { value: 'L', label: 'L' },
]

const EMPTY_FORM = {
  name: '',
  brand: '',
  category: '',
  quantity: '1',
  unit: 'piece',
  expiry_date: '',
  notes: '',
  weight_g: '',
  price_eur: '',
}

/**
 * Convertit le produit (depuis Supabase) vers le format attendu par le form.
 */
function productToForm(product) {
  if (!product) return EMPTY_FORM
  return {
    name: product.name ?? '',
    brand: product.brand ?? '',
    category: product.category ?? '',
    quantity:
      product.quantity === null || product.quantity === undefined
        ? '1'
        : String(product.quantity),
    unit: product.unit || 'piece',
    expiry_date: product.expiry_date ?? '',
    notes: product.notes ?? '',
    weight_g:
      product.weight_g === null || product.weight_g === undefined
        ? ''
        : String(product.weight_g),
    price_eur:
      product.price_eur === null || product.price_eur === undefined
        ? ''
        : String(product.price_eur),
  }
}

/**
 * Modale d'édition d'un produit du frigo.
 *
 * Props :
 *  - isOpen   : bool
 *  - onClose  : () => void
 *  - product  : objet produit (ou null si modale fermée)
 *  - onSave   : (id, payload) => Promise<void>
 *  - loading  : bool (true pendant la sauvegarde)
 */
export default function EditProductModal({
  isOpen,
  onClose,
  product,
  onSave,
  loading = false,
}) {
  const [form, setForm] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})

  // Re-synchronise le form à chaque ouverture / changement de produit
  useEffect(() => {
    if (isOpen && product) {
      setForm(productToForm(product))
      setErrors({})
    }
  }, [isOpen, product])

  const setField = (field) => (e) => {
    const value = e?.target ? e.target.value : e
    setForm((prev) => ({ ...prev, [field]: value }))
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }))
    }
  }

  const validate = () => {
    const next = {}
    if (!form.name.trim()) {
      next.name = 'Le nom du produit est requis'
    }
    const qty = Number(form.quantity)
    if (Number.isNaN(qty) || qty < 0) {
      next.quantity = 'Quantité invalide'
    }
    if (form.expiry_date) {
      const d = new Date(form.expiry_date)
      if (Number.isNaN(d.getTime())) {
        next.expiry_date = 'Date invalide'
      }
    }
    if (form.weight_g !== '') {
      const w = Number(form.weight_g)
      if (Number.isNaN(w) || w <= 0) {
        next.weight_g = 'Poids invalide'
      }
    }
    if (form.price_eur !== '') {
      const p = Number(form.price_eur)
      if (Number.isNaN(p) || p < 0) {
        next.price_eur = 'Prix invalide'
      }
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validate() || !product) return

    const payload = {
      name: form.name.trim(),
      brand: form.brand.trim() || null,
      category: form.category.trim() || null,
      quantity: Number(form.quantity) || 1,
      unit: form.unit || 'piece',
      expiry_date: form.expiry_date || null,
      notes: form.notes.trim() || null,
      weight_g: form.weight_g === '' ? null : Number(form.weight_g),
      price_eur: form.price_eur === '' ? null : Number(form.price_eur),
    }

    await onSave?.(product.id, payload)
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => !loading && onClose()}
      title="Modifier le produit"
      size="lg"
      closable={!loading}
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input
          label="Nom du produit *"
          placeholder="Yaourt nature, escalope de poulet…"
          value={form.name}
          onChange={setField('name')}
          error={errors.name}
          required
          maxLength={120}
          autoFocus
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Marque"
            placeholder="Bio Village, Le Gaulois…"
            value={form.brand}
            onChange={setField('brand')}
            maxLength={80}
          />
          <Input
            label="Catégorie"
            placeholder="Laitages, viandes, fruits…"
            value={form.category}
            onChange={setField('category')}
            maxLength={80}
          />
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div className="col-span-2">
            <Input
              label="Quantité"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.1"
              value={form.quantity}
              onChange={setField('quantity')}
              error={errors.quantity}
            />
          </div>
          <div className="space-y-2">
            <label
              htmlFor="edit-unit-select"
              className="block text-sm font-semibold text-gray-900 dark:text-white"
            >
              Unité
            </label>
            <select
              id="edit-unit-select"
              value={form.unit}
              onChange={setField('unit')}
              className={cn(
                'w-full rounded-xl bg-light-input dark:bg-dark-input',
                'px-4 py-3 text-gray-900 dark:text-white',
                'transition focus:ring-2 focus:ring-brand-500 outline-none',
              )}
            >
              {UNITS.map((u) => (
                <option key={u.value} value={u.value}>
                  {u.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <Input
          label="Date de péremption"
          type="date"
          value={form.expiry_date}
          onChange={setField('expiry_date')}
          error={errors.expiry_date}
        />

        <fieldset className="space-y-3 pt-2 border-t border-light-border dark:border-dark-border">
          <legend className="text-xs uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
            Estimations anti-gaspi (optionnel)
          </legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Poids (g)"
              type="number"
              inputMode="decimal"
              min="0"
              step="10"
              placeholder="250"
              value={form.weight_g}
              onChange={setField('weight_g')}
              error={errors.weight_g}
            />
            <Input
              label="Prix estimé (€)"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.10"
              placeholder="2.50"
              value={form.price_eur}
              onChange={setField('price_eur')}
              error={errors.price_eur}
            />
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Sert au calcul de tes économies anti-gaspi (kg sauvés / € économisés).
          </p>
        </fieldset>

        <div className="space-y-2">
          <label
            htmlFor="edit-notes-input"
            className="block text-sm font-semibold text-gray-900 dark:text-white"
          >
            Notes
          </label>
          <textarea
            id="edit-notes-input"
            value={form.notes}
            onChange={setField('notes')}
            rows={3}
            maxLength={500}
            placeholder="Frigo bas, à finir en priorité…"
            className={cn(
              'w-full rounded-xl bg-light-input dark:bg-dark-input',
              'px-4 py-3 text-gray-900 dark:text-white',
              'placeholder-gray-400 dark:placeholder-gray-500',
              'transition focus:ring-2 focus:ring-brand-500 outline-none resize-none',
            )}
          />
        </div>

        <div className="flex flex-col-reverse sm:flex-row gap-3 sm:justify-end pt-2">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={loading}
          >
            Annuler
          </Button>
          <Button
            type="submit"
            icon={Save}
            loading={loading}
            disabled={loading}
          >
            Enregistrer
          </Button>
        </div>
      </form>
    </Modal>
  )
}
