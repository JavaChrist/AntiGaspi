// ============================================================
// Edge Function — export-user-data (RGPD AntiGaspi)
// ============================================================
// Retourne toutes les données de l'utilisateur connecté au format JSON.
//
// Inclut : compte, settings, households (où il est owner ou membre),
// products, recipes, shopping_items, usage_quotas, subscriptions.
//
// Sécurité : repose entièrement sur les RLS — un utilisateur ne peut
// donc voir que ses propres données et celles des households auxquels
// il a accès.
// ============================================================

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { corsHeaders } from '../_shared/cors.ts'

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

    // 1. Settings (1 ligne)
    const { data: settings } = await supabase
      .from('user_settings')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle()

    // 2. Households (où il est membre via RLS)
    const { data: memberships } = await supabase
      .from('household_members')
      .select('household_id, role, joined_at')
      .eq('user_id', user.id)

    const householdIds = (memberships ?? []).map((m) => m.household_id)

    const { data: households } = householdIds.length
      ? await supabase.from('households').select('*').in('id', householdIds)
      : { data: [] }

    // 3. Produits, recettes, shopping_items (toutes les households du user)
    const fetchByHousehold = async (table: string) => {
      if (!householdIds.length) return []
      const { data } = await supabase.from(table).select('*').in('household_id', householdIds)
      return data ?? []
    }

    const [products, recipes, shoppingItems] = await Promise.all([
      fetchByHousehold('products'),
      fetchByHousehold('recipes'),
      fetchByHousehold('shopping_items'),
    ])

    // 4. Quotas et abonnements (par user_id)
    const [{ data: quotas }, { data: subscriptions }] = await Promise.all([
      supabase.from('usage_quotas').select('*').eq('user_id', user.id),
      supabase.from('subscriptions').select('*').eq('user_id', user.id),
    ])

    // 5. Audit log (RGPD : on lui rend aussi son historique)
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
