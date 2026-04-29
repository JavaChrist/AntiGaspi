// ============================================================
// Edge Function — send-email
// ============================================================
// Wrapper Resend pour envoyer des emails transactionnels JavaChrist.
// Validation Zod obligatoire (CLAUDE.md §12).
//
// Usage côté client :
//   await supabase.functions.invoke('send-email', {
//     body: { to: 'user@example.com', subject: '...', html: '<p>...</p>' }
//   })
// ============================================================

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { z } from 'https://deno.land/x/zod@v3.23.8/mod.ts'
import { corsHeaders } from '../_shared/cors.ts'

const EmailSchema = z.object({
  to: z.string().email(),
  subject: z.string().min(1).max(200),
  html: z.string().min(1),
  replyTo: z.string().email().optional(),
})

serve(async (req) => {
  // CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const body = await req.json()
    const { to, subject, html, replyTo } = EmailSchema.parse(body)

    const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')
    const FROM_EMAIL = Deno.env.get('RESEND_FROM_EMAIL') ?? 'noreply@javachrist.fr'

    if (!RESEND_API_KEY) {
      throw new Error('RESEND_API_KEY non configuré')
    }

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: `JavaChrist <${FROM_EMAIL}>`,
        to,
        subject,
        html,
        reply_to: replyTo,
      }),
    })

    const data = await res.json()
    if (!res.ok) {
      throw new Error(data.message || 'Erreur Resend')
    }

    return new Response(JSON.stringify({ success: true, id: data.id }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Erreur inconnue' }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      }
    )
  }
})
