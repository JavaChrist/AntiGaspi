/**
 * Plausible Analytics — wrapper léger, RGPD-friendly.
 *
 * Le script Plausible est chargé directement dans `index.html`
 * (snippet officiel fourni par plausible.io, avec token unique au site).
 * Il pose lui-même le stub `window.plausible` et détecte nativement les
 * navigations SPA (History API) → pas de pageview manuel à gérer.
 *
 * Plausible ignore automatiquement les hits depuis `localhost`, donc le
 * tracking reste muet en dev sans configuration supplémentaire.
 *
 * Ce fichier ne fait plus que :
 *  - exposer un helper `trackEvent(name, props)` pour les events custom
 *  - centraliser le catalogue `Events` (évite les fautes de frappe)
 */

/**
 * Track un event personnalisé.
 *
 * @param {string} name  Nom de l'event (ex: 'recipe_generated')
 * @param {object} [props]  Propriétés custom (clés/valeurs short strings)
 *
 * Exemple :
 *   trackEvent('recipe_generated', { vegetarian: 'yes', servings: 4 })
 */
export function trackEvent(name, props) {
  if (typeof window === 'undefined') return
  if (typeof window.plausible !== 'function') return
  if (!name) return
  try {
    window.plausible(name, props ? { props } : undefined)
  } catch {
    /* fail silently */
  }
}

/**
 * Catalogue des events métier suivis par AntiGaspi.
 * Centralisé ici pour éviter les fautes de frappe et faciliter la revue.
 */
export const Events = {
  Signup: 'signup',
  Login: 'login',
  ProductAdded: 'product_added',
  ProductConsumed: 'product_consumed',
  ProductDisposed: 'product_disposed',
  RecipeGenerated: 'recipe_generated',
  RecipeFavorited: 'recipe_favorited',
  ReceiptScanned: 'receipt_scanned',
  ReceiptItemsImported: 'receipt_items_imported',
  MealPlanGenerated: 'meal_plan_generated',
  MealPlanShoppingAdded: 'meal_plan_shopping_added',
  ShoppingItemAdded: 'shopping_item_added',
  PremiumStarted: 'premium_started',
  PremiumActivated: 'premium_activated',
  PremiumCanceled: 'premium_canceled',
  HouseholdInvited: 'household_invited',
  HouseholdJoined: 'household_joined',
  DataExported: 'data_exported',
  AccountDeleted: 'account_deleted',
  ReferralShared: 'referral_shared',
  ReferralLinkCopied: 'referral_link_copied',
  ReferralCodeApplied: 'referral_code_applied',
}
