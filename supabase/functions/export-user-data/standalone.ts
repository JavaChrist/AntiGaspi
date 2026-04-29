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

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) throw new Error('Non authentifié')

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } },
    )

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()
    if (authError || !user) throw new Error('Non authentifié')

    const { data: settings } = await supabase
      .from('user_settings')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle()

    const { data: memberships } = await supabase
      .from('household_members')
      .select('household_id, role, joined_at')
      .eq('user_id', user.id)

    const householdIds = (memberships ?? []).map((m) => m.household_id)

    const { data: households } = householdIds.length
      ? await supabase.from('households').select('*').in('id', householdIds)
      : { data: [] }

    const fetchByHousehold = async (table) => {
      if (!householdIds.length) return []
      const { data } = await supabase.from(table).select('*').in('household_id', householdIds)
      return data ?? []
    }

    const [products, recipes, shoppingItems] = await Promise.all([
      fetchByHousehold('products'),
      fetchByHousehold('recipes'),
      fetchByHousehold('shopping_items'),
    ])

    const [{ data: quotas }, { data: subscriptions }] = await Promise.all([
      supabase.from('usage_quotas').select('*').eq('user_id', user.id),
      supabase.from('subscriptions').select('*').eq('user_id', user.id),
    ])

    const { data: auditLog } = await supabase
      .from('audit_log')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(500)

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
      memberships: memberships ?? [],
      households: households ?? [],
      products,
      recipes,
      shopping_items: shoppingItems,
      usage_quotas: quotas ?? [],
      subscriptions: subscriptions ?? [],
      audit_log: auditLog ?? [],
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
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Erreur' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 },
    )
  }
})
