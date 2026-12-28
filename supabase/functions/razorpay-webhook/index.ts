// Razorpay webhook: marks invoices paid and keeps subscription status in step.
// Deploy: supabase functions deploy razorpay-webhook --no-verify-jwt
// Secret: RAZORPAY_WEBHOOK_SECRET (the secret set on the webhook in the Razorpay dashboard).
import { createClient } from 'npm:@supabase/supabase-js@2'

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  db: { schema: 'agrispray' }, auth: { persistSession: false },
})

async function hmacHex(secret: string, body: string) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(body))
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false
  let d = 0
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return d === 0
}

const SUB_STATUS: Record<string, string> = {
  'subscription.activated': 'active', 'subscription.charged': 'active', 'subscription.resumed': 'active',
  'subscription.pending': 'past_due', 'subscription.halted': 'past_due',
  'subscription.paused': 'paused', 'subscription.cancelled': 'cancelled', 'subscription.completed': 'cancelled',
}

Deno.serve(async (req) => {
  const raw = await req.text()
  const sig = req.headers.get('x-razorpay-signature') ?? ''
  if (!safeEqual(await hmacHex(Deno.env.get('RAZORPAY_WEBHOOK_SECRET')!, raw), sig)) return new Response('bad signature', { status: 401 })
  const evt = JSON.parse(raw)
  const type: string = evt.event

  if (type === 'payment_link.paid') {
    const link = evt.payload.payment_link.entity
    const payment = evt.payload.payment?.entity
    const invoiceId = link.notes?.invoice_id
    if (invoiceId) {
      await db.from('invoices').update({ status: 'paid', paid_at: new Date().toISOString(), razorpay_payment_id: payment?.id ?? null })
        .eq('id', invoiceId).eq('status', 'issued')
      await db.from('audit_log').insert({ action: 'invoice_paid', entity: 'invoice', entity_id: invoiceId, data: { payment: payment?.id } })
    }
  } else if (type in SUB_STATUS) {
    const sub = evt.payload.subscription.entity
    await db.from('subscriptions').update({ status: SUB_STATUS[type] }).eq('razorpay_subscription_id', sub.id)
  }
  return new Response('ok')
})
