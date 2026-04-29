// @ts-nocheck
// ============================================================
// Edge Function — delete-user-account (standalone)
// ============================================================
// Version SELF-CONTAINED pour copier-coller dans le Dashboard
// Supabase (CORS inlinés). Slug attendu : `delete-user-account`.
//
// Désactiver "Verify JWT with legacy secret" dans les options.
//
// Variables requises (Edge Function secrets) :
//   - SUPABASE_URL              (auto-injecté)
//   - SUPABASE_ANON_KEY         (auto-injecté)
//   - SUPABASE_SERVICE_ROLE_KEY (à ajouter manuellement)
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

    await supabaseAdmin.from('audit_log').insert({
      user_id: user.id,
      action: 'account_deleted',
      metadata: { email: user.email, deleted_at: new Date().toISOString() },
    })

    const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(user.id)
    if (deleteError) throw deleteError

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Erreur' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 },
    )
  }
})
