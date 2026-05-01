// @ts-nocheck
// ============================================================
// Edge Function — mollie-webhook (standalone)
// ============================================================
// Mollie envoie ici un POST form-encoded avec `id=tr_xxx` ou
// `id=sub_xxx` à chaque changement d'état d'un paiement /
// abonnement. On fetche les détails depuis l'API Mollie pour
// éviter toute usurpation (Mollie ne signe pas le webhook,
// la sécurité = "le serveur ne fait confiance qu'à l'API").
//
// Slug attendu : `mollie-webhook`. Verify JWT OFF.
//
// Variables requises (secrets Edge Function) :
//   - SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY
//   - MOLLIE_API_KEY
//   - APP_URL                   (pour webhookUrl des subscriptions récurrentes)
// ============================================================

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const PRICE_EUR = '4.99'
const PLAN_NAME = 'AntiGaspi Premium'

async function mollieFetch(path, opts) {
  const apiKey = Deno.env.get('MOLLIE_API_KEY')
  if (!apiKey) throw new Error('MOLLIE_API_KEY non configurée')

  const res = await fetch(`https://api.mollie.com/v2${path}`, {
    method: opts?.method ?? 'GET',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: opts?.body ? JSON.stringify(opts.body) : undefined,
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(
      data?.detail || data?.title || `Mollie HTTP ${res.status}`,
    )
  }
  return data
}

function nextValidUntil() {
  const d = new Date()
  d.setUTCMonth(d.getUTCMonth() + 1)
  return d.toISOString()
}

/**
 * Renvoie la nouvelle valid_until = max(now+1mois, valid_until courante).
 * Permet de préserver les bonus accordés via le programme de parrainage
 * (cf. trigger reward_referrer_on_premium dans 0013_referrals.sql) :
 * Mollie continue son cycle, mais on n'écrase pas un futur > now+1mois
 * accordé en bonus.
 */
function preservedValidUntil(currentIso: string | null | undefined): string {
  const computed = nextValidUntil()
  if (!currentIso) return computed
  try {
    const current = new Date(currentIso)
    const computedDate = new Date(computed)
    return current > computedDate ? current.toISOString() : computed
  } catch {
    return computed
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    if (req.method !== 'POST') {
      return new Response('Method not allowed', { status: 405 })
    }

    // Mollie envoie du form-data : id=tr_xxx ou id=sub_xxx
    const contentType = req.headers.get('content-type') ?? ''
    let mollieId = ''
    if (contentType.includes('application/x-www-form-urlencoded')) {
      const body = await req.text()
      const params = new URLSearchParams(body)
      mollieId = params.get('id') ?? ''
    } else {
      const data = await req.json().catch(() => ({}))
      mollieId = data.id ?? ''
    }

    if (!mollieId) {
      return new Response('Missing id', { status: 400 })
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    )

    // ============================================================
    // CAS A — paiement (tr_xxx)
    // ============================================================
    if (mollieId.startsWith('tr_')) {
      const payment = await mollieFetch(`/payments/${mollieId}`)
      const userId = payment.metadata?.user_id

      if (!userId) {
        return new Response('OK (no user_id metadata)', { status: 200 })
      }

      const customerId = payment.customerId
      const sequenceType = payment.sequenceType // 'first' | 'recurring'
      const status = payment.status // 'paid' | 'failed' | ...

      // === Premier paiement (mandat) ===
      if (sequenceType === 'first') {
        if (status === 'paid') {
          // Crée la subscription récurrente côté Mollie
          const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? ''
          const subscription = await mollieFetch(
            `/customers/${customerId}/subscriptions`,
            {
              method: 'POST',
              body: {
                amount: { currency: 'EUR', value: PRICE_EUR },
                interval: '1 month',
                description: PLAN_NAME,
                webhookUrl: `${SUPABASE_URL}/functions/v1/mollie-webhook`,
                metadata: { user_id: userId, plan: 'premium' },
              },
            },
          )

          // Lit la valid_until courante pour préserver d'éventuels
          // bonus referral cumulés avant la finalisation du paiement.
          const { data: existingFirst } = await supabaseAdmin
            .from('subscriptions')
            .select('valid_until')
            .eq('user_id', userId)
            .eq('mollie_first_payment_id', mollieId)
            .maybeSingle()

          await supabaseAdmin
            .from('subscriptions')
            .update({
              status: 'active',
              mollie_id: subscription.id,
              mollie_subscription_id: subscription.id,
              valid_until: preservedValidUntil(existingFirst?.valid_until),
              canceled_at: null,
              source: 'mollie',
            })
            .eq('user_id', userId)
            .eq('mollie_first_payment_id', mollieId)
        } else if (
          status === 'failed' ||
          status === 'canceled' ||
          status === 'expired'
        ) {
          await supabaseAdmin
            .from('subscriptions')
            .update({ status: status === 'failed' ? 'failed' : 'expired' })
            .eq('user_id', userId)
            .eq('mollie_first_payment_id', mollieId)
        }
        return new Response('OK', { status: 200 })
      }

      // === Paiement récurrent ===
      if (sequenceType === 'recurring') {
        if (status === 'paid') {
          // Préserve les bonus referral éventuellement accordés depuis
          // le dernier cycle Mollie (cf. trigger reward_referrer_on_premium).
          const { data: existingRecurring } = await supabaseAdmin
            .from('subscriptions')
            .select('valid_until')
            .eq('user_id', userId)
            .eq('mollie_customer_id', customerId)
            .maybeSingle()

          await supabaseAdmin
            .from('subscriptions')
            .update({
              status: 'active',
              valid_until: preservedValidUntil(existingRecurring?.valid_until),
            })
            .eq('user_id', userId)
            .eq('mollie_customer_id', customerId)
        } else if (status === 'failed') {
          await supabaseAdmin
            .from('subscriptions')
            .update({ status: 'suspended' })
            .eq('user_id', userId)
            .eq('mollie_customer_id', customerId)
        }
        return new Response('OK', { status: 200 })
      }

      return new Response('OK (unhandled sequenceType)', { status: 200 })
    }

    // ============================================================
    // CAS B — subscription (sub_xxx)
    // ============================================================
    // Mollie n'envoie pas l'id de la subscription dans son webhook par défaut
    // (c'est par défaut le payment id), mais certains événements peuvent
    // remonter via sub_xxx. On gère pour la robustesse.
    if (mollieId.startsWith('sub_')) {
      // L'API Mollie demande customerId pour fetch une subscription :
      // on retrouve via la DB
      const { data: row } = await supabaseAdmin
        .from('subscriptions')
        .select('user_id, mollie_customer_id')
        .eq('mollie_subscription_id', mollieId)
        .maybeSingle()

      if (row?.mollie_customer_id) {
        const sub = await mollieFetch(
          `/customers/${row.mollie_customer_id}/subscriptions/${mollieId}`,
        )
        const map = {
          active: 'active',
          pending: 'pending',
          canceled: 'canceled',
          suspended: 'suspended',
          completed: 'expired',
        }
        await supabaseAdmin
          .from('subscriptions')
          .update({
            status: map[sub.status] ?? 'pending',
            canceled_at: sub.canceledAt ?? null,
          })
          .eq('mollie_subscription_id', mollieId)
      }
      return new Response('OK', { status: 200 })
    }

    return new Response('OK (unknown id)', { status: 200 })
  } catch (err) {
    // Mollie retry automatiquement en cas d'erreur 5xx — donc on log et 500
    return new Response(
      err instanceof Error ? err.message : 'Erreur',
      { status: 500 },
    )
  }
})
