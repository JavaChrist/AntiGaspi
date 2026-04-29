// ============================================================
// Edge Function — export-user-data (RGPD)
// ============================================================
// Retourne toutes les données de l'utilisateur connecté au format JSON.
// À étendre avec les tables métier de chaque app.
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
      { global: { headers: { Authorization: authHeader } } }
    )

    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) throw new Error('Non authentifié')

    // Récupération des données utilisateur
    const { data: settings } = await supabase
      .from('user_settings')
      .select('*')
      .eq('user_id', user.id)
      .single()

    // À étendre : ajouter ici les tables métier de chaque app
    // const { data: passwords } = await supabase.from('passwords').select('*')
    // const { data: notes } = await supabase.from('notes').select('*')

    const exportData = {
      meta: {
        exported_at: new Date().toISOString(),
        user_id: user.id,
        email: user.email,
        format_version: 1,
      },
      account: {
        id: user.id,
        email: user.email,
        created_at: user.created_at,
      },
      settings,
      // ... ajouter ici les tables métier
    }

    return new Response(JSON.stringify(exportData, null, 2), {
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="export-${user.id}.json"`,
      },
      status: 200,
    })
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Erreur' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
    )
  }
})
