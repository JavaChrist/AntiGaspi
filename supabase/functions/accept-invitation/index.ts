// ============================================================
// Edge Function — accept-invitation (mode famille AntiGaspi)
// ============================================================
// L'invité ouvre /invite/:token → cette fonction est appelée pour
// matérialiser son adhésion au household.
//
// Flow :
//   1. Vérifie le token (existe, status pending, non expiré)
//   2. Vérifie que l'email du JWT == email de l'invitation
//   3. Crée la ligne household_members (idempotent grâce au unique)
//   4. Marque l'invitation comme accepted
//
// Validation Zod en entrée. CORS handling.
// ============================================================

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { z } from 'https://deno.land/x/zod@v3.23.8/mod.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { corsHeaders } from '../_shared/cors.ts'

const RequestSchema = z.object({
  token: z.string().min(8).max(128),
})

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

    const body = await req.json()
    const { token } = RequestSchema.parse(body)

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
    if (!user.email) throw new Error('Email manquant sur ton compte.')

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    )

    const { data: invitation, error: invErr } = await supabaseAdmin
      .from('household_invitations')
      .select('*')
      .eq('token', token)
      .maybeSingle()

    if (invErr) throw invErr
    if (!invitation) {
      return new Response(
        JSON.stringify({ error: 'Invitation introuvable.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 404 },
      )
    }

    if (invitation.status !== 'pending') {
      return new Response(
        JSON.stringify({
          error:
            invitation.status === 'accepted'
              ? 'Cette invitation a déjà été utilisée.'
              : 'Cette invitation n\'est plus valable.',
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 409 },
      )
    }

    if (new Date(invitation.expires_at) < new Date()) {
      await supabaseAdmin
        .from('household_invitations')
        .update({ status: 'expired' })
        .eq('id', invitation.id)
      return new Response(
        JSON.stringify({ error: 'Cette invitation a expiré.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 410 },
      )
    }

    if (user.email.toLowerCase() !== invitation.email.toLowerCase()) {
      return new Response(
        JSON.stringify({
          error: `Cette invitation a été envoyée à ${invitation.email}. Connecte-toi avec ce compte pour l'accepter.`,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 403 },
      )
    }

    // Insert membership (unique (household_id, user_id) → ON CONFLICT DO NOTHING)
    const { error: memErr } = await supabaseAdmin
      .from('household_members')
      .upsert(
        {
          household_id: invitation.household_id,
          user_id: user.id,
          role: invitation.role,
        },
        { onConflict: 'household_id,user_id', ignoreDuplicates: true },
      )

    if (memErr) throw memErr

    // Marque l'invitation comme acceptée + active mode famille sur le household
    await supabaseAdmin
      .from('household_invitations')
      .update({
        status: 'accepted',
        accepted_at: new Date().toISOString(),
        accepted_by: user.id,
      })
      .eq('id', invitation.id)

    await supabaseAdmin
      .from('households')
      .update({ is_family: true })
      .eq('id', invitation.household_id)

    return new Response(
      JSON.stringify({
        success: true,
        household_id: invitation.household_id,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 },
    )
  } catch (err) {
    if (err instanceof z.ZodError) {
      return new Response(
        JSON.stringify({ error: 'Token invalide' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 },
      )
    }
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Erreur' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 },
    )
  }
})
