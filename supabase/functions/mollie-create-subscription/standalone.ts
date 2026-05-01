// @ts-nocheck
// ============================================================
// Edge Function — mollie-create-subscription (standalone)
// ============================================================
// Démarre le flow d'abonnement Mollie pour le user authentifié :
//   1. Récupère ou crée un customer Mollie pour ce user
//   2. Crée un "first payment" avec sequenceType=first (autorise
//      les prélèvements récurrents) ; redirige vers Mollie
//   3. Insère une ligne `subscriptions` en statut 'pending'
//   4. Retourne { checkout_url } au client → redirection
//
// Slug attendu : `mollie-create-subscription`. Verify JWT OFF.
//
// Variables requises (secrets Edge Function) :
//   - SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY (auto/manuel)
//   - SUPABASE_ANON_KEY (auto-injecté)
//   - MOLLIE_API_KEY            (test_xxx ou live_xxx)
//   - APP_URL                   (https://anti-gaspi.vercel.app)
// ============================================================

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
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

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    if (req.method !== 'POST') {
      return new Response(
        JSON.stringify({ error: 'Method not allowed' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 405 },
      )
    }

    const authHeader = req.headers.get('Authorization')
    if (!authHeader) throw new Error('Non authentifié')

    const supabaseUser = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } },
    )

    const {
      data: { user },
      error: authError,
    } = await supabaseUser.auth.getUser()
    if (authError || !user || !user.email) throw new Error('Non authentifié')

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    )

    // On veut connaître la sub active (s'il y en a une) ET la dernière sub
    // mollie connue (pour réutiliser le customer_id). Une sub active de
    // source 'referral_gift' n'empêche PAS de souscrire Mollie : on
    // l'upgrade sur place pour préserver les jours bonus.
    const { data: activeSub } = await supabaseAdmin
      .from('subscriptions')
      .select('id, status, source, valid_until, mollie_customer_id, mollie_subscription_id')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .maybeSingle()

    if (activeSub && activeSub.source !== 'referral_gift') {
      return new Response(
        JSON.stringify({ error: 'Tu es déjà abonné Premium.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 409 },
      )
    }

    // Pour réutiliser un éventuel customer Mollie déjà créé sur une ancienne
    // sub (cancel, expired, etc.) ou la sub active gift courante.
    const { data: lastSub } = await supabaseAdmin
      .from('subscriptions')
      .select('id, mollie_customer_id, mollie_subscription_id')
      .eq('user_id', user.id)
      .not('mollie_customer_id', 'is', null)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    // L'éventuelle sub à mettre à jour : la sub active gift en priorité,
    // sinon la dernière sub connue.
    const existing = activeSub || lastSub

    // 1. Customer Mollie : on réutilise s'il existe déjà
    let customerId = existing?.mollie_customer_id ?? null
    if (!customerId) {
      const customer = await mollieFetch('/customers', {
        method: 'POST',
        body: {
          name: user.user_metadata?.full_name || user.email,
          email: user.email,
          metadata: { user_id: user.id },
        },
      })
      customerId = customer.id
    }

    // 2. First payment (autorise les paiements récurrents)
    const APP_URL =
      Deno.env.get('APP_URL') ?? 'https://anti-gaspi.vercel.app'
    const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? ''

    const payment = await mollieFetch(`/customers/${customerId}/payments`, {
      method: 'POST',
      body: {
        amount: { currency: 'EUR', value: PRICE_EUR },
        description: `${PLAN_NAME} — Premier prélèvement`,
        sequenceType: 'first',
        redirectUrl: `${APP_URL.replace(/\/$/, '')}/premium/success`,
        webhookUrl: `${SUPABASE_URL}/functions/v1/mollie-webhook`,
        metadata: { user_id: user.id, plan: 'premium' },
      },
    })

    const checkoutUrl = payment._links?.checkout?.href
    if (!checkoutUrl) throw new Error('URL de paiement Mollie introuvable')

    // 3. Pré-enregistrer la souscription en pending.
    // Si une sub gift active existe, on l'upgrade sur place (sa valid_until
    // sera préservée par preservedValidUntil() côté webhook). Le user
    // perd Premium pendant ~5 min de checkout, c'est acceptable.
    if (existing) {
      await supabaseAdmin
        .from('subscriptions')
        .update({
          mollie_customer_id: customerId,
          mollie_first_payment_id: payment.id,
          status: 'pending',
          plan: 'premium',
          amount_eur: Number(PRICE_EUR),
          currency: 'EUR',
          canceled_at: null,
          source: 'mollie',
        })
        .eq('id', existing.id)
    } else {
      await supabaseAdmin.from('subscriptions').insert({
        user_id: user.id,
        mollie_customer_id: customerId,
        mollie_first_payment_id: payment.id,
        status: 'pending',
        plan: 'premium',
        amount_eur: Number(PRICE_EUR),
        currency: 'EUR',
        source: 'mollie',
      })
    }

    return new Response(
      JSON.stringify({
        checkout_url: checkoutUrl,
        payment_id: payment.id,
        customer_id: customerId,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 },
    )
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Erreur' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 },
    )
  }
})
