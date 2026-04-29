import { useEffect, useMemo, useState } from 'react'
import { Sparkles, Check, Leaf } from 'lucide-react'
import Button from '../ui/Button.jsx'
import { cn } from '../../lib/utils.js'

const DIFFICULTIES = [
  { value: 'easy', label: 'Facile' },
  { value: 'medium', label: 'Intermédiaire' },
  { value: 'hard', label: 'Avancée' },
]

const SERVINGS = [1, 2, 3, 4, 5, 6]

/**
 * Formulaire de génération de recette.
 *
 * Props :
 *  - availableProducts : liste de produits du frigo (avec dlcStatus)
 *  - defaultSelectedIds : Set ou Array d'IDs déjà cochés (urgents par défaut)
 *  - quota             : { used, limit, isPremium } pour afficher l'état du quota
 *  - loading           : bool (true pendant l'appel Mistral)
 *  - onSubmit          : ({ ingredients: string[], servings: number, difficulty: string }) => void
 */
export default function GenerateRecipeForm({
  availableProducts = [],
  defaultSelectedIds = [],
  quota,
  loading = false,
  onSubmit,
}) {
  const [selectedIds, setSelectedIds] = useState(() => new Set(defaultSelectedIds))
  const [servings, setServings] = useState(2)
  const [difficulty, setDifficulty] = useState('easy')
  const [vegetarian, setVegetarian] = useState(false)

  // Re-sync si la liste de défaut change après mount (ex : useFridge a re-fetch)
  useEffect(() => {
    if (defaultSelectedIds.length > 0 && selectedIds.size === 0) {
      setSelectedIds(new Set(defaultSelectedIds))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultSelectedIds.join('|')])

  const selectedNames = useMemo(() => {
    return availableProducts
      .filter((p) => selectedIds.has(p.id))
      .map((p) => p.name)
  }, [availableProducts, selectedIds])

  const canSubmit = selectedNames.length >= 2 && !loading

  const toggleProduct = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!canSubmit) return
    onSubmit?.({
      ingredients: selectedNames,
      servings,
      difficulty,
      vegetarian,
    })
  }

  const groupedProducts = useMemo(() => {
    const urgent = availableProducts.filter((p) => p.dlcStatus === 'urgent')
    const warning = availableProducts.filter((p) => p.dlcStatus === 'warning')
    const ok = availableProducts.filter((p) => p.dlcStatus === 'ok')
    return { urgent, warning, ok }
  }, [availableProducts])

  const remaining =
    quota && !quota.isPremium ? Math.max(0, quota.limit - quota.used) : null

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {availableProducts.length === 0 ? (
        <div className="rounded-2xl bg-light-input dark:bg-dark-input p-6 text-center">
          <p className="text-gray-700 dark:text-gray-200 font-medium">
            Aucun produit dans ton frigo.
          </p>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Ajoute au moins 2 produits pour générer une recette.
          </p>
        </div>
      ) : (
        <div>
          <div className="flex items-end justify-between gap-2 mb-3">
            <div>
              <p className="text-sm font-semibold text-gray-900 dark:text-white">
                Ingrédients à utiliser
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Coche au moins 2 produits (les urgents sont sélectionnés par défaut).
              </p>
            </div>
            <span
              className={cn(
                'text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap',
                selectedNames.length >= 2
                  ? 'bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300'
                  : 'bg-light-input dark:bg-dark-input text-gray-500',
              )}
            >
              {selectedNames.length} sél.
            </span>
          </div>

          <div className="space-y-4 max-h-72 overflow-y-auto pr-1">
            {groupedProducts.urgent.length > 0 && (
              <ProductGroup
                label="Urgent"
                color="bg-dlc-urgent"
                products={groupedProducts.urgent}
                selectedIds={selectedIds}
                onToggle={toggleProduct}
              />
            )}
            {groupedProducts.warning.length > 0 && (
              <ProductGroup
                label="Bientôt"
                color="bg-dlc-warning"
                products={groupedProducts.warning}
                selectedIds={selectedIds}
                onToggle={toggleProduct}
              />
            )}
            {groupedProducts.ok.length > 0 && (
              <ProductGroup
                label="OK"
                color="bg-dlc-ok"
                products={groupedProducts.ok}
                selectedIds={selectedIds}
                onToggle={toggleProduct}
              />
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <p className="text-sm font-semibold text-gray-900 dark:text-white mb-2">
            Nombre de personnes
          </p>
          <div className="flex flex-wrap gap-2">
            {SERVINGS.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setServings(n)}
                aria-pressed={servings === n}
                className={cn(
                  'w-10 h-10 rounded-xl text-sm font-semibold transition',
                  servings === n
                    ? 'bg-brand-500 text-white'
                    : 'bg-light-input dark:bg-dark-input text-gray-700 dark:text-gray-200 hover:bg-light-hover dark:hover:bg-dark-hover',
                )}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-sm font-semibold text-gray-900 dark:text-white mb-2">
            Difficulté
          </p>
          <div className="flex flex-wrap gap-2">
            {DIFFICULTIES.map((d) => (
              <button
                key={d.value}
                type="button"
                onClick={() => setDifficulty(d.value)}
                aria-pressed={difficulty === d.value}
                className={cn(
                  'px-3 py-2 rounded-xl text-sm font-semibold transition',
                  difficulty === d.value
                    ? 'bg-brand-500 text-white'
                    : 'bg-light-input dark:bg-dark-input text-gray-700 dark:text-gray-200 hover:bg-light-hover dark:hover:bg-dark-hover',
                )}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div>
        <p className="text-sm font-semibold text-gray-900 dark:text-white mb-2">
          Régime alimentaire
        </p>
        <button
          type="button"
          onClick={() => setVegetarian((v) => !v)}
          aria-pressed={vegetarian}
          className={cn(
            'inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border-2 transition w-full sm:w-auto justify-center',
            vegetarian
              ? 'bg-brand-500 border-brand-500 text-white'
              : 'bg-light-input dark:bg-dark-input border-transparent text-gray-700 dark:text-gray-200 hover:border-brand-500',
          )}
        >
          <Leaf size={16} aria-hidden="true" />
          Végétarien
          {vegetarian && <Check size={16} aria-hidden="true" />}
        </button>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
          {vegetarian
            ? 'Pas de viande ni de poisson dans la recette générée.'
            : 'Aucune restriction (viande, poisson autorisés).'}
        </p>
      </div>

      {remaining !== null && remaining === 0 && (
        <div className="rounded-xl bg-dlc-warning/10 border border-dlc-warning/30 p-3 text-sm text-dlc-warning">
          Tu as atteint la limite gratuite ({quota.limit}/mois). Passe en Premium
          pour générer sans limite.
        </div>
      )}

      <div className="flex items-center justify-between gap-4">
        <p className="text-xs text-gray-500 dark:text-gray-400">
          {quota?.isPremium
            ? 'Premium · génération illimitée'
            : remaining !== null
              ? `${remaining} génération${remaining > 1 ? 's' : ''} restante${remaining > 1 ? 's' : ''} ce mois`
              : null}
        </p>
        <Button
          type="submit"
          icon={Sparkles}
          loading={loading}
          disabled={!canSubmit}
        >
          Générer
        </Button>
      </div>
    </form>
  )
}

function ProductGroup({ label, color, products, selectedIds, onToggle }) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <span
          className={cn('w-2 h-2 rounded-full', color)}
          aria-hidden="true"
        />
        <span className="text-xs uppercase tracking-wide font-semibold text-gray-500 dark:text-gray-400">
          {label}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        {products.map((product) => {
          const selected = selectedIds.has(product.id)
          return (
            <button
              key={product.id}
              type="button"
              onClick={() => onToggle(product.id)}
              aria-pressed={selected}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition border',
                selected
                  ? 'bg-brand-500 border-brand-500 text-white'
                  : 'bg-light-input dark:bg-dark-input border-transparent text-gray-700 dark:text-gray-200 hover:border-brand-500',
              )}
            >
              {selected && <Check size={14} aria-hidden="true" />}
              <span>{product.name}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
