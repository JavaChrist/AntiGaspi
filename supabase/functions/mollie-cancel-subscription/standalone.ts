// @ts-nocheck
// ============================================================
// Edge Function — mollie-cancel-subscription (standalone)
// ============================================================
// Annule l'abonnement Premium actif du user authentifié.
// Mollie ne facture plus les mois suivants. Le user garde
// l'accès Premium jusqu'à `valid_until` (fin de période payée).
//
// Slug attendu : `mollie-cancel-subscription`. Verify JWT OFF.
// ============================================================

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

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
    if (authError || !user) throw new Error('Non authentifié')

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    )

    const { data: subscription } = await supabaseAdmin
      .from('subscriptions')
      .select('id, mollie_customer_id, mollie_subscription_id, status')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .maybeSingle()

    if (!subscription) {
      return new Response(
        JSON.stringify({ error: 'Aucun abonnement actif à annuler.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 404 },
      )
    }
    if (!subscription.mollie_subscription_id || !subscription.mollie_customer_id) {
      return new Response(
        JSON.stringify({ error: 'Données Mollie manquantes — contacte le support.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 },
      )
    }

    // Annulation côté Mollie
    await mollieFetch(
      `/customers/${subscription.mollie_customer_id}/subscriptions/${subscription.mollie_subscription_id}`,
      { method: 'DELETE' },
    )

    // Mise à jour DB : on garde 'active' jusqu'à valid_until pour ne pas
    // couper l'accès payé. Le webhook Mollie marquera 'canceled' quand
    // la subscription Mollie passera vraiment à 'canceled'.
    await supabaseAdmin
      .from('subscriptions')
      .update({
        canceled_at: new Date().toISOString(),
      })
      .eq('id', subscription.id)

    return new Response(
      JSON.stringify({ success: true }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 },
    )
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Erreur' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 },
    )
  }
})
