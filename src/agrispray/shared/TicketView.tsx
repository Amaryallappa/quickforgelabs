import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Lock, Wrench } from 'lucide-react'
import { ag } from '../lib/db'
import { useSession } from '../lib/session'
import type { Ticket, TicketMessage } from '../lib/types'
import { Badge, Btn, Card, Field, Spinner, fmtTime, inputCls } from '../components/ui'

const STATUSES = ['open', 'assigned', 'in_progress', 'waiting_customer', 'resolved', 'closed']

export default function TicketView() {
  const { id } = useParams()
  const { profile } = useSession()
  const staff = profile?.role === 'centre' || profile?.role === 'admin'
  const [t, setT] = useState<Ticket | null>(null)
  const [msgs, setMsgs] = useState<TicketMessage[]>([])
  const [body, setBody] = useState(''); const [internal, setInternal] = useState(false)
  const [visit, setVisit] = useState(''); const [parts, setParts] = useState(''); const [hours, setHours] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const [a, b] = await Promise.all([ag.from('tickets').select('*').eq('id', id!).single(), ag.from('ticket_messages').select('*').eq('ticket_id', id!).order('created_at')])
    setT(a.data as Ticket); setMsgs((b.data as TicketMessage[]) ?? [])
  }, [id])
  useEffect(() => { load() }, [load])

  async function update(patch: Partial<Ticket>) {
    const { error } = await ag.from('tickets').update(patch).eq('id', id!)
    if (error) toast.error(error.message); else load()
  }
  async function send() {
    if (!body.trim()) return
    setBusy(true)
    const { error } = await ag.from('ticket_messages').insert({ ticket_id: id, body: body.trim(), internal: staff && internal, author_id: profile!.id })
    setBusy(false)
    if (error) return toast.error(error.message)
    setBody(''); load()
  }
  async function logVisit() {
    if (!t?.bot_id || !visit.trim()) return toast.error('Describe the work done')
    const partList = parts.split(',').map((p) => p.trim()).filter(Boolean).map((name) => ({ name, qty: 1 }))
    const { error } = await ag.from('service_visits').insert({ ticket_id: t.id, bot_id: t.bot_id, technician_id: profile!.id, kind: 'repair',
      work_done: visit.trim(), parts: partList, hours: hours ? +hours : null })
    if (error) return toast.error(error.message)
    toast.success('Visit logged'); setVisit(''); setParts(''); setHours('')
    if (t.status !== 'resolved') update({ status: 'in_progress' })
  }

  if (!t) return <Spinner />
  return <div className="space-y-4 max-w-3xl">
    <div>
      <div className="text-sm text-slate-500">Ticket {t.number} · {t.category}{t.fault_code ? ` · ${t.fault_code}` : ''}</div>
      <h1 className="font-display text-xl font-bold text-slate-800">{t.title}</h1>
      <div className="flex flex-wrap gap-2 mt-2 items-center text-sm">
        <Badge s={t.priority} /><Badge s={t.status} />
        {t.sla_due_at && !t.resolved_at && <span className="text-slate-500">Target {fmtTime(t.sla_due_at)}</span>}
        {t.bot_id && staff && <Link className="text-cyan-700" to={`/agrispray/bots/${t.bot_id}`}>Open bot</Link>}
        {t.mission_id && <Link className="text-cyan-700" to={`/agrispray/missions/${t.mission_id}`}>Open mission and video</Link>}
      </div>
    </div>
    {t.description && <Card><p className="text-sm whitespace-pre-wrap">{t.description}</p></Card>}

    {staff && <Card title="Handle">
      <div className="grid sm:grid-cols-3 gap-3">
        <Field label="Status"><select className={inputCls} value={t.status} onChange={(e) => update({ status: e.target.value })}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></Field>
        <Field label="Priority"><select className={inputCls} value={t.priority} onChange={(e) => update({ priority: e.target.value as Ticket['priority'] })}>{['P1', 'P2', 'P3', 'P4'].map((s) => <option key={s}>{s}</option>)}</select></Field>
        <div className="flex items-end"><Btn kind="ghost" className="w-full" onClick={() => update({ assigned_to: profile!.id })} disabled={t.assigned_to === profile!.id}>{t.assigned_to === profile!.id ? 'Assigned to you' : 'Assign to me'}</Btn></div>
      </div>
    </Card>}

    <Card title="Conversation">
      <ul className="space-y-2 mb-3">
        {msgs.map((m) => <li key={m.id} className={`rounded-xl px-3 py-2 text-sm ${m.internal ? 'bg-amber-50 border border-amber-200' : m.author_id === profile?.id ? 'bg-cyan-50' : 'bg-slate-50'}`}>
          <div className="text-[11px] text-slate-500 mb-0.5">{m.author_id === profile?.id ? 'You' : 'Them'} · {fmtTime(m.created_at)}{m.internal ? ' · staff note' : ''}</div>
          <div className="whitespace-pre-wrap">{m.body}</div>
        </li>)}
        {!msgs.length && <li className="text-sm text-slate-500">No messages yet.</li>}
      </ul>
      <textarea className={`${inputCls} py-2 min-h-[80px]`} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write a message" />
      <div className="flex items-center justify-between mt-2">
        {staff ? <label className="text-sm flex items-center gap-1.5"><input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} /><Lock size={14} />Staff only</label> : <span />}
        <Btn onClick={send} busy={busy}>Send</Btn>
      </div>
      {!staff && t.status === 'resolved' && <Btn kind="ghost" className="w-full mt-3" onClick={() => update({ status: 'closed' })}>It is fixed, close this</Btn>}
    </Card>

    {staff && t.bot_id && <Card title={<span className="flex items-center gap-1.5"><Wrench size={16} />Log a service visit</span>}>
      <div className="space-y-3">
        <Field label="Work done"><textarea className={`${inputCls} py-2`} value={visit} onChange={(e) => setVisit(e.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Parts used" hint="Comma separated"><input className={inputCls} value={parts} onChange={(e) => setParts(e.target.value)} placeholder="nozzle XR110015, valve" /></Field>
          <Field label="Hours on site"><input type="number" step="0.5" className={inputCls} value={hours} onChange={(e) => setHours(e.target.value)} /></Field>
        </div>
        <Btn kind="ghost" onClick={logVisit}>Save visit</Btn>
      </div>
    </Card>}
  </div>
}
