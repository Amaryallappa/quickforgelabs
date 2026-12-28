import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { ag, supabase } from '../lib/db'
import type { Invoice, Subscription, UsageRecord, Plan } from '../lib/types'
import { Badge, Btn, Card, Spinner, Table, fmtDate, inr, num } from '../components/ui'

export default function Billing() {
  const [sub, setSub] = useState<(Subscription & { plans: Plan }) | null | undefined>(undefined)
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [usage, setUsage] = useState<UsageRecord[]>([])
  const [busy, setBusy] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([
      ag.from('subscriptions').select('*, plans(*)').order('start_date', { ascending: false }).limit(1),
      ag.from('invoices').select('*').order('period_start', { ascending: false }),
      ag.from('usage_records').select('*').is('invoice_id', null).order('created_at', { ascending: false }),
    ]).then(([s, i, u]) => { setSub(((s.data as never[]) ?? [])[0] ?? null); setInvoices((i.data as Invoice[]) ?? []); setUsage((u.data as UsageRecord[]) ?? []) })
  }, [])

  async function pay(inv: Invoice) {
    if (inv.razorpay_payment_link) return void window.open(inv.razorpay_payment_link, '_blank', 'noopener')
    setBusy(inv.id)
    const { data, error } = await supabase.functions.invoke('invoice-pay-link', { body: { invoice_id: inv.id } })
    setBusy(null)
    if (error || !data?.url) return toast.error(error?.message ?? data?.error ?? 'Could not make a payment link')
    window.open(data.url, '_blank', 'noopener')
  }

  if (sub === undefined) return <Spinner />
  const pending = usage.reduce((s, u) => s + Number(u.amount_inr), 0)
  return <div className="space-y-4">
    <h1 className="font-display text-xl font-bold text-slate-800">Bills</h1>
    <Card title="Your plan">
      {sub ? <div className="text-sm space-y-1">
        <div className="flex items-center gap-2"><b>{sub.plans.name}</b><Badge s={sub.status} /></div>
        <div>{sub.plans.kind === 'per_acre' ? `${inr(sub.plans.price_inr)} per acre per spray` : `${inr(sub.plans.price_inr)} a month`}{sub.plans.acre_cap_per_month ? `, up to ${sub.plans.acre_cap_per_month} acre-sprays a month` : ''}, plus GST</div>
        <div className="text-slate-500">Since {fmtDate(sub.start_date)}{sub.plans.notes ? ` · ${sub.plans.notes}` : ''}</div>
      </div> : <p className="text-sm text-slate-600">No plan yet. Jobs are billed per acre at the standard rate; your installation centre can move you to a monthly plan.</p>}
    </Card>
    <Card title="This month so far">
      <p className="text-sm">{num(usage.reduce((s, u) => s + Number(u.acres), 0), 2)} acres sprayed, {inr(pending)} before GST. This goes on next month's bill.</p>
    </Card>
    <Card title="Invoices">
      <Table head={['Invoice', 'Period', 'Total', 'Status', '']} rows={invoices.map((i) => [
        <span className="font-mono text-xs">{i.number}</span>, `${fmtDate(i.period_start)}`, inr(i.total_inr), <Badge s={i.status} />,
        i.status === 'issued' ? <Btn kind="primary" busy={busy === i.id} onClick={() => pay(i)} className="!min-h-[36px]">Pay by UPI</Btn> : i.paid_at ? `Paid ${fmtDate(i.paid_at)}` : '',
      ])} empty="No invoices yet." />
    </Card>
  </div>
}
