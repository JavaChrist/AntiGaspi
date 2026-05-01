import { useMemo, useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import {
  CalendarDays,
  Sparkles,
  RefreshCw,
  ShoppingCart,
  Clock,
  Leaf,
  Crown,
  ChefHat,
  Lightbulb,
} from 'lucide-react'

import Button from '../components/ui/Button.jsx'
import Modal from '../components/ui/Modal.jsx'
import { useFridge } from '../hooks/useFridge.js'
import { useMealPlan, formatWeekRange } from '../hooks/useMealPlan.js'
import { cn } from '../lib/utils.js'

const DAY_LABELS_FULL = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche']

function MealCard({ meal, today }) {
  const isToday = meal.day === today
  return (
    <article
      className={cn(
        'rounded-2xl shadow-xl p-5 transition',
        isToday
          ? 'bg-brand-50 dark:bg-brand-900/20 ring-2 ring-brand-500'
          : 'bg-light-card dark:bg-dark-card'
      )}
    >
      <header className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0">
          <p
            className={cn(
              'text-xs uppercase font-semibold tracking-wider mb-1',
              isToday ? 'text-brand-600 dark:text-brand-300' : 'text-gray-500 dark:text-gray-400'
            )}
          >
            {meal.day_label || DAY_LABELS_FULL[meal.day - 1]}
            {isToday && ' · Aujourd’hui'}
          </p>
          <h3 className="font-bold text-gray-900 dark:text-white text-lg leading-tight">
            {meal.title}
          </h3>
        </div>
        {Number.isFinite(meal.prep_time_min) && meal.prep_time_min > 0 && (
          <span className="shrink-0 inline-flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400 bg-light-input dark:bg-dark-input px-2 py-1 rounded-full">
            <Clock size={12} aria-hidden="true" />
            {meal.prep_time_min} min
          </span>
        )}
      </header>

      {meal.description && (
        <p className="text-sm text-gray-600 dark:text-gray-300 mb-3 leading-relaxed">
          {meal.description}
        </p>
      )}

      <div className="space-y-2">
        {meal.ingredients_used?.length > 0 && (
          <div>
            <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-1 inline-flex items-center gap-1">
              <Leaf size={12} className="text-brand-500" aria-hidden="true" />
              Du frigo
            </p>
            <ul className="flex flex-wrap gap-1.5">
              {meal.ingredients_used.map((ing, i) => (
                <li
                  key={`u-${i}`}
                  className="text-xs px-2 py-0.5 rounded-full bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300"
                >
                  {ing}
                </li>
              ))}
            </ul>
          </div>
        )}

        {meal.ingredients_missing?.length > 0 && (
          <div>
            <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-1 inline-flex items-center gap-1">
              <ShoppingCart size={12} className="text-amber-500" aria-hidden="true" />À acheter
            </p>
            <ul className="flex flex-wrap gap-1.5">
              {meal.ingredients_missing.map((ing, i) => (
                <li
                  key={`m-${i}`}
                  className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300"
                >
                  {ing}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {meal.tip && (
        <p className="mt-3 text-xs text-gray-600 dark:text-gray-300 bg-light-input dark:bg-dark-input rounded-lg p-2 flex items-start gap-1.5">
          <Lightbulb size={14} className="text-amber-500 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{meal.tip}</span>
        </p>
      )}
    </article>
  )
}

function GenerateForm({ defaults, onSubmit, onCancel, loading, urgentCount }) {
  const [vegetarian, setVegetarian] = useState(defaults.vegetarian)
  const [servings, setServings] = useState(defaults.servings)

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit({ vegetarian, servings })
      }}
      className="space-y-4"
    >
      <div>
        <label
          htmlFor="servings-input"
          className="block text-sm font-semibold text-gray-900 dark:text-white mb-2"
        >
          Nombre de portions par repas
        </label>
        <input
          id="servings-input"
          type="number"
          min="1"
          max="12"
          value={servings}
          onChange={(e) => setServings(Math.max(1, Math.min(12, Number(e.target.value) || 2)))}
          className="w-full bg-light-input dark:bg-dark-input rounded-xl px-4 py-3 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-brand-500"
        />
      </div>

      <label className="flex items-start gap-3 p-3 rounded-xl bg-light-input dark:bg-dark-input cursor-pointer">
        <input
          type="checkbox"
          checked={vegetarian}
          onChange={(e) => setVegetarian(e.target.checked)}
          className="mt-0.5 w-4 h-4 accent-brand-500"
        />
        <div className="text-sm">
          <p className="font-semibold text-gray-900 dark:text-white">Plan 100% végétarien</p>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Sans viande ni poisson, œufs et laitages autorisés.
          </p>
        </div>
      </label>

      {urgentCount > 0 && (
        <div className="p-3 rounded-xl bg-brand-50 dark:bg-brand-900/20 text-sm text-brand-800 dark:text-brand-200 flex items-start gap-2">
          <Leaf size={16} className="text-brand-500 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            <strong>
              {urgentCount} produit{urgentCount > 1 ? 's' : ''}
            </strong>{' '}
            dans ton frigo périme bientôt — l’IA les utilisera en priorité.
          </span>
        </div>
      )}

      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onCancel} disabled={loading}>
          Annuler
        </Button>
        <Button type="submit" loading={loading} icon={Sparkles}>
          {loading ? 'Génération…' : 'Générer le plan'}
        </Button>
      </div>
    </form>
  )
}

function EmptyState({ onGenerate, hasFridgeItems }) {
  return (
    <div className="text-center py-12 px-4 rounded-2xl bg-light-card dark:bg-dark-card shadow-xl">
      <div className="mx-auto mb-4 w-20 h-20 rounded-2xl bg-brand-100 dark:bg-brand-900/30 flex items-center justify-center">
        <CalendarDays size={48} className="text-brand-500" aria-hidden="true" />
      </div>
      <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
        Pas encore de plan pour cette semaine
      </h2>
      <p className="text-gray-600 dark:text-gray-400 mb-6 max-w-md mx-auto">
        Génère 7 dîners équilibrés en quelques secondes, à partir de ce qui est déjà dans ton frigo.
        {!hasFridgeItems && ' Ajoute d’abord quelques produits pour un plan vraiment anti-gaspi.'}
      </p>
      <div className="flex flex-col sm:flex-row gap-3 justify-center">
        <Button onClick={onGenerate} icon={Sparkles}>
          Générer ma semaine
        </Button>
        {!hasFridgeItems && (
          <Link to="/add">
            <Button variant="secondary" icon={ChefHat}>
              Ajouter des produits
            </Button>
          </Link>
        )}
      </div>
    </div>
  )
}

function MealPlanSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      {Array.from({ length: 7 }).map((_, i) => (
        <div
          key={i}
          className="rounded-2xl bg-light-card dark:bg-dark-card shadow-xl p-5 animate-pulse"
        >
          <div className="h-3 w-20 bg-light-input dark:bg-dark-input rounded mb-3" />
          <div className="h-5 w-3/4 bg-light-input dark:bg-dark-input rounded mb-3" />
          <div className="h-3 w-full bg-light-input dark:bg-dark-input rounded mb-2" />
          <div className="h-3 w-2/3 bg-light-input dark:bg-dark-input rounded" />
        </div>
      ))}
    </div>
  )
}

export default function MealPlan() {
  const navigate = useNavigate()
  const { products, byStatus, householdId, loading: fridgeLoading } = useFridge()
  const { plan, weekStart, loading, generating, generate, addMissingToShoppingList } =
    useMealPlan(householdId)

  const [showForm, setShowForm] = useState(false)
  const [pushingToShopping, setPushingToShopping] = useState(false)

  // Numéro du jour ISO (1 = lundi, 7 = dimanche), pour mettre en avant aujourd'hui
  const todayIsoDay = useMemo(() => {
    const d = new Date().getDay()
    return d === 0 ? 7 : d
  }, [])

  const fridgeItemsForPrompt = useMemo(
    () =>
      (products ?? []).slice(0, 50).map((p) => ({
        name: p.name,
        days_left: typeof p.daysUntilExpiry === 'number' ? p.daysUntilExpiry : undefined,
      })),
    [products]
  )

  const handleGenerate = async ({ vegetarian, servings }) => {
    try {
      await generate({
        fridge_items: fridgeItemsForPrompt,
        vegetarian,
        servings,
      })
      setShowForm(false)
      toast.success('Ton plan de la semaine est prêt')
    } catch (err) {
      const isQuota = err?.status === 429
      toast.error(isQuota ? 'Limite gratuite atteinte' : 'Génération impossible', {
        description: err?.message || 'Réessaie dans un instant.',
        action: isQuota
          ? {
              label: 'Premium',
              onClick: () => navigate('/premium'),
            }
          : undefined,
      })
    }
  }

  const handlePushToShopping = async () => {
    setPushingToShopping(true)
    try {
      const { added } = await addMissingToShoppingList()
      if (added === 0) {
        toast.info('Rien à ajouter — tous les ingrédients sont déjà au frigo.')
      } else {
        toast.success(
          `${added} ingrédient${added > 1 ? 's' : ''} ajouté${added > 1 ? 's' : ''} à la liste de courses`,
          {
            action: {
              label: 'Voir',
              onClick: () => navigate('/shopping'),
            },
          }
        )
      }
    } catch (err) {
      toast.error('Ajout impossible', {
        description: err?.message || 'Réessaie dans un instant.',
      })
    } finally {
      setPushingToShopping(false)
    }
  }

  // useMemo pour stabiliser la référence : sinon `meals` change à chaque
  // render (nouvel array `[]` vide), ce qui invalide les useMemo dépendants.
  const meals = useMemo(() => plan?.meals ?? [], [plan])
  const hasPlan = meals.length > 0

  const totalMissing = useMemo(() => {
    if (!hasPlan) return 0
    const seen = new Set()
    for (const m of meals) {
      for (const ing of m.ingredients_missing ?? []) {
        const key = String(ing).trim().toLowerCase()
        if (key) seen.add(key)
      }
    }
    return seen.size
  }, [meals, hasPlan])

  return (
    <>
      <Helmet>
        <title>Plan de la semaine — AntiGaspi</title>
        <meta
          name="description"
          content="Plan de 7 dîners générés par IA à partir de ton frigo, avec liste de courses automatique."
        />
      </Helmet>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <header className="mb-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-widest text-brand-500 font-semibold mb-1">
              Plan de la semaine
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white">
              {hasPlan ? plan?.meals?.length + ' dîners pour la semaine' : 'Ma semaine'}
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 inline-flex items-center gap-2">
              <CalendarDays size={14} aria-hidden="true" />
              {formatWeekRange(weekStart)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasPlan && (
              <>
                <Button
                  variant="secondary"
                  icon={ShoppingCart}
                  onClick={handlePushToShopping}
                  loading={pushingToShopping}
                  disabled={totalMissing === 0}
                >
                  Ajouter aux courses
                  {totalMissing > 0 ? ` (${totalMissing})` : ''}
                </Button>
                <Button
                  variant="ghost"
                  icon={RefreshCw}
                  onClick={() => setShowForm(true)}
                  disabled={generating}
                >
                  Régénérer
                </Button>
              </>
            )}
            {!hasPlan && (
              <Button
                onClick={() => setShowForm(true)}
                disabled={fridgeLoading || generating}
                icon={Sparkles}
              >
                Générer ma semaine
              </Button>
            )}
          </div>
        </header>

        {loading || fridgeLoading ? (
          <MealPlanSkeleton />
        ) : !hasPlan ? (
          <EmptyState onGenerate={() => setShowForm(true)} hasFridgeItems={products?.length > 0} />
        ) : (
          <>
            {plan?.preferences && (
              <div className="mb-4 flex flex-wrap items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                <span className="px-2 py-1 rounded-full bg-light-input dark:bg-dark-input">
                  {plan.preferences.servings} portion
                  {plan.preferences.servings > 1 ? 's' : ''}
                </span>
                {plan.preferences.vegetarian && (
                  <span className="px-2 py-1 rounded-full bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300 inline-flex items-center gap-1">
                    <Leaf size={12} aria-hidden="true" />
                    Végétarien
                  </span>
                )}
                {plan.generated_at && (
                  <span>
                    Généré le{' '}
                    {new Date(plan.generated_at).toLocaleDateString('fr-FR', {
                      day: 'numeric',
                      month: 'long',
                    })}
                  </span>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {meals.map((meal) => (
                <MealCard key={meal.day} meal={meal} today={todayIsoDay} />
              ))}
            </div>
          </>
        )}
      </div>

      <Modal
        isOpen={showForm}
        onClose={() => !generating && setShowForm(false)}
        title={hasPlan ? 'Régénérer mon plan' : 'Générer mon plan de la semaine'}
        size="md"
      >
        <GenerateForm
          defaults={{
            vegetarian: plan?.preferences?.vegetarian ?? false,
            servings: plan?.preferences?.servings ?? 2,
          }}
          onSubmit={handleGenerate}
          onCancel={() => setShowForm(false)}
          loading={generating}
          urgentCount={byStatus?.urgent ?? 0}
        />

        {hasPlan && (
          <p className="mt-3 text-xs text-gray-500 dark:text-gray-400 inline-flex items-start gap-1">
            <Crown size={12} className="text-brand-500 shrink-0 mt-0.5" aria-hidden="true" />
            Régénérer remplace le plan actuel. Sur le plan gratuit, c’est 1 plan par mois — passe
            Premium pour générer autant que tu veux.
          </p>
        )}
      </Modal>
    </>
  )
}
