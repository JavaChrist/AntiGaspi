// @ts-nocheck
// ============================================================
// Edge Function — send-push (standalone)
// ============================================================
// Envoie une notification Web Push à toutes les subscriptions
// d'un utilisateur. Appelée par le cron `check-expirations` après
// l'envoi de l'email récapitulatif.
//
// Slug attendu : `send-push`. Verify JWT OFF.
// Authentification via header `X-Cron-Secret` uniquement.
//
// Variables requises (Edge Function secrets) :
//   - SUPABASE_URL              (auto-injecté)
//   - SUPABASE_SERVICE_ROLE_KEY (à ajouter manuellement)
//   - CRON_SECRET               (même valeur que check-expirations)
//   - VAPID_PUBLIC_KEY          (clé publique générée via `web-push generate-vapid-keys`)
//   - VAPID_PRIVATE_KEY         (clé privée correspondante)
//   - VAPID_SUBJECT             (mailto:contact@javachrist.fr)
// ============================================================

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

interface PushPayload {
  user_id: string
  title: string
  body: string
  url?: string
  tag?: string
  icon?: string
}

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    status,
  })
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    if (req.method !== 'POST') {
      return jsonResponse({ error: 'Method not allowed' }, 405)
    }

    const cronSecret = Deno.env.get('CRON_SECRET')
    const provided = req.headers.get('X-Cron-Secret') ?? ''
    if (!cronSecret || provided !== cronSecret) {
      return jsonResponse({ error: 'Unauthorized' }, 401)
    }

    const VAPID_PUBLIC_KEY = Deno.env.get('VAPID_PUBLIC_KEY')
    const VAPID_PRIVATE_KEY = Deno.env.get('VAPID_PRIVATE_KEY')
    const VAPID_SUBJECT =
      Deno.env.get('VAPID_SUBJECT') || 'mailto:contact@javachrist.fr'

    if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
      return jsonResponse(
        { error: 'VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY non configurées' },
        500,
      )
    }

    webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY)

    let payload: PushPayload
    try {
      payload = await req.json()
    } catch {
      return jsonResponse({ error: 'Invalid JSON body' }, 400)
    }

    if (!payload?.user_id || !payload?.title || !payload?.body) {
      return jsonResponse(
        { error: 'user_id, title et body sont obligatoires' },
        400,
      )
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    )

    // Vérifie que l'utilisateur a opt-in (push_enabled = true) AVANT
    // d'envoyer pour respecter le RGPD (l'opt-in peut avoir été
    // désactivé sans que la subscription navigateur soit révoquée).
    const { data: settings } = await supabase
      .from('user_settings')
      .select('push_enabled')
      .eq('user_id', payload.user_id)
      .maybeSingle()

    if (!settings?.push_enabled) {
      return jsonResponse({
        sent: 0,
        skipped: 'opt-out',
        user_id: payload.user_id,
      })
    }

    const { data: subscriptions } = await supabase
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth, failure_count')
      .eq('user_id', payload.user_id)

    if (!subscriptions || subscriptions.length === 0) {
      return jsonResponse({
        sent: 0,
        skipped: 'no-subscriptions',
        user_id: payload.user_id,
      })
    }

    const notification = JSON.stringify({
      title: payload.title,
      body: payload.body,
      url: payload.url ?? '/',
      tag: payload.tag ?? 'antigaspi-default',
      icon: payload.icon ?? '/icones/logo-192.png',
    })

    let sent = 0
    let purged = 0
    const errors: Array<{ id: string; status?: number; message: string }> = []

    for (const sub of subscriptions) {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          notification,
        )
        sent += 1
        await supabase
          .from('push_subscriptions')
          .update({ last_used_at: new Date().toISOString(), failure_count: 0 })
          .eq('id', sub.id)
      } catch (err) {
        const status = err?.statusCode || err?.status
        const message =
          err instanceof Error ? err.message : String(err ?? 'unknown')

        // 404/410 = endpoint mort (user a désinstallé la PWA, etc.)
        // → on supprime la ligne pour pas réessayer indéfiniment.
        if (status === 404 || status === 410) {
          await supabase.from('push_subscriptions').delete().eq('id', sub.id)
          purged += 1
        } else {
          // Sinon on incrémente failure_count et on supprime au-delà de 5.
          const nextCount = (sub.failure_count ?? 0) + 1
          if (nextCount > 5) {
            await supabase
              .from('push_subscriptions')
              .delete()
              .eq('id', sub.id)
            purged += 1
          } else {
            await supabase
              .from('push_subscriptions')
              .update({ failure_count: nextCount })
              .eq('id', sub.id)
          }
        }

        errors.push({ id: sub.id, status, message })
      }
    }

    return jsonResponse({
      user_id: payload.user_id,
      total: subscriptions.length,
      sent,
      purged,
      errors,
    })
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Erreur' },
      500,
    )
  }
})
