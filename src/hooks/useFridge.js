import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { useAuth } from '../contexts/AuthContext.jsx'
import { trackEvent, Events } from '../lib/analytics.js'

/**
 * Hook de gestion du frigo AntiGaspi.
 *
 * - Récupère le premier household auquel appartient l'utilisateur courant
 *   (pour le MVP : 1 household par user, créé automatiquement à l'inscription).
 * - Liste les produits triés par DLC croissante (les plus urgents d'abord).
 * - Décore chaque produit avec daysUntilExpiry, dlcStatus, dlcColorClass.
 * - Expose des CRUD (add / update / remove) + refresh manuel.
 * - S'abonne au realtime Supabase pour le mode famille (premium).
 * - Calcule l'état du quota Free (30 produits) basé sur le statut Premium
 *   de l'owner du household actif.
 *
 * @returns {{
 *   householdId: string|null,
 *   products: Array<object>,
 *   byStatus: { urgent: number, warning: number, ok: number },
 *   productsCount: number,
 *   productsLimit: number,
 *   isAtLimit: boolean,
 *   isOwnerPremium: boolean,
 *   loading: boolean,
 *   error: Error|null,
 *   addProduct: (data: object) => Promise<object>,
 *   updateProduct: (id: string, data: object) => Promise<object>,
 *   removeProduct: (id: string) => Promise<void>,
 *   refresh: () => Promise<void>,
 * }}
 */

export const FREE_PRODUCTS_LIMIT = 30

const MS_PER_DAY = 1000 * 60 * 60 * 24

const DLC_COLOR_CLASSES = {
  urgent: 'bg-dlc-urgent text-white',
  warning: 'bg-dlc-warning text-white',
  ok: 'bg-dlc-ok text-white',
}

/**
 * Convertit n'importe quoi (PostgrestError Supabase, string, etc.)
 * en Error avec un message lisible.
 * @param {unknown} err
 * @returns {Error}
 */
function toError(err) {
  if (err instanceof Error) return err
  if (err && typeof err === 'object') {
    const message =
      err.message ||
      err.error_description ||
      err.error ||
      err.details ||
      err.hint ||
      'Erreur inconnue'
    const wrapped = new Error(message)
    wrapped.cause = err
    if (err.code) wrapped.code = err.code
    return wrapped
  }
  return new Error(String(err))
}

// Champs autorisés en update (whitelist côté client, RLS côté serveur)
const UPDATABLE_FIELDS = [
  'name',
  'barcode',
  'brand',
  'category',
  'quantity',
  'unit',
  'expiry_date',
  'opened_date',
  'image_url',
  'nutriscore',
  'notes',
  'weight_g',
  'price_eur',
]

// Valeurs par défaut pour les statistiques anti-gaspi quand l'utilisateur
// n'a rien renseigné. Volontairement modestes : 250 g et 2,50 €
// = équivalent d'un yaourt / d'une portion de fruits.
export const DEFAULT_WEIGHT_G = 250
export const DEFAULT_PRICE_EUR = 2.5

/**
 * Nombre de jours entre aujourd'hui et la DLC (négatif si dépassée)
 * @param {string|null} expiryDate
 * @returns {number|null}
 */
function getDaysUntilExpiry(expiryDate) {
  if (!expiryDate) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const expiry = new Date(expiryDate)
  if (Number.isNaN(expiry.getTime())) return null
  expiry.setHours(0, 0, 0, 0)
  return Math.round((expiry.getTime() - today.getTime()) / MS_PER_DAY)
}

/**
 * Statut DLC selon les seuils définis dans .cursorrules
 * @param {number|null} daysLeft
 * @returns {'urgent'|'warning'|'ok'}
 */
function getDlcStatus(daysLeft) {
  if (daysLeft === null) return 'ok'
  if (daysLeft <= 1) return 'urgent'
  if (daysLeft <= 3) return 'warning'
  return 'ok'
}

function decorateProduct(product) {
  const daysUntilExpiry = getDaysUntilExpiry(product.expiry_date)
  const dlcStatus = getDlcStatus(daysUntilExpiry)
  return {
    ...product,
    daysUntilExpiry,
    dlcStatus,
    dlcColorClass: DLC_COLOR_CLASSES[dlcStatus],
  }
}

async function fetchProductsByHousehold(householdId) {
  const { data, error } = await supabase
    .from('products')
    .select('*')
    .eq('household_id', householdId)
    .eq('status', 'active')
    .order('expiry_date', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

export function useFridge() {
  const { user } = useAuth()
  const userId = user?.id ?? null

  const [householdId, setHouseholdId] = useState(null)
  const [ownerId, setOwnerId] = useState(null)
  const [isOwnerPremium, setIsOwnerPremium] = useState(false)
  const [rawProducts, setRawProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Garde-fou contre les setState après démontage / changement de user
  const activeUserIdRef = useRef(userId)
  useEffect(() => {
    activeUserIdRef.current = userId
  }, [userId])

  /**
   * Recharge depuis zéro : household actif puis produits.
   * @type {() => Promise<void>}
   */
  const refresh = useCallback(async () => {
    if (!userId) {
      setHouseholdId(null)
      setRawProducts([])
      setError(null)
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    const requestedFor = userId

    try {
      // 1) Récupère TOUS les households auxquels l'utilisateur appartient
      //    (avec l'owner de chaque household, pour distinguer "mon frigo solo"
      //    d'un "frigo partagé que j'ai rejoint via invitation").
      const { data: memberships, error: memberErr } = await supabase
        .from('household_members')
        .select('household_id, joined_at, households!inner(id, owner_id)')
        .eq('user_id', userId)
        .order('joined_at', { ascending: true })

      if (memberErr) throw memberErr

      // 2) Heuristique : un frigo où je ne suis PAS owner = frigo partagé
      //    (j'y ai été invité). Je le préfère au mien (frigo solo créé
      //    automatiquement à l'inscription). Sinon je prends le plus ancien.
      const list = memberships ?? []
      const sharedMembership = list.find(
        (m) => m.households?.owner_id && m.households.owner_id !== userId,
      )
      const chosenMembership = sharedMembership ?? list[0] ?? null

      const hid = chosenMembership?.household_id ?? null
      const ownerUid = chosenMembership?.households?.owner_id ?? null

      if (activeUserIdRef.current !== requestedFor) return
      setHouseholdId(hid)

      if (!hid) {
        setOwnerId(null)
        setIsOwnerPremium(false)
        setRawProducts([])
        return
      }

      if (activeUserIdRef.current !== requestedFor) return
      setOwnerId(ownerUid)

      if (ownerUid) {
        const { data: premiumFlag } = await supabase.rpc('is_premium', {
          uid: ownerUid,
        })
        if (activeUserIdRef.current !== requestedFor) return
        setIsOwnerPremium(premiumFlag === true)
      } else {
        setIsOwnerPremium(false)
      }

      const products = await fetchProductsByHousehold(hid)

      if (activeUserIdRef.current !== requestedFor) return
      setRawProducts(products)
    } catch (err) {
      if (activeUserIdRef.current !== requestedFor) return
      const wrapped = toError(err)
      if (import.meta.env.DEV) {
        console.warn('[useFridge] refresh failed:', wrapped.message, err)
      }
      setError(wrapped)
    } finally {
      if (activeUserIdRef.current === requestedFor) {
        setLoading(false)
      }
    }
  }, [userId])

  // Chargement initial + à chaque changement d'utilisateur
  useEffect(() => {
    refresh()
  }, [refresh])

  // Realtime : un autre membre du household ajoute / modifie / supprime un produit.
  // Le realtime est un "nice-to-have" : si le WebSocket échoue (CSP, réseau,
  // navigateur sans support, etc.), on ne fait pas planter l'app — on perd juste
  // les mises à jour temps réel. L'utilisateur peut toujours tirer pour rafraîchir.
  useEffect(() => {
    if (!householdId) return undefined

    let channel = null
    try {
      channel = supabase
        .channel(`fridge:${householdId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'products',
            filter: `household_id=eq.${householdId}`,
          },
          async () => {
            try {
              const products = await fetchProductsByHousehold(householdId)
              setRawProducts(products)
            } catch (err) {
              if (import.meta.env.DEV) {
                console.warn('[useFridge] realtime refetch failed:', err?.message || err)
              }
            }
          },
        )
        .subscribe((status, err) => {
          if (err && import.meta.env.DEV) {
            console.warn('[useFridge] realtime channel error:', status, err)
          }
        })
    } catch (err) {
      if (import.meta.env.DEV) {
        console.warn('[useFridge] realtime setup failed:', err?.message || err)
      }
    }

    return () => {
      if (channel) {
        try {
          supabase.removeChannel(channel)
        } catch {
          // ignore cleanup errors
        }
      }
    }
  }, [householdId])

  const addProduct = useCallback(
    async (data) => {
      if (!userId) throw new Error('Utilisateur non authentifié')
      if (!householdId) throw new Error('Aucun frigo actif')
      if (!data?.name?.trim()) throw new Error('Le nom du produit est requis')

      const initialQuantity = Number(data.quantity ?? 1) || 1
      const payload = {
        household_id: householdId,
        user_id: userId,
        name: data.name.trim(),
        barcode: data.barcode ?? null,
        brand: data.brand ?? null,
        category: data.category ?? null,
        quantity: initialQuantity,
        // Sert au calcul des parts kg/€ lors d'une consommation partielle
        initial_quantity: initialQuantity,
        unit: data.unit ?? 'piece',
        expiry_date: data.expiry_date ?? null,
        opened_date: data.opened_date ?? null,
        image_url: data.image_url ?? null,
        nutriscore: data.nutriscore ?? null,
        notes: data.notes ?? null,
        // Estimations pour les stats anti-gaspi (override-ables côté UI)
        weight_g: data.weight_g ?? DEFAULT_WEIGHT_G,
        price_eur: data.price_eur ?? DEFAULT_PRICE_EUR,
      }

      const { data: inserted, error: insertErr } = await supabase
        .from('products')
        .insert(payload)
        .select()
        .single()

      if (insertErr) {
        if (import.meta.env.DEV) {
          console.warn('[useFridge] addProduct failed:', insertErr.message)
        }
        // Le trigger DB enforce_free_products_limit() rejette avec ce message
        // quand un user Free atteint la limite de 30 produits.
        const rawMessage = insertErr.message || ''
        if (
          rawMessage.includes('FREE_PRODUCTS_LIMIT_REACHED') ||
          insertErr.hint?.includes('plan gratuit')
        ) {
          const limitErr = new Error(
            insertErr.hint ||
              `Limite de ${FREE_PRODUCTS_LIMIT} produits atteinte sur le plan gratuit. Passe en Premium pour des produits illimités.`,
          )
          limitErr.code = 'FREE_PRODUCTS_LIMIT_REACHED'
          throw limitErr
        }
        throw insertErr
      }

      // Realtime confirmera, mais on rafraîchit l'UI immédiatement
      setRawProducts((prev) => {
        if (prev.some((p) => p.id === inserted.id)) return prev
        return [...prev, inserted]
      })

      trackEvent(Events.ProductAdded, {
        from_barcode: payload.barcode ? 'yes' : 'no',
        category: payload.category || 'unspecified',
      })

      return inserted
    },
    [householdId, userId],
  )

  const updateProduct = useCallback(async (id, data) => {
    if (!id) throw new Error('id du produit manquant')

    const payload = Object.fromEntries(
      Object.entries(data ?? {}).filter(([key]) => UPDATABLE_FIELDS.includes(key)),
    )

    if (Object.keys(payload).length === 0) {
      throw new Error('Aucun champ valide à mettre à jour')
    }

    const { data: updated, error: updateErr } = await supabase
      .from('products')
      .update(payload)
      .eq('id', id)
      .select()
      .single()

    if (updateErr) {
      if (import.meta.env.DEV) {
        console.warn('[useFridge] updateProduct failed:', updateErr.message)
      }
      throw updateErr
    }

    setRawProducts((prev) => prev.map((p) => (p.id === id ? updated : p)))

    return updated
  }, [])

  const removeProduct = useCallback(async (id) => {
    if (!id) throw new Error('id du produit manquant')

    const { error: deleteErr } = await supabase
      .from('products')
      .delete()
      .eq('id', id)

    if (deleteErr) {
      if (import.meta.env.DEV) {
        console.warn('[useFridge] removeProduct failed:', deleteErr.message)
      }
      throw deleteErr
    }

    setRawProducts((prev) => prev.filter((p) => p.id !== id))
  }, [])

  /**
   * Enregistre une consommation/disposition (partielle ou totale) via la RPC
   * `record_product_event`. La RPC :
   *   - décrémente products.quantity
   *   - insère une ligne dans product_events (historique pour les stats)
   *   - passe le produit à `consumed` / `disposed` quand quantity arrive à 0
   *
   * Si `quantity` est null/omis, on consomme/jette TOUT ce qui reste.
   *
   * @param {string} id
   * @param {'consumed'|'disposed'} eventType
   * @param {number|null} [quantity]
   */
  const recordEvent = useCallback(async (id, eventType, quantity = null) => {
    if (!id) throw new Error('id du produit manquant')
    if (eventType !== 'consumed' && eventType !== 'disposed') {
      throw new Error('Type d\u2019event invalide')
    }

    const { data: updated, error: rpcErr } = await supabase.rpc(
      'record_product_event',
      {
        p_product_id: id,
        p_event_type: eventType,
        p_quantity: quantity,
      },
    )

    if (rpcErr) {
      if (import.meta.env.DEV) {
        console.warn('[useFridge] recordEvent failed:', rpcErr.message)
      }
      throw rpcErr
    }

    // Si le produit a été soldé (status != active) → on le retire.
    // Sinon on met à jour la quantity restante en place.
    setRawProducts((prev) => {
      if (!updated) return prev
      if (updated.status !== 'active') {
        return prev.filter((p) => p.id !== id)
      }
      return prev.map((p) => (p.id === id ? updated : p))
    })

    const eventName =
      eventType === 'consumed' ? Events.ProductConsumed : Events.ProductDisposed
    trackEvent(eventName, {
      category: updated?.category || 'unspecified',
      had_expiry: updated?.expiry_date ? 'yes' : 'no',
      partial: quantity !== null && quantity !== undefined ? 'yes' : 'no',
    })

    return updated
  }, [])

  // Actions rapides "1 unité" — utilisées par les boutons par défaut sur les produits par lot
  const consumeOne = useCallback((id) => recordEvent(id, 'consumed', 1), [recordEvent])
  const disposeOne = useCallback((id) => recordEvent(id, 'disposed', 1), [recordEvent])

  // Actions partielles avec quantité custom (modale "Combien ?")
  const consumePartial = useCallback(
    (id, qty) => recordEvent(id, 'consumed', qty),
    [recordEvent],
  )
  const disposePartial = useCallback(
    (id, qty) => recordEvent(id, 'disposed', qty),
    [recordEvent],
  )

  // Actions "tout" — solde le produit en une fois
  const markConsumed = useCallback((id) => recordEvent(id, 'consumed', null), [recordEvent])
  const markDisposed = useCallback((id) => recordEvent(id, 'disposed', null), [recordEvent])

  const products = useMemo(() => {
    return rawProducts
      .map(decorateProduct)
      .sort((a, b) => {
        // Les sans-DLC (null) en dernier, sinon ordre croissant des jours restants
        if (a.daysUntilExpiry === null && b.daysUntilExpiry === null) return 0
        if (a.daysUntilExpiry === null) return 1
        if (b.daysUntilExpiry === null) return -1
        return a.daysUntilExpiry - b.daysUntilExpiry
      })
  }, [rawProducts])

  const byStatus = useMemo(() => {
    const counts = { urgent: 0, warning: 0, ok: 0 }
    for (const product of products) {
      counts[product.dlcStatus] += 1
    }
    return counts
  }, [products])

  const productsCount = products.length
  const productsLimit = isOwnerPremium ? Infinity : FREE_PRODUCTS_LIMIT
  const isAtLimit = !isOwnerPremium && productsCount >= FREE_PRODUCTS_LIMIT

  return {
    householdId,
    ownerId,
    isOwnerPremium,
    products,
    byStatus,
    productsCount,
    productsLimit,
    isAtLimit,
    loading,
    error,
    addProduct,
    updateProduct,
    removeProduct,
    consumeOne,
    disposeOne,
    consumePartial,
    disposePartial,
    markConsumed,
    markDisposed,
    refresh,
  }
}

export default useFridge
