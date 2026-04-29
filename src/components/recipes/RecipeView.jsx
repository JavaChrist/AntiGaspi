import { ChefHat, Clock, Users, Sparkles } from 'lucide-react'
import { cn, formatDate } from '../../lib/utils.js'
import MarkdownView from './MarkdownView.jsx'

const DIFFICULTY_LABEL = {
  easy: 'Facile',
  medium: 'Intermédiaire',
  hard: 'Avancée',
}

const DIFFICULTY_COLOR = {
  easy: 'bg-dlc-ok/20 text-dlc-ok',
  medium: 'bg-dlc-warning/20 text-dlc-warning',
  hard: 'bg-dlc-urgent/20 text-dlc-urgent',
}

function Badge({ icon: Icon, children, className }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold',
        'bg-light-input dark:bg-dark-input text-gray-700 dark:text-gray-200',
        className,
      )}
    >
      {Icon && <Icon size={14} aria-hidden="true" />}
      {children}
    </span>
  )
}

/**
 * Vue détaillée d'une recette (générée ou sauvegardée).
 *
 * Props :
 *  - recipe : objet { title, description?, prep_time_min?, servings?, difficulty?,
 *                     ingredients_used: string[], content_md, created_at? }
 *  - actions : ReactNode optionnel rendu en bas (boutons Save / Delete / etc.)
 *  - showCreatedAt : booléen (utile en historique)
 */
export default function RecipeView({ recipe, actions, showCreatedAt = false }) {
  if (!recipe) return null

  const ingredients = Array.isArray(recipe.ingredients_used)
    ? recipe.ingredients_used
    : []

  return (
    <article className="space-y-5">
      <header className="space-y-3">
        <div className="flex items-start gap-3">
          <div
            className="w-12 h-12 rounded-2xl bg-brand-100 dark:bg-brand-900/30 flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <ChefHat size={24} className="text-brand-500" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white leading-tight">
              {recipe.title}
            </h2>
            {recipe.description && (
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                {recipe.description}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {recipe.prep_time_min ? (
            <Badge icon={Clock}>
              {recipe.prep_time_min}&nbsp;min
            </Badge>
          ) : null}
          {recipe.servings ? (
            <Badge icon={Users}>
              {recipe.servings} pers.
            </Badge>
          ) : null}
          {recipe.difficulty ? (
            <Badge
              icon={Sparkles}
              className={DIFFICULTY_COLOR[recipe.difficulty]}
            >
              {DIFFICULTY_LABEL[recipe.difficulty] || recipe.difficulty}
            </Badge>
          ) : null}
          {showCreatedAt && recipe.created_at && (
            <Badge>{formatDate(recipe.created_at)}</Badge>
          )}
        </div>

        {ingredients.length > 0 && (
          <div className="rounded-2xl bg-brand-50 dark:bg-brand-900/20 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-700 dark:text-brand-300 mb-2">
              Ingrédients utilisés du frigo
            </p>
            <div className="flex flex-wrap gap-1.5">
              {ingredients.map((ing) => (
                <span
                  key={ing}
                  className="px-2.5 py-1 rounded-lg bg-white/70 dark:bg-dark-card/70 text-xs text-gray-700 dark:text-gray-200 font-medium"
                >
                  {ing}
                </span>
              ))}
            </div>
          </div>
        )}
      </header>

      <MarkdownView source={recipe.content_md} />

      {actions && <div className="pt-2 flex flex-wrap gap-3">{actions}</div>}
    </article>
  )
}
