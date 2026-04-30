// @ts-nocheck
// ============================================================
// Edge Function — export-user-data (standalone)
// ============================================================
// Version SELF-CONTAINED pour copier-coller dans le Dashboard
// Supabase (CORS inlinés). Slug attendu : `export-user-data`.
//
// Désactiver "Verify JWT with legacy secret" dans les options
// de la fonction (sinon l'OPTIONS preflight est rejeté).
// ============================================================

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
}

// Helper : sélectionne en ignorant les tables inexistantes
async function safeSelect(supabase, table, query) {
  try {
    const builder = supabase.from(table).select('*')
    const { data, error } = await query(builder)
    if (error) {
      // Tolère silencieusement les tables manquantes
      console.warn(`[export-user-data] ${table} skipped:`, error.message)
      return []
    }
    return data ?? []
  } catch (e) {
    console.warn(`[export-user-data] ${table} threw:`, e?.message)
    return []
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Non authentifié — token manquant' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401 },
      )
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } },
    )

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Non authentifié — session invalide' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401 },
      )
    }

    // Settings utilisateur
    let settings = null
    try {
      const { data } = await supabase
        .from('user_settings')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle()
      settings = data ?? null
    } catch (e) {
      console.warn('[export-user-data] user_settings:', e?.message)
    }

    // Memberships
    const memberships = await safeSelect(supabase, 'household_members', (q) =>
      q.eq('user_id', user.id),
    )
    const householdIds = memberships.map((m) => m.household_id).filter(Boolean)

    // Households
    const households = householdIds.length
      ? await safeSelect(supabase, 'households', (q) => q.in('id', householdIds))
      : []

    // Tables liées au household
    const fetchByHousehold = async (table) => {
      if (!householdIds.length) return []
      return safeSelect(supabase, table, (q) => q.in('household_id', householdIds))
    }

    const [products, recipes, shoppingItems] = await Promise.all([
      fetchByHousehold('products'),
      fetchByHousehold('recipes'),
      fetchByHousehold('shopping_items'),
    ])

    // Quotas + abonnements
    const [quotas, subscriptions] = await Promise.all([
      safeSelect(supabase, 'usage_quotas', (q) => q.eq('user_id', user.id)),
      safeSelect(supabase, 'subscriptions', (q) => q.eq('user_id', user.id)),
    ])

    // Audit log (optionnel — la table peut ne pas exister selon les migrations appliquées)
    const auditLog = await safeSelect(supabase, 'audit_log', (q) =>
      q.eq('user_id', user.id).order('created_at', { ascending: false }).limit(500),
    )

    const exportData = {
      meta: {
        app: 'AntiGaspi',
        exported_at: new Date().toISOString(),
        format_version: 1,
      },
      account: {
        id: user.id,
        email: user.email,
        created_at: user.created_at,
      },
      settings,
      memberships,
      households,
      products,
      recipes,
      shopping_items: shoppingItems,
      usage_quotas: quotas,
      subscriptions,
      audit_log: auditLog,
    }

    return new Response(JSON.stringify(exportData, null, 2), {
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="antigaspi-export-${user.id}.json"`,
      },
      status: 200,
    })
  } catch (err) {
    console.error('[export-user-data] fatal:', err)
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : 'Erreur interne',
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 },
    )
  }
})
