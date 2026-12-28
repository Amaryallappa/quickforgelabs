import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Plus } from 'lucide-react'
import { ag, BOT_COLS } from '../lib/db'
import { useSession } from '../lib/session'
import type { Bot, Ticket } from '../lib/types'
import { Badge, Btn, Card, Field, Spinner, Table, inputCls, timeAgo } from '../components/ui'

const CATS = [['hardware', 'Bot is damaged or makes noise'], ['navigation', 'Bot leaves the row or gets stuck'], ['spray', 'Spraying looks wrong'],
  ['charging', 'Battery or dock'], ['app', 'This app'], ['billing', 'Bill or payment'], ['other', 'Something else']] as const

export default function Tickets() {
  const { profile } = useSession()
  const [qs] = useSearchParams()
  const nav = useNavigate()
  const staff = profile?.role === 'centre' || profile?.role === 'admin'
  const [list, setList] = useState<Ticket[] | null>(null)
  const [bots, setBots] = useState<Bot[]>([])
  const [show, setShow] = useState(qs.get('new') === '1')
  const [filter, setFilter] = useState(staff ? 'open' : 'all')
  const [cat, setCat] = useState('navigation'); const [title, setTitle] = useState(''); const [desc, setDesc] = useState('')
  const [botId, setBotId] = useState(qs.get('bot') ?? ''); const [busy, setBusy] = useState(false)

  useEffect(() => {
    let q = ag.from('tickets').select('*').order('created_at', { ascending: false }).limit(200)
    if (filter === 'open') q = q.not('status', 'in', '(resolved,closed)')
    q.then(({ data }) => setList((data as Ticket[]) ?? []))
    ag.from('bots').select(BOT_COLS).then(({ data }) => setBots((data as Bot[]) ?? []))
  }, [filter])

  async function create() {
    if (!title.trim()) return toast.error('Say in a few words what is wrong')
    setBusy(true)
    const { data, error } = await ag.from('tickets').insert({
      category: cat, title: title.trim(), description: desc || null, bot_id: botId || null,
      mission_id: qs.get('mission') || null, source: staff ? (profile!.role === 'admin' ? 'admin' : 'centre') : 'farmer',
      priority: cat === 'billing' || cat === 'app' ? 'P4' : 'P3',
    }).select('id').single()
    setBusy(false)
    if (error) return toast.error(error.message)
    toast.success('Sent to your installation centre'); nav(`/agrispray/tickets/${data!.id}`)
  }

  if (!list) return <Spinner />
  const overdue = (t: Ticket) => t.sla_due_at && !['resolved', 'closed'].includes(t.status) && Date.parse(t.sla_due_at) < Date.now()
  return <div className="space-y-4">
    <div className="flex items-center justify-between gap-3">
      <h1 className="font-display text-xl font-bold text-slate-800">{staff ? 'Tickets' : 'Help and problems'}</h1>
      <div className="flex gap-2">
        <select className="border border-slate-200 rounded-lg px-2 text-sm" value={filter} onChange={(e) => setFilter(e.target.value)}><option value="open">Open</option><option value="all">All</option></select>
        <Btn onClick={() => setShow(!show)} className="!min-h-[40px]"><Plus size={16} />New</Btn>
      </div>
    </div>
    {show && <Card title="Report a problem">
      <div className="space-y-3">
        <Field label="What kind of problem"><select className={inputCls} value={cat} onChange={(e) => setCat(e.target.value)}>
          {CATS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        {!!bots.length && <Field label="Which bot"><select className={inputCls} value={botId} onChange={(e) => setBotId(e.target.value)}>
          <option value="">Not about a bot</option>{bots.map((b) => <option key={b.id} value={b.id}>{b.serial}</option>)}</select></Field>}
        <Field label="In a few words"><input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Bot stopped in row 12" /></Field>
        <Field label="More detail (optional)"><textarea className={`${inputCls} py-2 min-h-[90px]`} value={desc} onChange={(e) => setDesc(e.target.value)} /></Field>
        <Btn onClick={create} busy={busy} className="w-full">Send</Btn>
      </div>
    </Card>}
    <Card>
      <Table head={['#', 'Problem', 'Priority', 'Status', 'Opened']} rows={list.map((t) => [
        <Link to={`/agrispray/tickets/${t.id}`} className="text-cyan-700 font-semibold">{t.number}</Link>,
        <Link to={`/agrispray/tickets/${t.id}`}>{t.title}<div className="text-xs text-slate-500">{t.category}{t.source === 'bot' ? ' · opened by the bot' : ''}</div></Link>,
        <Badge s={t.priority} />,
        <span className="flex flex-col gap-1"><Badge s={t.status} />{overdue(t) && <Badge s="failed" label="past target" />}</span>,
        timeAgo(t.created_at),
      ])} empty="No tickets." />
    </Card>
  </div>
}
