import { supabase } from '../lib/supabase.js'

/**
 * Extrait la liste des ingrédients d'une recette.
 *
 * Préfère `recipe.raw.ingredients` (présent uniquement pour les recettes
 * fraîchement générées par Mistral, contient quantités complètes).
 * Fallback : parse la section `## Ingrédients` du markdown.
 *
 * @param {object} recipe
 * @returns {string[]}
 */
export function extractRecipeIngredients(recipe) {
  if (!recipe) return []

  const fromRaw = recipe.raw?.ingredients
  if (Array.isArray(fromRaw) && fromRaw.length > 0) {
    return fromRaw.filter((s) => typeof s === 'string' && s.trim().length > 0)
  }

  const md = recipe.content_md
  if (typeof md !== 'string') return []

  const lines = md.split('\n')
  const ingredients = []
  let inIngredientsSection = false

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (/^##\s+Ingr[ée]dients/i.test(line)) {
      inIngredientsSection = true
      continue
    }
    if (inIngredientsSection && /^##\s+/.test(line)) {
      break // section suivante atteinte
    }
    if (inIngredientsSection) {
      const m = /^[-*]\s+(.+)$/.exec(line)
      if (m) ingredients.push(m[1].trim())
    }
  }

  if (ingredients.length > 0) return ingredients

  // Dernier fallback : ingredients_used (les noms simples du frigo cochés)
  const used = recipe.ingredients_used
  if (Array.isArray(used)) return used
  return []
}

/**
 * Service AntiGaspi — recettes IA.
 *
 * - generateRecipe(...)  : invoque l'Edge Function generate-recipes (Mistral)
 * - saveRecipe(...)      : INSERT dans la table recipes
 * - listRecipes(...)     : SELECT historique trié par date desc
 * - toggleFavorite(...)  : UPDATE is_favorite
 * - deleteRecipe(...)    : DELETE
 *
 * Toutes les opérations DB respectent la RLS (auth.uid() = user_id).
 */

/**
 * Réponse de l'Edge Function generate-recipes.
 *
 * @typedef {object} GeneratedRecipe
 * @property {string} title
 * @property {string|null} description
 * @property {number|null} prep_time_min
 * @property {number|null} servings
 * @property {'easy'|'medium'|'hard'|null} difficulty
 * @property {string[]} ingredients_used
 * @property {string} content_md
 * @property {object} raw                 - Recette brute (titre, ingrédients, étapes…)
 * @property {object} quota
 * @property {number|null} quota.used
 * @property {number|null} quota.limit
 * @property {boolean} quota.is_premium
 */

/**
 * Tente d'extraire le détail d'erreur structuré renvoyé par l'Edge Function.
 * Le SDK Supabase masque les statuts non-2xx derrière un message générique
 * ("Edge Function returned a non-2xx status code"), alors qu'on a en fait
 * un body JSON `{ error: "...", quota?: {...} }`.
 *
 * On essaie successivement :
 *   1. error.context.json()      (Response Web standard)
 *   2. error.context.text()      (fallback si déjà consommé / non-JSON)
 *   3. error.context.clone()...  (au cas où le body est verrouillé)
 *
 * @param {any} error
 * @returns {Promise<{ message: string, status: number|undefined, body: any }>}
 */
async function extractFunctionError(error) {
  const ctx = error?.context
  const status = typeof ctx?.status === 'number' ? ctx.status : undefined
  const fallbackMessage = error?.message || 'Erreur de génération'

  if (!ctx) {
    return { message: fallbackMessage, status, body: null }
  }

  // Si le body est encore lisible, tente JSON puis texte
  const tryParse = async (response) => {
    try {
      return await response.json()
    } catch {
      try {
        const txt = await response.text()
        return txt ? { error: txt } : null
      } catch {
        return null
      }
    }
  }

  let body = null
  try {
    if (typeof ctx.clone === 'function') {
      body = await tryParse(ctx.clone())
    } else if (typeof ctx.json === 'function') {
      body = await tryParse(ctx)
    }
  } catch {
    // ignore
  }

  const message =
    (body && typeof body === 'object' && body.error) ||
    fallbackMessage

  return { message, status, body }
}

/**
 * Génère une recette via l'Edge Function Mistral.
 *
 * @param {object} params
 * @param {string[]} params.ingredients      - Au moins 2, max 20
 * @param {number}   [params.servings]       - 1..12
 * @param {'easy'|'medium'|'hard'} [params.difficulty]
 * @param {boolean}  [params.vegetarian]     - Si true, recette sans viande ni poisson
 * @returns {Promise<GeneratedRecipe>}
 */
export async function generateRecipe({
  ingredients,
  servings,
  difficulty,
  vegetarian,
}) {
  if (!Array.isArray(ingredients) || ingredients.length < 2) {
    throw new Error('Il faut au moins 2 ingrédients pour générer une recette')
  }

  const { data, error } = await supabase.functions.invoke('generate-recipes', {
    body: { ingredients, servings, difficulty, vegetarian },
  })

  if (error) {
    const { message, status, body } = await extractFunctionError(error)

    if (import.meta.env.DEV) {
      console.warn('[generateRecipe] edge function error', {
        status,
        message,
        body,
      })
    }

    const wrapped = new Error(message)
    wrapped.status = status
    if (body?.quota) wrapped.quota = body.quota
    wrapped.cause = error
    throw wrapped
  }

  if (!data || !data.title || !data.content_md) {
    throw new Error("Réponse inattendue du serveur de recettes")
  }

  return /** @type {GeneratedRecipe} */ (data)
}

/**
 * Sauvegarde une recette générée dans la table recipes.
 *
 * @param {object} params
 * @param {string} params.userId
 * @param {string} [params.householdId]
 * @param {GeneratedRecipe} params.recipe
 * @returns {Promise<object>} La ligne insérée
 */
export async function saveRecipe({ userId, householdId, recipe }) {
  if (!userId) throw new Error('userId requis pour sauvegarder une recette')
  if (!recipe?.title || !recipe?.content_md) {
    throw new Error('Recette incomplète (title / content_md manquant)')
  }

  const payload = {
    user_id: userId,
    household_id: householdId ?? null,
    title: recipe.title,
    ingredients_used: recipe.ingredients_used ?? [],
    content_md: recipe.content_md,
    prep_time_min: recipe.prep_time_min ?? null,
    servings: recipe.servings ?? null,
    is_favorite: false,
  }

  const { data, error } = await supabase
    .from('recipes')
    .insert(payload)
    .select()
    .single()

  if (error) throw error
  return data
}

/**
 * Liste l'historique des recettes du user (RLS = auth.uid() = user_id ou membre du household).
 *
 * @param {object} [params]
 * @param {boolean} [params.favoritesOnly]
 * @param {number}  [params.limit=50]
 * @returns {Promise<object[]>}
 */
export async function listRecipes({ favoritesOnly = false, limit = 50 } = {}) {
  let query = supabase
    .from('recipes')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit)

  if (favoritesOnly) {
    query = query.eq('is_favorite', true)
  }

  const { data, error } = await query
  if (error) throw error
  return data ?? []
}

/**
 * Toggle favori d'une recette.
 *
 * @param {string} recipeId
 * @param {boolean} isFavorite
 * @returns {Promise<object>}
 */
export async function toggleFavorite(recipeId, isFavorite) {
  if (!recipeId) throw new Error('recipeId requis')

  const { data, error } = await supabase
    .from('recipes')
    .update({ is_favorite: !!isFavorite })
    .eq('id', recipeId)
    .select()
    .single()

  if (error) throw error
  return data
}

/**
 * Supprime une recette.
 *
 * @param {string} recipeId
 */
export async function deleteRecipe(recipeId) {
  if (!recipeId) throw new Error('recipeId requis')

  const { error } = await supabase.from('recipes').delete().eq('id', recipeId)
  if (error) throw error
}

/**
 * Lit le quota mensuel de l'utilisateur courant.
 * Pratique pour afficher "X / 5 recettes utilisées ce mois" avant de générer.
 *
 * @param {string} userId
 * @returns {Promise<{ used: number, limit: number, isPremium: boolean }>}
 */
export async function fetchUsageQuota(userId) {
  if (!userId) throw new Error('userId requis')

  // Premier jour du mois en UTC, format YYYY-MM-DD
  const now = new Date()
  const periodMonth = `${now.getUTCFullYear()}-${String(
    now.getUTCMonth() + 1,
  ).padStart(2, '0')}-01`

  const [{ data: quota }, { data: sub }] = await Promise.all([
    supabase
      .from('usage_quotas')
      .select('recipes_generated')
      .eq('user_id', userId)
      .eq('period_month', periodMonth)
      .maybeSingle(),
    supabase
      .from('subscriptions')
      .select('status, valid_until')
      .eq('user_id', userId)
      .eq('status', 'active')
      .maybeSingle(),
  ])

  const isPremium =
    !!sub && (!sub.valid_until || new Date(sub.valid_until) > now)

  return {
    used: quota?.recipes_generated ?? 0,
    limit: 5,
    isPremium,
  }
}
