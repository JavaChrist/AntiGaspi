import { useEffect, useMemo, useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { Link, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import {
  ChefHat,
  Sparkles,
  Save,
  RotateCcw,
  Trash2,
  Star,
  Plus,
  AlertTriangle,
  Crown,
  ShoppingCart,
} from 'lucide-react'

import Button from '../components/ui/Button.jsx'
import Modal from '../components/ui/Modal.jsx'
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx'
import RecipeView from '../components/recipes/RecipeView.jsx'
import RecipeCard from '../components/recipes/RecipeCard.jsx'
import GenerateRecipeForm from '../components/recipes/GenerateRecipeForm.jsx'

import { useAuth } from '../contexts/AuthContext.jsx'
import { useFridge } from '../hooks/useFridge.js'
import { useRecipes } from '../hooks/useRecipes.js'
import { useShoppingList } from '../hooks/useShoppingList.js'
import { extractRecipeIngredients } from '../services/recipes.js'
import { cn } from '../lib/utils.js'

function QuotaBadge({ quota }) {
  if (quota.isPremium) {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
        <Crown size={14} aria-hidden="true" />
        Premium · illimité
      </span>
    )
  }
  const remaining = Math.max(0, quota.limit - quota.used)
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold',
        remaining === 0
          ? 'bg-dlc-urgent/15 text-dlc-urgent'
          : 'bg-light-input dark:bg-dark-input text-gray-700 dark:text-gray-200',
      )}
    >
      <Sparkles size={14} aria-hidden="true" />
      {quota.used}/{quota.limit} ce mois
    </span>
  )
}

function HistorySkeleton() {
  return (
    <div
      role="status"
      aria-label="Chargement de l'historique"
      className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
    >
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          aria-hidden="true"
          className="rounded-2xl bg-light-card dark:bg-dark-card shadow-xl p-4 animate-pulse"
        >
          <div className="flex items-start gap-3">
            <div className="w-12 h-12 rounded-xl bg-light-input dark:bg-dark-input shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="h-4 rounded bg-light-input dark:bg-dark-input w-3/4" />
              <div className="h-3 rounded bg-light-input dark:bg-dark-input w-1/2" />
              <div className="h-3 rounded bg-light-input dark:bg-dark-input w-2/3" />
            </div>
          </div>
        </div>
      ))}
      <span className="sr-only">Chargement…</span>
    </div>
  )
}

function EmptyState({ onGenerate }) {
  return (
    <div className="text-center py-12 px-4 rounded-2xl bg-light-card dark:bg-dark-card shadow-xl">
      <div className="mx-auto mb-4 w-20 h-20 rounded-2xl bg-brand-100 dark:bg-brand-900/30 flex items-center justify-center">
        <ChefHat size={48} className="text-brand-500" aria-hidden="true" />
      </div>
      <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
        Pas encore de recettes
      </h2>
      <p className="text-gray-600 dark:text-gray-400 mb-6 max-w-sm mx-auto">
        Génère ta première recette IA à partir des produits de ton frigo qui
        périment.
      </p>
      <Button onClick={onGenerate} icon={Sparkles}>
        Générer une recette
      </Button>
    </div>
  )
}

function NoFridgeState() {
  return (
    <div className="text-center py-12 px-4 rounded-2xl bg-light-card dark:bg-dark-card shadow-xl">
      <div className="mx-auto mb-4 w-20 h-20 rounded-2xl bg-brand-100 dark:bg-brand-900/30 flex items-center justify-center">
        <Plus size={48} className="text-brand-500" aria-hidden="true" />
      </div>
      <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
        Ton frigo est vide
      </h2>
      <p className="text-gray-600 dark:text-gray-400 mb-6 max-w-sm mx-auto">
        Ajoute au moins 2 produits pour générer une recette adaptée à ce que tu
        as déjà chez toi.
      </p>
      <Link to="/add">
        <Button icon={Plus}>Ajouter un produit</Button>
      </Link>
    </div>
  )
}

export default function Recipes() {
  const { isAuthenticated, loading: authLoading } = useAuth()
  const {
    products,
    householdId,
    loading: fridgeLoading,
  } = useFridge()
  const {
    recipes,
    quota,
    loading: recipesLoading,
    generate,
    save,
    favorite,
    remove,
  } = useRecipes()
  const { addItems: addShoppingItems } = useShoppingList()

  const [searchParams, setSearchParams] = useSearchParams()
  const autoOpen = searchParams.get('auto') === '1'

  const [filter, setFilter] = useState('all')
  const [generateOpen, setGenerateOpen] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [generated, setGenerated] = useState(null)
  const [generatedSaved, setGeneratedSaved] = useState(false)
  const [savingGenerated, setSavingGenerated] = useState(false)
  const [openedRecipe, setOpenedRecipe] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [removing, setRemoving] = useState(false)

  // Pré-sélectionne les produits qui périment (urgent + warning) au moment d'ouvrir le form.
  const defaultSelectedIds = useMemo(() => {
    return products
      .filter((p) => p.dlcStatus === 'urgent' || p.dlcStatus === 'warning')
      .map((p) => p.id)
  }, [products])

  // Ouverture automatique depuis le dashboard via /recipes?auto=1
  useEffect(() => {
    if (autoOpen && !generateOpen && products.length >= 2) {
      setGenerateOpen(true)
      const next = new URLSearchParams(searchParams)
      next.delete('auto')
      setSearchParams(next, { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpen, products.length])

  const filteredRecipes = useMemo(() => {
    if (filter === 'favorites') return recipes.filter((r) => r.is_favorite)
    return recipes
  }, [recipes, filter])

  const handleGenerate = async ({
    ingredients,
    servings,
    difficulty,
    vegetarian,
  }) => {
    setGenerating(true)
    try {
      const recipe = await generate({
        ingredients,
        servings,
        difficulty,
        vegetarian,
      })
      setGenerated(recipe)
      setGeneratedSaved(false)
      setGenerateOpen(false)
      toast.success('Recette générée !')
    } catch (err) {
      const status = err?.status
      let title = err?.message || 'Erreur lors de la génération'
      let description

      if (status === 401) {
        title = 'Session expirée'
        description = 'Reconnecte-toi pour continuer.'
      } else if (status === 429) {
        description = 'Limite mensuelle atteinte. Passe en Premium pour générer sans limite.'
      } else if (status === 502) {
        description = "Mistral est momentanément indisponible. Réessaie dans un instant."
      } else if (status === 500) {
        description = "Erreur serveur. Vérifie que la clé Mistral est bien configurée côté Supabase."
      }

      toast.error(title, { description, duration: 8000 })
    } finally {
      setGenerating(false)
    }
  }

  const handleSaveGenerated = async () => {
    if (!generated) return
    setSavingGenerated(true)
    try {
      await save(generated, householdId)
      setGeneratedSaved(true)
      toast.success('Recette sauvegardée dans ton historique')
    } catch (err) {
      toast.error('Impossible de sauvegarder', {
        description: err?.message,
      })
    } finally {
      setSavingGenerated(false)
    }
  }

  const handleToggleFavorite = async (id, isFav) => {
    try {
      await favorite(id, isFav)
    } catch (err) {
      toast.error('Impossible de mettre à jour les favoris', {
        description: err?.message,
      })
    }
  }

  const handleAddToShoppingList = async (recipe) => {
    const ingredients = extractRecipeIngredients(recipe)
    if (ingredients.length === 0) {
      toast.warning('Aucun ingrédient à ajouter')
      return
    }
    try {
      const inserted = await addShoppingItems(
        ingredients.map((name) => ({ name })),
      )
      toast.success(
        `${inserted.length} ingrédient${inserted.length > 1 ? 's ajoutés' : ' ajouté'} à la liste de courses`,
        {
          action: {
            label: 'Voir la liste',
            onClick: () => {
              window.location.href = '/shopping'
            },
          },
        },
      )
    } catch (err) {
      toast.error("Impossible d'ajouter à la liste", {
        description: err?.message,
      })
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setRemoving(true)
    try {
      await remove(deleteTarget.id)
      if (openedRecipe?.id === deleteTarget.id) setOpenedRecipe(null)
      toast.success('Recette supprimée')
      setDeleteTarget(null)
    } catch (err) {
      toast.error('Impossible de supprimer', { description: err?.message })
    } finally {
      setRemoving(false)
    }
  }

  if (!authLoading && !isAuthenticated) {
    return (
      <>
        <Helmet>
          <title>Recettes IA — AntiGaspi</title>
        </Helmet>
        <div className="max-w-3xl mx-auto px-4 py-16 text-center">
          <Sparkles className="text-brand-500 mx-auto mb-4" size={64} />
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-4">
            Connecte-toi pour générer des recettes
          </h1>
          <Link to="/login">
            <Button>Se connecter</Button>
          </Link>
        </div>
      </>
    )
  }

  const showFridgeEmpty =
    !fridgeLoading && products.length < 2 && recipes.length === 0
  const showHistorySkeletons = recipesLoading
  const remainingQuota = quota.isPremium
    ? Infinity
    : Math.max(0, quota.limit - quota.used)
  const canGenerate = products.length >= 2 && remainingQuota > 0

  return (
    <>
      <Helmet>
        <title>Recettes IA — AntiGaspi</title>
        <meta
          name="description"
          content="Génère des recettes avec ce qui périme dans ton frigo grâce à l'IA Mistral."
        />
      </Helmet>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
          <div className="min-w-0">
            <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white mb-1 flex items-center gap-2">
              <ChefHat className="text-brand-500" size={32} aria-hidden="true" />
              Recettes IA
            </h1>
            <p className="text-gray-600 dark:text-gray-400">
              Donne une seconde vie à ce qui périme. Mistral cuisine pour toi.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <QuotaBadge quota={quota} />
            <Button
              icon={Sparkles}
              onClick={() => setGenerateOpen(true)}
              disabled={!canGenerate}
            >
              Générer
            </Button>
          </div>
        </header>

        {!canGenerate && remainingQuota === 0 && (
          <div className="mb-8 rounded-2xl bg-dlc-warning/10 border border-dlc-warning/30 p-4 flex items-start gap-3">
            <AlertTriangle
              size={20}
              className="text-dlc-warning shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="text-sm text-gray-700 dark:text-gray-200">
              <p className="font-semibold">Limite gratuite atteinte</p>
              <p className="mt-1">
                Tu as utilisé tes {quota.limit} générations gratuites de ce mois.
                Passe en Premium pour générer sans limite.
              </p>
            </div>
          </div>
        )}

        {generated && (
          <section
            aria-label="Recette générée"
            className="mb-10 rounded-2xl bg-light-card dark:bg-dark-card shadow-xl p-5 sm:p-6 ring-2 ring-brand-500/40"
          >
            <RecipeView
              recipe={generated}
              actions={
                <>
                  {!generatedSaved && (
                    <Button
                      icon={Save}
                      onClick={handleSaveGenerated}
                      loading={savingGenerated}
                    >
                      Sauvegarder
                    </Button>
                  )}
                  {generatedSaved && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold text-brand-600 bg-brand-100 dark:bg-brand-900/30 dark:text-brand-300">
                      <Save size={16} />
                      Sauvegardée
                    </span>
                  )}
                  <Button
                    variant="secondary"
                    icon={ShoppingCart}
                    onClick={() => handleAddToShoppingList(generated)}
                  >
                    Ajouter à la liste
                  </Button>
                  <Button
                    variant="secondary"
                    icon={RotateCcw}
                    onClick={() => {
                      setGenerated(null)
                      setGeneratedSaved(false)
                      setGenerateOpen(true)
                    }}
                  >
                    Refaire
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setGenerated(null)
                      setGeneratedSaved(false)
                    }}
                  >
                    Fermer
                  </Button>
                </>
              }
            />
          </section>
        )}

        <section aria-label="Historique des recettes">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
              Mes recettes
            </h2>
            <div className="inline-flex p-1 bg-light-input dark:bg-dark-input rounded-xl">
              <button
                type="button"
                onClick={() => setFilter('all')}
                aria-pressed={filter === 'all'}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-sm font-semibold transition',
                  filter === 'all'
                    ? 'bg-light-card dark:bg-dark-card text-brand-500 shadow-sm'
                    : 'text-gray-600 dark:text-gray-300',
                )}
              >
                Tout
              </button>
              <button
                type="button"
                onClick={() => setFilter('favorites')}
                aria-pressed={filter === 'favorites'}
                className={cn(
                  'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold transition',
                  filter === 'favorites'
                    ? 'bg-light-card dark:bg-dark-card text-amber-500 shadow-sm'
                    : 'text-gray-600 dark:text-gray-300',
                )}
              >
                <Star
                  size={14}
                  className={filter === 'favorites' ? 'fill-current' : ''}
                />
                Favoris
              </button>
            </div>
          </div>

          {showHistorySkeletons ? (
            <HistorySkeleton />
          ) : showFridgeEmpty ? (
            <NoFridgeState />
          ) : recipes.length === 0 ? (
            <EmptyState onGenerate={() => setGenerateOpen(true)} />
          ) : filteredRecipes.length === 0 ? (
            <div className="text-center py-10 rounded-2xl bg-light-card dark:bg-dark-card shadow-xl">
              <Star
                className="text-gray-400 mx-auto mb-2"
                size={36}
                aria-hidden="true"
              />
              <p className="text-gray-600 dark:text-gray-400">
                Aucune recette en favori pour l'instant.
              </p>
            </div>
          ) : (
            <div
              className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
              role="list"
              aria-label={`${filteredRecipes.length} recette${filteredRecipes.length > 1 ? 's' : ''}`}
            >
              {filteredRecipes.map((recipe) => (
                <div role="listitem" key={recipe.id}>
                  <RecipeCard
                    recipe={recipe}
                    onOpen={setOpenedRecipe}
                    onToggleFav={handleToggleFavorite}
                    onDelete={setDeleteTarget}
                  />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <Modal
        isOpen={generateOpen}
        onClose={() => !generating && setGenerateOpen(false)}
        title="Générer une recette"
        size="lg"
        closable={!generating}
      >
        <GenerateRecipeForm
          availableProducts={products}
          defaultSelectedIds={defaultSelectedIds}
          quota={quota}
          loading={generating}
          onSubmit={handleGenerate}
        />
      </Modal>

      <Modal
        isOpen={!!openedRecipe}
        onClose={() => setOpenedRecipe(null)}
        title={null}
        size="xl"
      >
        {openedRecipe && (
          <RecipeView
            recipe={openedRecipe}
            showCreatedAt
            actions={
              <>
                <Button
                  variant="secondary"
                  icon={ShoppingCart}
                  onClick={() => handleAddToShoppingList(openedRecipe)}
                >
                  Ajouter à la liste
                </Button>
                <Button
                  variant="secondary"
                  icon={Star}
                  onClick={() =>
                    handleToggleFavorite(openedRecipe.id, !openedRecipe.is_favorite)
                  }
                >
                  {openedRecipe.is_favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                </Button>
                <Button
                  variant="danger"
                  icon={Trash2}
                  onClick={() => setDeleteTarget(openedRecipe)}
                >
                  Supprimer
                </Button>
              </>
            }
          />
        )}
      </Modal>

      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => !removing && setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Supprimer la recette ?"
        message={`« ${deleteTarget?.title || ''} » sera définitivement supprimée de ton historique.`}
        confirmText="Supprimer"
        variant="danger"
        loading={removing}
      />
    </>
  )
}
