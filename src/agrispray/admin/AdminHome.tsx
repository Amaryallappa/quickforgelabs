import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Copy, KeyRound } from 'lucide-react'
import { ag, BOT_COLS, newDeviceKey, sha256Hex } from '../lib/db'
import type { Bot, Centre, Chemical, Invoice, Plan, Profile, Subscription } from '../lib/types'
import { Badge, Btn, Card, Field, Spinner, Stat, Table, fmtDate, fmtTime, inputCls, inr, isOnline, num, timeAgo } from '../components/ui'

type Tab = 'overview' | 'bots' | 'centres' | 'people' | 'chemicals' | 'plans' | 'billing' | 'audit'
const TABS: Tab[] = ['overview', 'bots', 'centres', 'people', 'chemicals', 'plans', 'billing', 'audit']

interface Kpis { bots_by_status: Record<string, number>; bots_online: number; acres_7d: number; litres_7d: number; missions_7d: number
  revenue_month: number; unpaid_inr: number; open_tickets: Record<string, number>; overdue_tickets: number; farmers: number; farms: number }

export default function AdminHome() {
  const [tab, setTab] = useState<Tab>('overview')
  return <div className="space-y-4">
    <h1 className="font-display text-xl font-bold text-slate-800">Main service admin</h1>
    <div className="flex gap-1 overflow-x-auto border-b border-slate-200">
      {TABS.map((t) => <button key={t} onClick={() => setTab(t)}
        className={`px-3 py-2 text-sm font-medium capitalize whitespace-nowrap border-b-2 ${tab === t ? 'border-[#00C8E8] text-cyan-700' : 'border-transparent text-slate-500'}`}>{t}</button>)}
    </div>
    {tab === 'overview' && <Overview />}{tab === 'bots' && <Bots />}{tab === 'centres' && <Centres />}{tab === 'people' && <People />}
    {tab === 'chemicals' && <Chemicals />}{tab === 'plans' && <Plans />}{tab === 'billing' && <Billing />}{tab === 'audit' && <Audit />}
  </div>
}

function Overview() {
  const [k, setK] = useState<Kpis | null>(null)
  useEffect(() => { ag.rpc('admin_kpis').then(({ data, error }) => error ? toast.error(error.message) : setK(data as Kpis)) }, [])
  if (!k) return <Spinner />
  const deployed = (k.bots_by_status.active ?? 0) + (k.bots_by_status.installed ?? 0)
  return <div className="space-y-4">
    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
      <Stat label="Bots on farms" value={deployed} sub={`${k.bots_online} online now`} />
      <Stat label="Acres sprayed, 7 days" value={num(k.acres_7d, 1)} sub={`${k.missions_7d} missions, ${num(k.litres_7d, 0)} L`} />
      <Stat label="Billed this month" value={inr(k.revenue_month)} sub={`${inr(k.unpaid_inr)} unpaid`} />
      <Stat label="Open P1 and P2" value={(k.open_tickets.P1 ?? 0) + (k.open_tickets.P2 ?? 0)} sub={`${k.overdue_tickets} past target`} />
    </div>
    <Card title="Fleet by lifecycle state">
      <div className="flex flex-wrap gap-2">{Object.entries(k.bots_by_status).map(([s, n]) => <span key={s} className="flex items-center gap-1.5"><Badge s={s} /><b>{n}</b></span>)}</div>
      <p className="text-sm text-slate-500 mt-3">{k.farmers} farmers, {k.farms} farms. <Link to="/agrispray/centre" className="text-cyan-700">Open fleet view</Link></p>
    </Card>
  </div>
}

function Bots() {
  const [bots, setBots] = useState<Bot[] | null>(null); const [centres, setCentres] = useState<Centre[]>([])
  const [serial, setSerial] = useState(''); const [hw, setHw] = useState('A1'); const [shown, setShown] = useState<{ serial: string; key: string } | null>(null)
  const load = useCallback(async () => {
    const [b, c] = await Promise.all([ag.from('bots').select(BOT_COLS).order('serial'), ag.from('centres').select('*').order('name')])
    setBots((b.data as Bot[]) ?? []); setCentres((c.data as Centre[]) ?? [])
  }, [])
  useEffect(() => { load() }, [load])

  async function register() {
    if (!/^[A-Za-z0-9-]{4,20}$/.test(serial)) return toast.error('Serial: 4 to 20 letters, digits or dashes')
    const key = newDeviceKey()
    const { error } = await ag.rpc('admin_register_bot', { p_serial: serial, p_key_sha256: await sha256Hex(key), p_hw_rev: hw })
    if (error) return toast.error(error.message)
    setShown({ serial: serial.toUpperCase(), key }); setSerial(''); load()
  }
  async function rotate(b: Bot) {
    if (!confirm(`Make a new key for ${b.serial}? The old key stops working at once; the bot must be re-flashed with the new one.`)) return
    const key = newDeviceKey()
    const { error } = await ag.rpc('admin_rotate_bot_key', { p_bot_id: b.id, p_key_sha256: await sha256Hex(key) })
    if (error) return toast.error(error.message)
    setShown({ serial: b.serial, key }); load()
  }
  async function set(b: Bot, patch: { status?: string; centre?: string | null; revoked?: boolean }) {
    const { error } = await ag.rpc('admin_set_bot', { p_bot_id: b.id, p_status: patch.status ?? null,
      p_centre: patch.centre !== undefined ? patch.centre : b.centre_id, p_revoked: patch.revoked ?? null })
    if (error) toast.error(error.message); else load()
  }

  if (!bots) return <Spinner />
  return <div className="space-y-4">
    <Card title="Register a bot">
      <div className="flex flex-wrap gap-2 items-end">
        <Field label="Serial"><input className={inputCls} value={serial} onChange={(e) => setSerial(e.target.value)} placeholder="AS-0001" /></Field>
        <Field label="Hardware revision"><input className={`${inputCls} !w-24`} value={hw} onChange={(e) => setHw(e.target.value)} /></Field>
        <Btn onClick={register}><KeyRound size={16} />Register and make key</Btn>
      </div>
      {shown && <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm">
        <div className="font-semibold">Device key for {shown.serial}. It is shown once and not stored.</div>
        <div className="flex gap-2 items-center mt-1"><code className="font-mono text-xs break-all bg-white border rounded px-2 py-1 flex-1">{shown.key}</code>
          <button className="p-2" onClick={() => navigator.clipboard.writeText(shown.key).then(() => toast.success('Copied'))} aria-label="Copy key"><Copy size={16} /></button></div>
        <div className="text-xs text-slate-600 mt-1">Write it to /etc/agrispray/device.key on the bot's Pi during burn-in, then close this box.</div>
        <Btn kind="ghost" className="mt-2 !min-h-[36px]" onClick={() => setShown(null)}>Done, close</Btn>
      </div>}
    </Card>
    <Card title={`Fleet (${bots.length})`}>
      <Table head={['Bot', 'Status', 'Centre', 'Link', 'Last heard', 'Key', '']} rows={bots.map((b) => [
        <Link className="text-cyan-700 font-semibold" to={`/agrispray/bots/${b.id}`}>{b.serial}</Link>,
        <select className="border rounded px-1 py-1 text-sm" value={b.status} onChange={(e) => set(b, { status: e.target.value })}>
          {['in_stock', 'allocated', 'installed', 'active', 'maintenance', 'returned', 'retired'].map((s) => <option key={s}>{s}</option>)}</select>,
        <select className="border rounded px-1 py-1 text-sm" value={b.centre_id ?? ''} onChange={(e) => set(b, { centre: e.target.value || null, status: b.status === 'in_stock' && e.target.value ? 'allocated' : undefined })}>
          <option value="">None</option>{centres.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>,
        <Badge s={isOnline(b.last_seen_at) ? 'online' : 'offline'} />, timeAgo(b.last_seen_at),
        b.key_revoked ? <Badge s="failed" label="revoked" /> : <Badge s="active" label="valid" />,
        <span className="flex gap-1"><Btn kind="ghost" className="!min-h-[32px] !px-2 text-xs" onClick={() => rotate(b)}>New key</Btn>
          {!b.key_revoked && <Btn kind="danger" className="!min-h-[32px] !px-2 text-xs" onClick={() => confirm(`Revoke ${b.serial}'s key? The bot stops at its next call.`) && set(b, { revoked: true })}>Revoke</Btn>}</span>,
      ])} />
    </Card>
  </div>
}

function Centres() {
  const [list, setList] = useState<Centre[] | null>(null)
  const [f, setF] = useState({ name: '', district: '', state: 'Maharashtra', phone: '', gstin: '' })
  const load = () => ag.from('centres').select('*').order('name').then(({ data }) => setList((data as Centre[]) ?? []))
  useEffect(() => { load() }, [])
  async function add() {
    if (!f.name || !f.district) return toast.error('Name and district are needed')
    const { error } = await ag.from('centres').insert({ ...f, phone: f.phone || null, gstin: f.gstin || null })
    if (error) toast.error(error.message); else { setF({ ...f, name: '', district: '', phone: '', gstin: '' }); load() }
  }
  if (!list) return <Spinner />
  return <div className="space-y-4">
    <Card title="Add an installation centre"><div className="grid sm:grid-cols-5 gap-2 items-end">
      {(['name', 'district', 'state', 'phone', 'gstin'] as const).map((k) => <Field key={k} label={k === 'gstin' ? 'GSTIN' : k[0].toUpperCase() + k.slice(1)}>
        <input className={inputCls} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>)}
    </div><Btn onClick={add} className="mt-3">Add centre</Btn></Card>
    <Card><Table head={['Centre', 'District', 'State', 'Phone', 'Active']} rows={list.map((c) => [c.name, c.district, c.state, c.phone ?? '', c.active ? 'yes' : 'no'])} /></Card>
  </div>
}

function People() {
  const [list, setList] = useState<Profile[] | null>(null); const [centres, setCentres] = useState<Centre[]>([]); const [q, setQ] = useState('')
  const [plans, setPlans] = useState<Plan[]>([]); const [subs, setSubs] = useState<Subscription[]>([])
  const load = useCallback(async () => {
    const [p, c, pl, s] = await Promise.all([ag.from('profiles').select('*').order('created_at', { ascending: false }).limit(500),
      ag.from('centres').select('*'), ag.from('plans').select('*').eq('active', true), ag.from('subscriptions').select('*').in('status', ['active', 'trialing', 'past_due'])])
    setList((p.data as Profile[]) ?? []); setCentres((c.data as Centre[]) ?? []); setPlans((pl.data as Plan[]) ?? []); setSubs((s.data as Subscription[]) ?? [])
  }, [])
  useEffect(() => { load() }, [load])
  async function role(p: Profile, r: string, centre: string | null) {
    if (r === 'admin' && !confirm(`Make ${p.phone} an admin? Admins can see and change everything.`)) return
    const { error } = await ag.rpc('admin_set_role', { p_user: p.id, p_role: r, p_centre: centre })
    if (error) toast.error(error.message); else load()
  }
  async function plan(p: Profile, planId: string) {
    const cur = subs.find((s) => s.farmer_id === p.id)
    if (cur) { const { error } = await ag.from('subscriptions').update({ status: 'cancelled', end_date: new Date().toISOString().slice(0, 10) }).eq('id', cur.id); if (error) return toast.error(error.message) }
    if (planId) { const { error } = await ag.from('subscriptions').insert({ farmer_id: p.id, plan_id: planId }); if (error) return toast.error(error.message) }
    toast.success('Plan changed'); load()
  }
  if (!list) return <Spinner />
  const shownList = list.filter((p) => !q || `${p.phone} ${p.full_name} ${p.village}`.toLowerCase().includes(q.toLowerCase()))
  return <Card title="People" action={<input className="border rounded-lg px-2 py-1 text-sm" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />}>
    <Table head={['Person', 'Role', 'Centre', 'Plan', 'Joined']} rows={shownList.map((p) => [
      <span>{p.full_name ?? '–'}<div className="text-xs text-slate-500">{p.phone}{p.village ? ` · ${p.village}` : ''}</div></span>,
      <select className="border rounded px-1 py-1 text-sm" value={p.role} onChange={(e) => role(p, e.target.value, e.target.value === 'centre' ? (p.centre_id ?? centres[0]?.id ?? null) : p.centre_id)}>
        {['farmer', 'operator', 'centre', 'admin'].map((r) => <option key={r}>{r}</option>)}</select>,
      <select className="border rounded px-1 py-1 text-sm" value={p.centre_id ?? ''} onChange={(e) => role(p, p.role, e.target.value || null)}>
        <option value="">None</option>{centres.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>,
      p.role === 'farmer' ? <select className="border rounded px-1 py-1 text-sm" value={subs.find((s) => s.farmer_id === p.id)?.plan_id ?? ''} onChange={(e) => plan(p, e.target.value)}>
        <option value="">Standard per-acre</option>{plans.map((pl) => <option key={pl.id} value={pl.id}>{pl.name}</option>)}</select> : '',
      fmtDate(p.created_at)])} />
  </Card>
}

function Chemicals() {
  const [list, setList] = useState<Chemical[] | null>(null)
  const empty = { name: '', target: '', mode: 'crop_band', dose_per_ha: 0, unit: 'L', water_l_ha: 500, dap_min: 0, dap_max: 120, phi_days: 0, label_note: '', source: '' }
  const [f, setF] = useState(empty)
  const load = () => ag.from('chemicals').select('*').order('name').then(({ data }) => setList((data as Chemical[]) ?? []))
  useEffect(() => { load() }, [])
  async function add() {
    if (!f.name || !f.target || !f.dose_per_ha || !f.source) return toast.error('Name, target, dose and source are needed. Use the label or a university recommendation.')
    const { error } = await ag.from('chemicals').insert(f)
    if (error) toast.error(error.message); else { setF(empty); load() }
  }
  async function toggle(c: Chemical) { const { error } = await ag.from('chemicals').update({ active: !c.active }).eq('id', c.id); if (error) toast.error(error.message); else load() }
  if (!list) return <Spinner />
  return <div className="space-y-4">
    <Card title="Library">
      <Table head={['Product', 'Mode', 'Dose per ha', 'Crop age', 'Source', '']} rows={list.map((c) => [
        <span>{c.name}<div className="text-xs text-slate-500">{c.target}</div></span>, c.mode.replace('_', ' '), `${c.dose_per_ha} ${c.unit} in ${c.water_l_ha} L`,
        `${c.dap_min} to ${c.dap_max} days`, <span className="text-xs">{c.source}</span>,
        <Btn kind="ghost" className="!min-h-[32px] text-xs" onClick={() => toggle(c)}>{c.active ? 'Withdraw' : 'Restore'}</Btn>])} />
    </Card>
    <Card title="Add a product (label dose only)">
      <div className="grid sm:grid-cols-3 gap-2">
        <Field label="Product"><input className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Target pest or weed"><input className={inputCls} value={f.target} onChange={(e) => setF({ ...f, target: e.target.value })} /></Field>
        <Field label="Spray mode"><select className={inputCls} value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })}>
          <option value="crop_band">Band over cane row</option><option value="crop_canopy">Canopy, scaled by height</option><option value="blanket">Blanket</option></select></Field>
        <Field label="Dose per ha"><div className="flex gap-1"><input type="number" step="0.001" className={inputCls} value={f.dose_per_ha} onChange={(e) => setF({ ...f, dose_per_ha: +e.target.value })} />
          <select className={`${inputCls} !w-20`} value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })}>{['kg', 'L', 'g', 'mL'].map((u) => <option key={u}>{u}</option>)}</select></div></Field>
        <Field label="Water L per ha"><input type="number" className={inputCls} value={f.water_l_ha} onChange={(e) => setF({ ...f, water_l_ha: +e.target.value })} /></Field>
        <Field label="Crop age, days"><div className="flex gap-1"><input type="number" className={inputCls} value={f.dap_min} onChange={(e) => setF({ ...f, dap_min: +e.target.value })} />
          <input type="number" className={inputCls} value={f.dap_max} onChange={(e) => setF({ ...f, dap_max: +e.target.value })} /></div></Field>
        <Field label="Pre-harvest interval, days"><input type="number" className={inputCls} value={f.phi_days} onChange={(e) => setF({ ...f, phi_days: +e.target.value })} /></Field>
        <Field label="Label note"><input className={inputCls} value={f.label_note} onChange={(e) => setF({ ...f, label_note: e.target.value })} /></Field>
        <Field label="Source"><input className={inputCls} value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })} placeholder="CIB label number or university page" /></Field>
      </div><Btn onClick={add} className="mt-3">Add</Btn>
    </Card>
  </div>
}

function Plans() {
  const [list, setList] = useState<Plan[] | null>(null)
  const load = () => ag.from('plans').select('*').order('kind').then(({ data }) => setList((data as Plan[]) ?? []))
  useEffect(() => { load() }, [])
  async function save(p: Plan, price: number) { const { error } = await ag.from('plans').update({ price_inr: price }).eq('id', p.id); if (error) toast.error(error.message); else { toast.success('Price saved'); load() } }
  if (!list) return <Spinner />
  return <Card title="Plans (prices before GST)">
    <Table head={['Plan', 'Kind', 'Price', 'Cap', 'Term']} rows={list.map((p) => [p.name, p.kind,
      <input type="number" defaultValue={p.price_inr} className="border rounded px-2 py-1 w-28" onBlur={(e) => +e.target.value !== Number(p.price_inr) && save(p, +e.target.value)} />,
      p.acre_cap_per_month ? `${p.acre_cap_per_month} acre-sprays a month` : '–', p.term_months ? `${p.term_months} months` : '–'])} />
  </Card>
}

function Billing() {
  const [list, setList] = useState<Invoice[] | null>(null)
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7))
  const load = () => ag.from('invoices').select('*').order('issued_at', { ascending: false }).limit(300).then(({ data }) => setList((data as Invoice[]) ?? []))
  useEffect(() => { load() }, [])
  async function run() {
    if (!confirm(`Make invoices for ${month}? Each farmer with usage or a monthly plan gets one; farmers already invoiced for that month are skipped.`)) return
    const { data, error } = await ag.rpc('generate_monthly_invoices', { p_month: `${month}-01` })
    if (error) toast.error(error.message); else { toast.success(`${data} invoices made`); load() }
  }
  if (!list) return <Spinner />
  const unpaid = list.filter((i) => i.status === 'issued')
  return <div className="space-y-4">
    <Card title="Month-end">
      <div className="flex gap-2 items-end"><Field label="Month"><input type="month" className={inputCls} value={month} onChange={(e) => setMonth(e.target.value)} /></Field><Btn onClick={run}>Make invoices</Btn></div>
      <p className="text-sm text-slate-500 mt-2">{unpaid.length} unpaid, {inr(unpaid.reduce((s, i) => s + Number(i.total_inr), 0))} in all.</p>
    </Card>
    <Card><Table head={['Invoice', 'Period', 'Subtotal', 'GST', 'Total', 'Status']} rows={list.map((i) => [
      <span className="font-mono text-xs">{i.number}</span>, fmtDate(i.period_start), inr(i.subtotal_inr),
      inr(Number(i.cgst_inr) + Number(i.sgst_inr) + Number(i.igst_inr)), inr(i.total_inr), <Badge s={i.status} />])} /></Card>
  </div>
}

function Audit() {
  const [list, setList] = useState<{ id: number; actor: string | null; action: string; entity: string; entity_id: string | null; at: string }[] | null>(null)
  useEffect(() => { ag.from('audit_log').select('*').order('at', { ascending: false }).limit(100).then(({ data }) => setList((data as never) ?? [])) }, [])
  if (!list) return <Spinner />
  return <Card title="Last 100 changes"><Table head={['When', 'Action', 'What', 'By']} rows={list.map((a) => [fmtTime(a.at), a.action, `${a.entity} ${a.entity_id?.slice(0, 8) ?? ''}`, a.actor?.slice(0, 8) ?? 'system'])} /></Card>
}
