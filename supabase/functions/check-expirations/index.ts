// ============================================================
// Edge Function — check-expirations (cron quotidien AntiGaspi)
// ============================================================
// Pour chaque utilisateur opt-in (`notify_expirations = true`),
// liste les produits qui périment dans `notify_days_before` jours
// et envoie un email récap via Resend.
//
// Anti-doublons : skip si `last_expiration_email_at` < 20h.
//
// Sécurité : vérifie l'en-tête `X-Cron-Secret` contre la variable
// d'env `CRON_SECRET`. Désactiver "Verify JWT" sur cette fonction.
// ============================================================

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { corsHeaders } from '../_shared/cors.ts'

const APP_URL =
  Deno.env.get('APP_URL') ?? 'https://anti-gaspi.vercel.app'
const FROM_EMAIL =
  Deno.env.get('RESEND_FROM_EMAIL') ?? 'noreply@javachrist.fr'
const SKIP_RECENT_HOURS = 20

interface ProductRow {
  id: string
  name: string
  category: string | null
  expiry_date: string
  household_id: string
  quantity: number | null
}

function buildEmail(opts: {
  email: string
  products: ProductRow[]
  daysBefore: number
}) {
  const today = new Date()
  today.setUTCHours(0, 0, 0, 0)

  const formatRow = (p: ProductRow) => {
    const exp = new Date(p.expiry_date)
    exp.setUTCHours(0, 0, 0, 0)
    const diff = Math.round((exp.getTime() - today.getTime()) / (24 * 3600 * 1000))
    let label = ''
    let color = '#10B981'
    if (diff < 0) {
      label = `Périmé depuis ${-diff} jour${-diff > 1 ? 's' : ''}`
      color = '#EF4444'
    } else if (diff === 0) {
      label = 'Périme aujourd\'hui'
      color = '#EF4444'
    } else if (diff === 1) {
      label = 'Périme demain'
      color = '#EF4444'
    } else if (diff <= 3) {
      label = `Dans ${diff} jours`
      color = '#F59E0B'
    } else {
      label = `Dans ${diff} jours`
      color = '#10B981'
    }
    const qty = p.quantity ? `${p.quantity} ` : ''
    return `
      <tr>
        <td style="padding:12px 0; border-bottom:1px solid #2A2A2A; color:#fff;">
          <strong>${qty}${p.name}</strong>
          ${p.category ? `<br/><span style="color:#9CA3AF; font-size:12px;">${p.category}</span>` : ''}
        </td>
        <td style="padding:12px 0; border-bottom:1px solid #2A2A2A; text-align:right;">
          <span style="color:${color}; font-weight:600; font-size:14px;">${label}</span>
        </td>
      </tr>`
  }

  const subject = `${opts.products.length} produit${opts.products.length > 1 ? 's' : ''} à consommer rapidement`
  const html = `
<!DOCTYPE html>
<html lang="fr">
<head><meta charset="utf-8" /><title>${subject}</title></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#0A0A0A; color:#fff; padding:32px;">
  <div style="max-width:600px; margin:0 auto; background:#1F1F1F; border-radius:20px; overflow:hidden;">
    <div style="background:linear-gradient(135deg, #10B981, #059669); padding:32px; text-align:center;">
      <h1 style="margin:0; font-size:28px; color:#fff;">Anti-gaspi du jour</h1>
      <p style="margin:8px 0 0; color:#D1FAE5;">Quelques produits à consommer en priorité</p>
    </div>
    <div style="padding:32px;">
      <p style="line-height:1.6; color:#D1D5DB; margin-top:0;">
        Hello&nbsp;! Voici les produits de ton frigo qui périment dans les ${opts.daysBefore} prochains jours.
      </p>
      <table style="width:100%; border-collapse:collapse; margin:24px 0;">
        <tbody>
          ${opts.products.map(formatRow).join('')}
        </tbody>
      </table>
      <div style="text-align:center; margin:32px 0;">
        <a href="${APP_URL}/recipes?auto=1"
           style="display:inline-block; background:#10B981; color:#fff; padding:14px 28px; border-radius:12px; text-decoration:none; font-weight:600; margin-right:8px;">
          Générer une recette anti-gaspi
        </a>
      </div>
      <p style="font-size:13px; color:#9CA3AF; line-height:1.5;">
        Tu peux modifier la fréquence ou désactiver ces alertes dans
        <a href="${APP_URL}/settings" style="color:#10B981; text-decoration:none;">tes paramètres</a>.
      </p>
    </div>
    <div style="background:#0A0A0A; padding:16px; text-align:center; font-size:12px; color:#6B7280;">
      © AntiGaspi by JavaChrist — <a href="${APP_URL}" style="color:#6B7280;">${APP_URL.replace(/^https?:\/\//, '')}</a>
    </div>
  </div>
</body>
</html>`
  return { subject, html }
}

async function sendEmail(opts: {
  to: string
  subject: string
  html: string
  apiKey: string
}) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${opts.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: `AntiGaspi <${FROM_EMAIL}>`,
      to: opts.to,
      subject: opts.subject,
      html: opts.html,
    }),
  })
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new Error(data?.message || `Resend HTTP ${res.status}`)
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    if (req.method !== 'POST' && req.method !== 'GET') {
      return new Response(
        JSON.stringify({ error: 'Method not allowed' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 405 },
      )
    }

    const cronSecret = Deno.env.get('CRON_SECRET')
    const provided = req.headers.get('X-Cron-Secret') ?? ''
    if (!cronSecret || provided !== cronSecret) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401 },
      )
    }

    const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')
    if (!RESEND_API_KEY) {
      return new Response(
        JSON.stringify({ error: 'RESEND_API_KEY non configurée' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 },
      )
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    )

    // 1. Tous les users opt-in qui n'ont pas été notifiés récemment
    const cutoff = new Date(
      Date.now() - SKIP_RECENT_HOURS * 60 * 60 * 1000,
    ).toISOString()

    const { data: settings, error: settingsErr } = await supabase
      .from('user_settings')
      .select('user_id, notify_days_before, last_expiration_email_at')
      .eq('notify_expirations', true)

    if (settingsErr) throw settingsErr

    const candidates = (settings ?? []).filter((s) => {
      if (!s.last_expiration_email_at) return true
      return s.last_expiration_email_at < cutoff
    })

    const summary = {
      candidates: candidates.length,
      processed: 0,
      sent: 0,
      skipped_no_products: 0,
      skipped_no_email: 0,
      errors: [] as Array<{ user_id: string; error: string }>,
    }

    for (const setting of candidates) {
      summary.processed += 1
      try {
        // 2. Email du user (admin API)
        const { data: userResp, error: getUserErr } =
          await supabase.auth.admin.getUserById(setting.user_id)
        if (getUserErr || !userResp?.user?.email) {
          summary.skipped_no_email += 1
          continue
        }
        const userEmail = userResp.user.email

        // 3. Households du user
        const { data: memberships } = await supabase
          .from('household_members')
          .select('household_id')
          .eq('user_id', setting.user_id)

        const hhIds = (memberships ?? []).map((m) => m.household_id)
        if (hhIds.length === 0) {
          summary.skipped_no_products += 1
          continue
        }

        // 4. Produits à risque
        const today = new Date()
        today.setUTCHours(0, 0, 0, 0)
        const limit = new Date(today)
        limit.setUTCDate(limit.getUTCDate() + (setting.notify_days_before ?? 3))

        const { data: products, error: prodErr } = await supabase
          .from('products')
          .select('id, name, category, expiry_date, household_id, quantity')
          .in('household_id', hhIds)
          .lte('expiry_date', limit.toISOString().slice(0, 10))
          .order('expiry_date', { ascending: true })

        if (prodErr) throw prodErr
        if (!products || products.length === 0) {
          summary.skipped_no_products += 1
          // On note quand même le passage pour ne pas re-vérifier dans la journée
          await supabase
            .from('user_settings')
            .update({ last_expiration_email_at: new Date().toISOString() })
            .eq('user_id', setting.user_id)
          continue
        }

        // 5. Envoi email
        const { subject, html } = buildEmail({
          email: userEmail,
          products: products as ProductRow[],
          daysBefore: setting.notify_days_before ?? 3,
        })
        await sendEmail({
          to: userEmail,
          subject,
          html,
          apiKey: RESEND_API_KEY,
        })

        // 6. Marque comme notifié
        await supabase
          .from('user_settings')
          .update({ last_expiration_email_at: new Date().toISOString() })
          .eq('user_id', setting.user_id)

        summary.sent += 1
      } catch (e) {
        summary.errors.push({
          user_id: setting.user_id,
          error: e instanceof Error ? e.message : String(e),
        })
      }
    }

    return new Response(JSON.stringify(summary, null, 2), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Erreur' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 },
    )
  }
})
