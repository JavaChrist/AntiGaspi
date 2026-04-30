// @ts-nocheck
// ============================================================
// Edge Function — mollie-check-payment-status (standalone)
// ============================================================
// Appelée par /premium/success pour savoir où en est le paiement
// du user. Permet de différencier "paiement réussi mais webhook en
// vol" et "user a abandonné/fermé la page Mollie".
//
// Si le payment Mollie est dans un état terminal négatif (canceled,
// expired, failed) ou est encore "open" mais ne sera jamais payé,
// on met la subscription DB en `canceled` pour ne pas laisser de
// "pending" zombies.
//
// Slug attendu : `mollie-check-payment-status`. Verify JWT OFF.
// ============================================================

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
}

async function mollieFetch(path) {
  const apiKey = Deno.env.get('MOLLIE_API_KEY')
  if (!apiKey) throw new Error('MOLLIE_API_KEY non configurée')
  const res = await fetch(`https://api.mollie.com/v2${path}`, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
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
    if (authError || !user) throw new Error('Non authentifié')

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    )

    // Récupère la subscription la plus récente (pending ou pas)
    const { data: sub } = await supabaseAdmin
      .from('subscriptions')
      .select('id, status, mollie_first_payment_id')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (!sub) {
      return new Response(
        JSON.stringify({ status: 'none' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 },
      )
    }

    // Déjà active ? Inutile d'aller chercher chez Mollie
    if (sub.status === 'active') {
      return new Response(
        JSON.stringify({ status: 'paid' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 },
      )
    }

    // Pas de payment id → cas dégénéré (ne devrait pas arriver)
    if (!sub.mollie_first_payment_id) {
      return new Response(
        JSON.stringify({ status: sub.status }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 },
      )
    }

    // Pour les subscriptions déjà canceled / failed / expired : on renvoie tel quel
    if (['canceled', 'failed', 'expired'].includes(sub.status)) {
      return new Response(
        JSON.stringify({ status: sub.status }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 },
      )
    }

    // Sinon on interroge Mollie sur le statut du first payment
    const payment = await mollieFetch(`/payments/${sub.mollie_first_payment_id}`)
    const mollieStatus = payment.status // open | pending | authorized | paid | canceled | expired | failed

    // Statuts terminaux côté Mollie
    if (mollieStatus === 'paid' || mollieStatus === 'authorized') {
      // Le webhook va finaliser sous peu — on garde pending tel quel
      return new Response(
        JSON.stringify({ status: 'paid' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 },
      )
    }

    if (mollieStatus === 'canceled' || mollieStatus === 'expired' || mollieStatus === 'failed') {
      // Met la DB à jour pour ne pas garder de pending zombie
      await supabaseAdmin
        .from('subscriptions')
        .update({
          status: mollieStatus === 'failed' ? 'failed' : 'canceled',
          canceled_at: new Date().toISOString(),
        })
        .eq('id', sub.id)

      return new Response(
        JSON.stringify({ status: 'canceled', mollie_status: mollieStatus }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 },
      )
    }

    // open / pending → toujours en cours
    return new Response(
      JSON.stringify({ status: 'pending', mollie_status: mollieStatus }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 },
    )
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Erreur' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 },
    )
  }
})
