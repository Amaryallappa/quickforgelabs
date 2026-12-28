import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { ag, BOT_COLS } from '../lib/db'
import { useSession } from '../lib/session'
import type { Bot, BotCommand, Mission } from '../lib/types'
import { Badge, Btn, Card, Spinner, Stat, Table, fmtTime, inputCls, isOnline, num, timeAgo } from '../components/ui'

interface Beat { at: string; state: string | null; battery_pct: number | null; tank_l: number | null; pi_temp_c: number | null; faults: { code: string }[] }
interface Visit { id: string; kind: string; visited_at: string; work_done: string; parts: { name: string }[]; hours: number | null }
interface Hist { id: number; from_status: string | null; to_status: string; at: string }

const STAFF_CMDS = ['pause', 'resume', 'return_to_dock', 'upload_logs', 'reboot', 'update_firmware']

export default function BotView() {
  const { id } = useParams()
  const { profile } = useSession()
  const [b, setB] = useState<Bot | null>(null)
  const [beats, setBeats] = useState<Beat[]>([]); const [cmds, setCmds] = useState<BotCommand[]>([])
  const [missions, setMissions] = useState<Mission[]>([]); const [visits, setVisits] = useState<Visit[]>([]); const [hist, setHist] = useState<Hist[]>([])
  const [cmd, setCmd] = useState('upload_logs'); const [fw, setFw] = useState('')
  const [status, setStatus] = useState('')

  const load = useCallback(async () => {
    const [a, h, c, m, v, s] = await Promise.all([
      ag.from('bots').select(BOT_COLS).eq('id', id!).single(),
      ag.from('bot_heartbeats').select('at, state, battery_pct, tank_l, pi_temp_c, faults').eq('bot_id', id!).order('at', { ascending: false }).limit(40),
      ag.from('bot_commands').select('*').eq('bot_id', id!).order('created_at', { ascending: false }).limit(20),
      ag.from('missions').select('*').eq('bot_id', id!).order('started_at', { ascending: false }).limit(20),
      ag.from('service_visits').select('*').eq('bot_id', id!).order('visited_at', { ascending: false }),
      ag.from('bot_status_history').select('*').eq('bot_id', id!).order('at', { ascending: false }),
    ])
    setB(a.data as Bot); setStatus((a.data as Bot)?.status ?? ''); setBeats((h.data as Beat[]) ?? []); setCmds((c.data as BotCommand[]) ?? [])
    setMissions((m.data as Mission[]) ?? []); setVisits((v.data as Visit[]) ?? []); setHist((s.data as Hist[]) ?? [])
  }, [id])
  useEffect(() => { load() }, [load])

  async function send() {
    if (cmd === 'reboot' && !confirm('Reboot the bot? It stops any job in progress.')) return
    const payload = cmd === 'update_firmware' ? { version: fw } : {}
    const { error } = await ag.rpc('send_bot_command', { p_bot_id: id, p_type: cmd, p_payload: payload })
    if (error) toast.error(error.message); else { toast.success('Queued for the next check-in'); load() }
  }
  async function setLifecycle() {
    const { error } = await ag.from('bots').update({ status }).eq('id', id!)
    if (error) toast.error(error.message); else { toast.success('Status changed'); load() }
  }

  if (!b) return <Spinner />
  const st = b.last_state ?? {}
  const cmds_ok = profile?.role === 'admin' ? STAFF_CMDS : STAFF_CMDS.filter((c) => c !== 'update_firmware')
  return <div className="space-y-4">
    <div className="flex items-center justify-between gap-3">
      <div><h1 className="font-display text-xl font-bold text-slate-800">Bot {b.serial}</h1>
        <div className="text-sm text-slate-500">Hardware {b.hw_rev} · Pi {b.firmware_pi ?? '?'} · controller {b.firmware_mcu ?? '?'}</div></div>
      <div className="flex gap-1.5"><Badge s={b.status} /><Badge s={isOnline(b.last_seen_at) ? 'online' : 'offline'} /></div>
    </div>
    <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
      <Stat label="State" value={st.state ?? '–'} sub={`heard ${timeAgo(b.last_seen_at)}`} />
      <Stat label="Battery" value={`${num(st.battery_pct, 0)}%`} /><Stat label="Tank" value={`${num(st.tank_l, 1)} L`} />
      <Stat label="Pi temperature" value={`${num(st.pi_temp_c, 0)} °C`} />
      <Stat label="Faults" value={st.faults?.length ?? 0} sub={st.faults?.map((f) => f.code).join(', ')} />
    </div>
    <div className="grid md:grid-cols-2 gap-4">
      <Card title="Send a command">
        <div className="flex gap-2"><select className={inputCls} value={cmd} onChange={(e) => setCmd(e.target.value)}>{cmds_ok.map((c) => <option key={c}>{c}</option>)}</select>
          {cmd === 'update_firmware' && <input className={inputCls} placeholder="version" value={fw} onChange={(e) => setFw(e.target.value)} />}
          <Btn onClick={send}>Send</Btn></div>
        <p className="text-xs text-slate-500 mt-2">Firmware installs only while docked, and rolls back if its self-test fails.</p>
        <Table head={['Command', 'Status', 'Sent', 'Result']} rows={cmds.map((c) => [c.type, <Badge s={c.status} />, fmtTime(c.created_at), c.detail ?? ''])} empty="No commands yet." />
      </Card>
      <Card title="Lifecycle">
        <div className="flex gap-2"><select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value)}>
          {['allocated', 'installed', 'active', 'maintenance', 'returned', ...(profile?.role === 'admin' ? ['in_stock', 'retired'] : [])].map((s) => <option key={s}>{s}</option>)}</select>
          <Btn kind="ghost" onClick={setLifecycle} disabled={status === b.status}>Change</Btn></div>
        <ul className="text-sm mt-3 space-y-1">{hist.map((h) => <li key={h.id}>{fmtTime(h.at)}: {h.from_status ?? 'new'} to <b>{h.to_status}</b></li>)}</ul>
      </Card>
    </div>
    <Card title="Health, last 40 check-ins">
      <Table head={['Time', 'State', 'Battery', 'Tank', 'Pi °C', 'Faults']} rows={beats.map((h) => [fmtTime(h.at), h.state ?? '', `${num(h.battery_pct, 0)}%`, `${num(h.tank_l, 1)} L`, num(h.pi_temp_c, 0), h.faults?.map((f) => f.code).join(', ')])} />
    </Card>
    <div className="grid md:grid-cols-2 gap-4">
      <Card title="Missions"><Table head={['Started', 'Status', 'Litres', 'Covered']} rows={missions.map((m) => [
        <Link className="text-cyan-700" to={`/agrispray/missions/${m.id}`}>{fmtTime(m.started_at)}</Link>, <Badge s={m.status} />, num(m.litres_used, 0), m.coverage_pct != null ? `${num(m.coverage_pct, 0)}%` : '–'])} /></Card>
      <Card title="Service visits"><Table head={['When', 'Kind', 'Work', 'Parts']} rows={visits.map((v) => [fmtTime(v.visited_at), v.kind, v.work_done, v.parts?.map((p) => p.name).join(', ')])} /></Card>
    </div>
  </div>
}
