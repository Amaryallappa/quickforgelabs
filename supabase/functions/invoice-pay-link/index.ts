// Makes (or returns) a Razorpay UPI payment link for one of the signed-in farmer's invoices.
// Deploy: supabase functions deploy invoice-pay-link
// Secrets: RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET.
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type, apikey, x-client-info' }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors })
  // act as the caller, so row-level security decides whether they may see the invoice
  const asUser = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    db: { schema: 'agrispray' }, global: { headers: { Authorization: req.headers.get('authorization') ?? '' } },
  })
  const { invoice_id } = await req.json()
  const { data: inv, error } = await asUser.from('invoices').select('id, number, total_inr, status, razorpay_payment_link, farmer_id')
    .eq('id', invoice_id).single()
  if (error || !inv) return new Response(JSON.stringify({ error: 'invoice not found' }), { status: 404, headers: cors })
  if (inv.status !== 'issued') return new Response(JSON.stringify({ error: 'invoice is not open' }), { status: 400, headers: cors })
  if (inv.razorpay_payment_link) return new Response(JSON.stringify({ url: inv.razorpay_payment_link }), { headers: cors })

  const auth = btoa(`${Deno.env.get('RAZORPAY_KEY_ID')}:${Deno.env.get('RAZORPAY_KEY_SECRET')}`)
  const r = await fetch('https://api.razorpay.com/v1/payment_links', {
    method: 'POST',
    headers: { authorization: `Basic ${auth}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      amount: Math.round(Number(inv.total_inr) * 100), currency: 'INR', accept_partial: false,
      description: `AgriSpray invoice ${inv.number}`, reference_id: inv.number,
      notes: { invoice_id: inv.id }, upi_link: true,
    }),
  })
  const link = await r.json()
  if (!r.ok) return new Response(JSON.stringify({ error: link.error?.description ?? 'payment link failed' }), { status: 502, headers: cors })
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { db: { schema: 'agrispray' } })
  await admin.from('invoices').update({ razorpay_payment_link: link.short_url }).eq('id', inv.id)
  return new Response(JSON.stringify({ url: link.short_url }), { headers: cors })
})
