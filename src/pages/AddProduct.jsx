import { useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { ArrowLeft, Camera, Save, Package, X as XIcon, Crown } from 'lucide-react'
import { useFridge } from '../hooks/useFridge.js'
import { useReceiptScan } from '../hooks/useReceiptScan.js'
import { fetchProductByBarcode } from '../lib/openfoodfacts.js'
import { trackEvent, Events } from '../lib/analytics.js'
import Button from '../components/ui/Button.jsx'
import Input from '../components/ui/Input.jsx'
import BarcodeScanner from '../components/fridge/BarcodeScanner.jsx'
import ReceiptScanner from '../components/fridge/ReceiptScanner.jsx'
import ReceiptValidationModal from '../components/fridge/ReceiptValidationModal.jsx'
import { cn } from '../lib/utils.js'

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
  barcode: '',
  image_url: '',
  notes: '',
}

export default function AddProduct() {
  const navigate = useNavigate()
  const {
    addProduct,
    householdId,
    isAtLimit,
    productsLimit,
    productsCount,
    isOwnerPremium,
    loading: fridgeLoading,
  } = useFridge()

  const [form, setForm] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [scannerOpen, setScannerOpen] = useState(false)

  // Scan ticket OCR via Mistral Pixtral
  const {
    scanning: scanningReceipt,
    result: receiptResult,
    scan: scanReceipt,
    reset: resetReceipt,
  } = useReceiptScan()
  const [importing, setImporting] = useState(false)

  const setField = (field) => (e) => {
    const value = e?.target ? e.target.value : e
    setForm((prev) => ({ ...prev, [field]: value }))
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }))
    }
  }

  const handleScanned = async (barcode) => {
    setScannerOpen(false)
    setForm((prev) => ({ ...prev, barcode }))

    const lookupId = toast.loading('Recherche du produit…')
    try {
      const result = await fetchProductByBarcode(barcode)
      if (result.found) {
        setForm((prev) => ({
          ...prev,
          name: prev.name || result.name || '',
          brand: prev.brand || result.brand || '',
          category: prev.category || result.category || '',
          image_url: result.image || prev.image_url,
        }))
        toast.success(result.name ? `Produit trouvé : ${result.name}` : 'Produit trouvé', {
          id: lookupId,
        })
      } else {
        toast.warning('Produit inconnu, complète les champs manuellement.', {
          id: lookupId,
        })
      }
    } catch (err) {
      toast.error('Recherche impossible', {
        id: lookupId,
        description: err?.message || 'Réessaie dans un instant.',
      })
    }
  }

  const handleReceiptPick = async (file) => {
    const toastId = toast.loading('Lecture du ticket en cours…', {
      description: 'Pixtral analyse ton ticket, ça prend quelques secondes.',
    })
    try {
      const data = await scanReceipt(file)
      toast.success(
        `${data.items.length} produit${data.items.length > 1 ? 's' : ''} détecté${data.items.length > 1 ? 's' : ''}`,
        { id: toastId }
      )
    } catch (err) {
      const isQuota = err?.status === 429
      toast.error(isQuota ? 'Limite gratuite atteinte' : 'Scan impossible', {
        id: toastId,
        description: err?.message || 'Réessaie avec une photo plus nette ou mieux cadrée.',
        action: isQuota
          ? {
              label: 'Premium',
              onClick: () => navigate('/premium'),
            }
          : undefined,
      })
    }
  }

  const handleReceiptImport = async (items) => {
    setImporting(true)
    let added = 0
    let skipped = 0
    let limitHit = false

    for (const item of items) {
      try {
        await addProduct(item)
        added += 1
      } catch (err) {
        if (err?.code === 'FREE_PRODUCTS_LIMIT_REACHED') {
          limitHit = true
          break
        }
        skipped += 1
      }
    }

    setImporting(false)

    if (added > 0) {
      trackEvent(Events.ReceiptItemsImported, {
        added,
        skipped,
        limit_hit: limitHit ? 'yes' : 'no',
      })
    }

    if (limitHit) {
      toast.warning(`${added} ajoutés, frigo plein (${productsLimit} max sur le plan gratuit)`, {
        description: 'Passe Premium pour des produits illimités.',
        action: {
          label: 'Premium',
          onClick: () => navigate('/premium'),
        },
      })
    } else if (skipped > 0) {
      toast.warning(`${added} ajoutés, ${skipped} ignorés (erreur)`)
    } else if (added > 0) {
      toast.success(
        `${added} produit${added > 1 ? 's' : ''} ajouté${added > 1 ? 's' : ''} à ton frigo`
      )
    }

    resetReceipt()
    if (added > 0 && !limitHit) {
      navigate('/')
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
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const onSubmit = async (e) => {
    e.preventDefault()
    if (!validate()) return
    if (!householdId) {
      toast.error('Aucun frigo actif. Recharge la page.')
      return
    }

    setSubmitting(true)
    try {
      await addProduct({
        name: form.name.trim(),
        brand: form.brand.trim() || null,
        category: form.category.trim() || null,
        quantity: Number(form.quantity) || 1,
        unit: form.unit || 'piece',
        expiry_date: form.expiry_date || null,
        barcode: form.barcode || null,
        image_url: form.image_url || null,
        notes: form.notes.trim() || null,
      })
      toast.success(`${form.name.trim()} ajouté à ton frigo`)
      navigate('/')
    } catch (err) {
      toast.error("Impossible d'ajouter le produit", {
        description: err?.message || 'Erreur inconnue',
      })
    } finally {
      setSubmitting(false)
    }
  }

  if (!fridgeLoading && isAtLimit && !isOwnerPremium) {
    return (
      <>
        <Helmet>
          <title>Limite atteinte — AntiGaspi</title>
        </Helmet>

        <div className="max-w-xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 hover:text-brand-500 transition mb-6"
          >
            <ArrowLeft size={18} aria-hidden="true" />
            Retour au frigo
          </Link>

          <div className="rounded-2xl bg-light-card dark:bg-dark-card shadow-xl p-8 text-center space-y-5">
            <div className="w-16 h-16 mx-auto rounded-full bg-brand-100 dark:bg-brand-900/30 flex items-center justify-center">
              <Crown size={32} className="text-brand-500" aria-hidden="true" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              Limite atteinte&nbsp;: {productsCount} / {productsLimit} produits
            </h1>
            <p className="text-gray-600 dark:text-gray-400">
              Le plan gratuit autorise jusqu’à {productsLimit} produits par frigo. Passe Premium
              pour des produits illimités, le mode famille et les recettes IA sans limite&nbsp;—
              pour 4,99&nbsp;€ / mois&nbsp;seulement.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link to="/premium">
                <Button icon={Crown}>Passer Premium</Button>
              </Link>
              <Link to="/">
                <Button variant="secondary">Retour au frigo</Button>
              </Link>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Astuce&nbsp;: tu peux aussi supprimer un produit consommé pour libérer une place.
            </p>
          </div>
        </div>
      </>
    )
  }

  return (
    <>
      <Helmet>
        <title>Ajouter un produit — AntiGaspi</title>
      </Helmet>

      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="mb-6 flex items-center justify-between gap-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 hover:text-brand-500 transition"
          >
            <ArrowLeft size={18} aria-hidden="true" />
            Retour au frigo
          </Link>
        </div>

        <header className="mb-8">
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white mb-2">
            Ajouter un produit
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Scanne un code-barres pour pré-remplir les champs, ou saisis tout manuellement.
          </p>
          {!isOwnerPremium && Number.isFinite(productsLimit) && (
            <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
              Plan gratuit&nbsp;: {productsCount} / {productsLimit} produits utilisés.
            </p>
          )}
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
          <Button
            type="button"
            variant="secondary"
            icon={Camera}
            onClick={() => setScannerOpen(true)}
            className="w-full"
          >
            Scanner un code-barres
          </Button>
          <ReceiptScanner
            onPick={handleReceiptPick}
            scanning={scanningReceipt}
            disabled={importing}
            className="w-full"
          />
        </div>
        <p className="-mt-3 mb-6 text-xs text-gray-500 dark:text-gray-400">
          Astuce&nbsp;: le scan de ticket de caisse importe tous tes produits d&apos;un coup, idéal
          au retour des courses.
        </p>

        {form.image_url && (
          <div className="mb-6 flex items-center gap-4 rounded-2xl bg-light-card dark:bg-dark-card shadow-xl p-4">
            <img
              src={form.image_url}
              alt={form.name || 'Produit scanné'}
              className="w-20 h-20 rounded-xl object-cover bg-light-input dark:bg-dark-input shrink-0"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">
                Pré-rempli depuis OpenFoodFacts
              </p>
              {form.barcode && (
                <p className="text-sm font-mono text-gray-700 dark:text-gray-300 truncate">
                  {form.barcode}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setForm((prev) => ({ ...prev, image_url: '', barcode: '' }))}
              aria-label="Supprimer le pré-remplissage"
              className="p-2 rounded-xl text-gray-400 hover:text-dlc-urgent hover:bg-light-hover dark:hover:bg-dark-hover transition"
            >
              <XIcon size={18} />
            </button>
          </div>
        )}

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <Input
            label="Nom du produit *"
            placeholder="Yaourt nature, escalope de poulet…"
            value={form.name}
            onChange={setField('name')}
            error={errors.name}
            autoFocus
            required
            maxLength={120}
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
                htmlFor="unit-select"
                className="block text-sm font-semibold text-gray-900 dark:text-white"
              >
                Unité
              </label>
              <select
                id="unit-select"
                value={form.unit}
                onChange={setField('unit')}
                className={cn(
                  'w-full rounded-xl bg-light-input dark:bg-dark-input',
                  'px-4 py-3 text-gray-900 dark:text-white',
                  'transition focus:ring-2 focus:ring-brand-500 outline-none'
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
            min={new Date().toISOString().slice(0, 10)}
          />

          <Input
            label="Code-barres"
            placeholder="3017620422003"
            value={form.barcode}
            onChange={setField('barcode')}
            inputMode="numeric"
            pattern="\d*"
            maxLength={14}
          />

          <div className="space-y-2">
            <label
              htmlFor="notes-input"
              className="block text-sm font-semibold text-gray-900 dark:text-white"
            >
              Notes
            </label>
            <textarea
              id="notes-input"
              value={form.notes}
              onChange={setField('notes')}
              rows={3}
              maxLength={500}
              placeholder="Frigo bas, à finir en priorité…"
              className={cn(
                'w-full rounded-xl bg-light-input dark:bg-dark-input',
                'px-4 py-3 text-gray-900 dark:text-white',
                'placeholder-gray-400 dark:placeholder-gray-500',
                'transition focus:ring-2 focus:ring-brand-500 outline-none resize-none'
              )}
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row gap-3 sm:justify-end pt-4">
            <Link to="/" className="sm:order-1">
              <Button type="button" variant="ghost" className="w-full sm:w-auto">
                Annuler
              </Button>
            </Link>
            <Button
              type="submit"
              icon={Save}
              loading={submitting}
              disabled={fridgeLoading || submitting}
              className="sm:order-2 sm:min-w-[160px]"
            >
              {submitting ? 'Enregistrement…' : 'Ajouter au frigo'}
            </Button>
          </div>
        </form>

        {!form.name && !form.barcode && (
          <p className="mt-8 flex items-center justify-center gap-2 text-sm text-gray-500 dark:text-gray-400">
            <Package size={16} aria-hidden="true" />
            Astuce : un scan suffit, AntiGaspi cherche les infos pour toi.
          </p>
        )}
      </div>

      <BarcodeScanner
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={handleScanned}
      />

      <ReceiptValidationModal
        isOpen={!!receiptResult}
        result={receiptResult}
        onClose={resetReceipt}
        onImport={handleReceiptImport}
        loading={importing}
      />
    </>
  )
}
