import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { ag, BOT_COLS, supabase } from '../lib/db'
import { useSession } from '../lib/session'
import type { Bot, Farm, Ticket } from '../lib/types'
import { Badge, Btn, Card, Field, Fresh, Spinner, Stat, Table, inputCls, isOnline, num, timeAgo } from '../components/ui'

export default function CentreHome() {
  const { profile } = useSession()
  const [bots, setBots] = useState<Bot[] | null>(null)
  const [farms, setFarms] = useState<Farm[]>([])
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [at, setAt] = useState<Date | null>(null)
  const [inst, setInst] = useState({ bot: '', farm: '', commission: false, notes: '' })
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const [b, f, t] = await Promise.all([
      ag.from('bots').select(BOT_COLS).order('serial'),
      ag.from('farms').select('*').order('name'),
      ag.from('tickets').select('*').not('status', 'in', '(resolved,closed)').order('priority').order('created_at'),
    ])
    setBots((b.data as Bot[]) ?? []); setFarms((f.data as Farm[]) ?? []); setTickets((t.data as Ticket[]) ?? []); setAt(new Date())
  }, [])
  useEffect(() => {
    load()
    const ch = supabase.channel('centre').on('postgres_changes', { event: '*', schema: 'agrispray', table: 'tickets' }, load)
      .on('postgres_changes', { event: 'UPDATE', schema: 'agrispray', table: 'bots' }, (p) =>
        setBots((bs) => bs?.map((b) => (b.id === (p.new as Bot).id ? { ...b, ...(p.new as Bot) } : b)) ?? bs)).subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [load])

  async function install() {
    if (!inst.bot || !inst.farm) return toast.error('Pick a bot and a farm')
    setBusy(true)
    const { error } = await ag.rpc('install_bot', { p_bot_id: inst.bot, p_farm_id: inst.farm, p_commission: inst.commission, p_notes: inst.notes || null })
    setBusy(false)
    if (error) return toast.error(error.message)
    toast.success(inst.commission ? 'Bot commissioned and live for the farmer' : 'Bot installed; commission it after the test lane')
    setInst({ bot: '', farm: '', commission: false, notes: '' }); load()
  }

  if (!bots) return <Spinner />
  const deployed = bots.filter((b) => ['installed', 'active', 'maintenance'].includes(b.status))
  const attention = deployed.filter((b) => !isOnline(b.last_seen_at) && b.status === 'active' || (b.last_state?.faults?.length ?? 0) > 0 || (b.last_state?.battery_pct ?? 100) < 20)
  const p12 = tickets.filter((t) => t.priority === 'P1' || t.priority === 'P2')
  const free = bots.filter((b) => ['allocated', 'installed', 'returned'].includes(b.status))
  const farmName = (id: string | null) => farms.find((f) => f.id === id)?.name ?? '–'

  return <div className="space-y-4">
    <div className="flex items-center justify-between">
      <h1 className="font-display text-xl font-bold text-slate-800">{profile?.role === 'admin' ? 'Fleet' : 'Installation centre'}</h1>
      <Fresh at={at} onRefresh={load} />
    </div>
    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
      <Stat label="Bots on farms" value={deployed.length} sub={`${deployed.filter((b) => isOnline(b.last_seen_at)).length} online now`} />
      <Stat label="Need attention" value={attention.length} sub="offline, fault or low battery" />
      <Stat label="P1 and P2 open" value={p12.length} sub={`${tickets.length} open in all`} />
      <Stat label="Farms" value={farms.length} sub={`${num(farms.reduce((s, f) => s + Number(f.area_acres), 0), 1)} acres`} />
    </div>

    <Card title="Open tickets" action={<Link to="/agrispray/tickets" className="text-sm text-cyan-700">All tickets</Link>}>
      <Table head={['#', 'Problem', 'Bot', 'Priority', 'Opened']} rows={tickets.slice(0, 10).map((t) => [
        <Link className="text-cyan-700 font-semibold" to={`/agrispray/tickets/${t.id}`}>{t.number}</Link>, t.title,
        bots.find((b) => b.id === t.bot_id)?.serial ?? '–', <Badge s={t.priority} />, timeAgo(t.created_at)])} empty="No open tickets." />
    </Card>

    <Card title="Bots">
      <Table head={['Bot', 'Farm', 'Status', 'Link', 'Battery', 'Tank', 'Last heard']} rows={bots.map((b) => [
        <Link className="text-cyan-700 font-semibold" to={`/agrispray/bots/${b.id}`}>{b.serial}</Link>, farmName(b.farm_id), <Badge s={b.status} />,
        <Badge s={isOnline(b.last_seen_at) ? 'online' : 'offline'} />, b.last_state?.battery_pct != null ? `${num(b.last_state.battery_pct, 0)}%` : '–',
        b.last_state?.tank_l != null ? `${num(b.last_state.tank_l, 1)} L` : '–', timeAgo(b.last_seen_at)])} empty="No bots allocated to this centre yet." />
    </Card>

    <Card title="Install or commission a bot">
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Bot"><select className={inputCls} value={inst.bot} onChange={(e) => setInst({ ...inst, bot: e.target.value })}>
          <option value="">Choose…</option>{free.map((b) => <option key={b.id} value={b.id}>{b.serial} ({b.status})</option>)}</select></Field>
        <Field label="Farm"><select className={inputCls} value={inst.farm} onChange={(e) => setInst({ ...inst, farm: e.target.value })}>
          <option value="">Choose…</option>{farms.map((f) => <option key={f.id} value={f.id}>{f.name}{f.village ? `, ${f.village}` : ''}</option>)}</select></Field>
        <Field label="Notes"><input className={inputCls} value={inst.notes} onChange={(e) => setInst({ ...inst, notes: e.target.value })} placeholder="Dock on north-east corner, 4G 3 bars" /></Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={inst.commission} onChange={(e) => setInst({ ...inst, commission: e.target.checked })} />
          Test lane done, nozzles calibrated, farmer trained: make it live</label>
      </div>
      <Btn onClick={install} busy={busy} className="mt-3">Save</Btn>
    </Card>
  </div>
}
