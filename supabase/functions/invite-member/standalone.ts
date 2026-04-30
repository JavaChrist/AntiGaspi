// @ts-nocheck
// ============================================================
// Edge Function — invite-member (standalone)
// ============================================================
// Version SELF-CONTAINED pour copier-coller dans le Dashboard
// Supabase. Slug attendu : `invite-member`.
//
// Désactiver "Verify JWT with legacy secret" dans les options.
//
// Variables requises (Edge Function secrets) :
//   - SUPABASE_URL              (auto-injecté)
//   - SUPABASE_ANON_KEY         (auto-injecté)
//   - SUPABASE_SERVICE_ROLE_KEY (à ajouter manuellement)
//   - APP_URL                   (URL publique, ex: https://anti-gaspi.vercel.app)
//   - RESEND_API_KEY            (optionnel — sinon le mail est skippé)
//   - RESEND_FROM_EMAIL         (optionnel — défaut: noreply@javachrist.fr)
// ============================================================

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { z } from 'https://deno.land/x/zod@v3.23.8/mod.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
}

const RequestSchema = z.object({
  household_id: z.string().uuid(),
  email: z.string().email().toLowerCase(),
  role: z.enum(['member', 'owner']).optional().default('member'),
})

function buildInvitationEmail(opts) {
  const safeName = opts.inviterName?.trim() || 'Un membre'
  const subject = `${safeName} t'invite à rejoindre son frigo AntiGaspi`
  const html = `
<!DOCTYPE html>
<html lang="fr">
<head><meta charset="utf-8" /><title>${subject}</title></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#0A0A0A; color:#fff; padding:32px;">
  <div style="max-width:560px; margin:0 auto; background:#1F1F1F; border-radius:20px; overflow:hidden;">
    <div style="background:linear-gradient(135deg, #10B981, #059669); padding:32px; text-align:center;">
      <h1 style="margin:0; font-size:28px; color:#fff;">AntiGaspi</h1>
      <p style="margin:8px 0 0; color:#D1FAE5;">Le frigo partagé qui sauve la planète</p>
    </div>
    <div style="padding:32px;">
      <h2 style="margin:0 0 16px; color:#fff;">${safeName} t'invite dans son foyer</h2>
      <p style="line-height:1.6; color:#D1D5DB;">
        Tu rejoins le frigo «&nbsp;<strong style="color:#fff;">${opts.householdName}</strong>&nbsp;» pour partager les produits et les recettes anti-gaspi avec les autres membres.
      </p>
      <div style="text-align:center; margin:32px 0;">
        <a href="${opts.inviteUrl}"
           style="display:inline-block; background:#10B981; color:#fff; padding:14px 28px; border-radius:12px; text-decoration:none; font-weight:600;">
          Rejoindre le foyer
        </a>
      </div>
      <p style="font-size:13px; color:#9CA3AF; line-height:1.5;">
        Si le bouton ne fonctionne pas, copie-colle ce lien&nbsp;:<br />
        <span style="word-break:break-all; color:#10B981;">${opts.inviteUrl}</span>
      </p>
      <p style="font-size:12px; color:#6B7280; margin-top:24px;">
        Ce lien expire dans 30 jours. Si tu n'as pas demandé cette invitation, tu peux ignorer ce message.
      </p>
    </div>
    <div style="background:#0A0A0A; padding:16px; text-align:center; font-size:12px; color:#6B7280;">
      © AntiGaspi by JavaChrist
    </div>
  </div>
</body>
</html>`
  return { subject, html }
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

    const body = await req.json()
    const { household_id, email, role } = RequestSchema.parse(body)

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

    if (user.email && user.email.toLowerCase() === email) {
      return new Response(
        JSON.stringify({ error: 'Tu es déjà dans ce foyer.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 },
      )
    }

    const { data: household, error: hhErr } = await supabaseUser
      .from('households')
      .select('id, name, owner_id')
      .eq('id', household_id)
      .maybeSingle()

    if (hhErr) throw hhErr
    if (!household) throw new Error('Foyer introuvable.')
    if (household.owner_id !== user.id) {
      return new Response(
        JSON.stringify({ error: 'Seul l\'owner peut inviter des membres.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 403 },
      )
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    )

    // ---- Check Premium : le mode famille est réservé aux abonnés Premium
    const { data: premiumRow } = await supabaseAdmin.rpc('is_premium', {
      uid: user.id,
    })
    const isPremium = premiumRow === true
    if (!isPremium) {
      return new Response(
        JSON.stringify({
          error:
            'Le mode famille est réservé aux abonnés Premium. Passe Premium pour inviter ta famille à partager le frigo.',
          code: 'PREMIUM_REQUIRED',
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 402 },
      )
    }

    const { data: matchUsers } = await supabaseAdmin
      .from('household_members')
      .select('user_id')
      .eq('household_id', household_id)

    if (matchUsers?.length) {
      const memberIds = matchUsers.map((m) => m.user_id)
      const { data: existing } = await supabaseAdmin.auth.admin.listUsers({
        page: 1,
        perPage: 200,
      })
      const alreadyMember = (existing?.users ?? []).some(
        (u) =>
          memberIds.includes(u.id) &&
          (u.email ?? '').toLowerCase() === email,
      )
      if (alreadyMember) {
        return new Response(
          JSON.stringify({ error: 'Cette personne fait déjà partie du foyer.' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 409 },
        )
      }
    }

    const { data: pending } = await supabaseAdmin
      .from('household_invitations')
      .select('id, status')
      .eq('household_id', household_id)
      .eq('email', email)
      .eq('status', 'pending')
      .maybeSingle()

    if (pending) {
      return new Response(
        JSON.stringify({ error: 'Une invitation est déjà en attente pour cet email.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 409 },
      )
    }

    const { data: tokenData, error: tokenErr } = await supabaseAdmin.rpc(
      'generate_invite_token',
    )
    if (tokenErr) throw tokenErr
    const token = tokenData

    const { data: invitation, error: insertErr } = await supabaseAdmin
      .from('household_invitations')
      .insert({
        household_id,
        email,
        token,
        role,
        invited_by: user.id,
      })
      .select('*')
      .single()

    if (insertErr) throw insertErr

    const appUrl =
      Deno.env.get('APP_URL') ??
      req.headers.get('origin') ??
      'https://anti-gaspi.vercel.app'
    const inviteUrl = `${appUrl.replace(/\/$/, '')}/invite/${token}`

    let emailSent = false
    let emailError = null
    const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')
    if (RESEND_API_KEY) {
      try {
        const { subject, html } = buildInvitationEmail({
          inviterName: user.user_metadata?.full_name || user.email || null,
          householdName: household.name,
          inviteUrl,
        })
        const FROM_EMAIL =
          Deno.env.get('RESEND_FROM_EMAIL') ?? 'noreply@javachrist.fr'
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${RESEND_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: `AntiGaspi <${FROM_EMAIL}>`,
            to: email,
            subject,
            html,
          }),
        })
        if (!res.ok) {
          const data = await res.json().catch(() => ({}))
          emailError = data?.message || `Resend HTTP ${res.status}`
        } else {
          emailSent = true
        }
      } catch (e) {
        emailError = e instanceof Error ? e.message : 'Erreur Resend'
      }
    } else {
      emailError = 'RESEND_API_KEY non configurée — utilise le lien à la main.'
    }

    return new Response(
      JSON.stringify({
        invitation,
        link: inviteUrl,
        email_sent: emailSent,
        email_error: emailError,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 },
    )
  } catch (err) {
    if (err instanceof z.ZodError) {
      return new Response(
        JSON.stringify({ error: 'Données invalides', details: err.errors }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 },
      )
    }
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Erreur' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 },
    )
  }
})
