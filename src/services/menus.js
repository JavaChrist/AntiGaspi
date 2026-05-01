import { supabase } from '../lib/supabase.js'

/**
 * Service AntiGaspi — Plan de menus de la semaine.
 *
 * Wrapper d'appel à l'Edge Function `generate-meal-plan` qui génère
 * 7 dîners (Mistral) à partir des produits du frigo + préférences.
 *
 * @typedef {object} Meal
 * @property {number} day                       1=lundi, 7=dimanche
 * @property {string} day_label
 * @property {string} title
 * @property {string} [description]
 * @property {number} [prep_time_min]
 * @property {string[]} ingredients_used
 * @property {string[]} ingredients_missing
 * @property {string} [tip]
 *
 * @typedef {object} MealPlanResponse
 * @property {string} week_start                  YYYY-MM-DD (lundi)
 * @property {Meal[]} meals
 * @property {{vegetarian: boolean, servings: number}} preferences
 * @property {{used: number|null, limit: number|null, is_premium: boolean}} quota
 */

async function extractFunctionError(error) {
  const ctx = error?.context
  const status = typeof ctx?.status === 'number' ? ctx.status : undefined
  const fallbackMessage = error?.message || 'Erreur lors de la génération'

  if (!ctx) return { message: fallbackMessage, status, body: null }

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
    /* ignore */
  }

  const message = (body && typeof body === 'object' && body.error) || fallbackMessage

  return { message, status, body }
}

/**
 * Demande à l'Edge Function `generate-meal-plan` un plan de 7 dîners.
 *
 * @param {object} payload
 * @param {Array<{name: string, days_left?: number}>} payload.fridge_items
 * @param {number} [payload.servings=2]
 * @param {boolean} [payload.vegetarian=false]
 * @param {string} [payload.week_start]      YYYY-MM-DD (lundi)
 * @returns {Promise<MealPlanResponse>}
 */
export async function generateMealPlan(payload) {
  const { data, error } = await supabase.functions.invoke('generate-meal-plan', { body: payload })

  if (error) {
    const { message, status, body } = await extractFunctionError(error)

    if (import.meta.env.DEV) {
      console.warn('[generateMealPlan] edge function error', {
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

  if (!data || !Array.isArray(data.meals) || data.meals.length !== 7) {
    throw new Error('Plan invalide retourné par le serveur')
  }

  return data
}
