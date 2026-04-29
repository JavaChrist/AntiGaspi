import { ChefHat, Clock, Users, Star, Trash2 } from 'lucide-react'
import { cn, formatDate } from '../../lib/utils.js'

/**
 * Carte d'une recette dans l'historique.
 *
 * Props :
 *  - recipe       : ligne de la table recipes
 *  - onOpen       : callback (ouvre la vue détaillée)
 *  - onToggleFav  : callback (id, !isFavorite)
 *  - onDelete     : callback (recipe)
 */
export default function RecipeCard({ recipe, onOpen, onToggleFav, onDelete }) {
  const ingredients = Array.isArray(recipe.ingredients_used)
    ? recipe.ingredients_used
    : []

  const handleFavClick = (e) => {
    e.stopPropagation()
    if (onToggleFav) onToggleFav(recipe.id, !recipe.is_favorite)
  }

  const handleDeleteClick = (e) => {
    e.stopPropagation()
    if (onDelete) onDelete(recipe)
  }

  const handleKey = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      if (onOpen) onOpen(recipe)
    }
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onOpen?.(recipe)}
      onKeyDown={handleKey}
      className={cn(
        'group relative text-left w-full rounded-2xl p-4 shadow-xl cursor-pointer',
        'bg-light-card dark:bg-dark-card',
        'transition-all duration-200 hover:scale-[1.02] hover:shadow-2xl',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
      )}
    >
      <div className="flex items-start gap-3">
        <div
          className="w-12 h-12 rounded-xl bg-brand-100 dark:bg-brand-900/30 flex items-center justify-center shrink-0"
          aria-hidden="true"
        >
          <ChefHat size={22} className="text-brand-500" />
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-gray-900 dark:text-white truncate pr-12">
            {recipe.title}
          </h3>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-gray-500 dark:text-gray-400">
            {recipe.prep_time_min ? (
              <span className="inline-flex items-center gap-1">
                <Clock size={12} aria-hidden="true" />
                {recipe.prep_time_min}&nbsp;min
              </span>
            ) : null}
            {recipe.servings ? (
              <span className="inline-flex items-center gap-1">
                <Users size={12} aria-hidden="true" />
                {recipe.servings} pers.
              </span>
            ) : null}
            {recipe.created_at && (
              <span className="truncate">
                {formatDate(recipe.created_at, { year: undefined })}
              </span>
            )}
          </div>

          {ingredients.length > 0 && (
            <p className="mt-2 text-xs text-gray-600 dark:text-gray-400 line-clamp-2">
              {ingredients.join(' · ')}
            </p>
          )}
        </div>
      </div>

      <div className="absolute top-3 right-3 flex items-center gap-1">
        <button
          type="button"
          onClick={handleFavClick}
          aria-label={recipe.is_favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
          aria-pressed={!!recipe.is_favorite}
          className={cn(
            'p-2 rounded-xl transition',
            recipe.is_favorite
              ? 'text-amber-500 hover:bg-amber-100 dark:hover:bg-amber-900/30'
              : 'text-gray-400 hover:text-amber-500 hover:bg-light-hover dark:hover:bg-dark-hover',
          )}
        >
          <Star
            size={18}
            className={recipe.is_favorite ? 'fill-current' : ''}
          />
        </button>
        {onDelete && (
          <button
            type="button"
            onClick={handleDeleteClick}
            aria-label="Supprimer la recette"
            className="p-2 rounded-xl text-gray-400 hover:text-red-500 hover:bg-light-hover dark:hover:bg-dark-hover transition opacity-0 group-hover:opacity-100 focus:opacity-100"
          >
            <Trash2 size={18} />
          </button>
        )}
      </div>
    </div>
  )
}
