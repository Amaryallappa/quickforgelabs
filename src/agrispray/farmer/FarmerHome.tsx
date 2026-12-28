import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Sprout, CalendarClock, ChevronRight, Pencil } from 'lucide-react'
import { ag, BOT_COLS, supabase } from '../lib/db'
import { useSession } from '../lib/session'
import { t } from '../lib/i18n'
import type { Bot, Farm, Job, Mission } from '../lib/types'
import BotPanel from '../components/BotPanel'
import { Badge, Card, Empty, Fresh, Spinner, fmtDate, fmtTime, num, inr } from '../components/ui'

export default function FarmerHome() {
  const { profile } = useSession()
  const lang = profile?.language ?? 'en'
  const [farms, setFarms] = useState<Farm[] | null>(null)
  const [bots, setBots] = useState<Bot[]>([])
  const [jobs, setJobs] = useState<Job[]>([])
  const [missions, setMissions] = useState<(Mission & { jobs: { farm_id: string; chemicals: { name: string } } })[]>([])
  const [at, setAt] = useState<Date | null>(null)

  const load = useCallback(async () => {
    const [f, b, j, m] = await Promise.all([
      ag.from('farms').select('*').order('created_at'),
      ag.from('bots').select(BOT_COLS),
      ag.from('jobs').select('*, chemicals(name, target, mode), farms(name)').in('status', ['scheduled', 'dispatched', 'running', 'paused']).order('scheduled_date').limit(10),
      ag.from('missions').select('*, jobs(farm_id, chemicals(name))').order('started_at', { ascending: false }).limit(8),
    ])
    setFarms((f.data as Farm[]) ?? []); setBots((b.data as Bot[]) ?? []); setJobs((j.data as Job[]) ?? [])
    setMissions((m.data as never) ?? []); setAt(new Date())
  }, [])

  useEffect(() => {
    load()
    const ch = supabase.channel('farmer-bots')
      .on('postgres_changes', { event: 'UPDATE', schema: 'agrispray', table: 'bots' }, (p) =>
        setBots((bs) => bs.map((b) => (b.id === (p.new as Bot).id ? { ...b, ...(p.new as Bot) } : b))))
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [load])

  if (!farms) return <Spinner />
  if (!farms.length) return <Card>
    <div className="text-center py-8">
      <Sprout className="mx-auto text-[#00C8E8] mb-3" size={40} />
      <p className="text-slate-700 font-semibold mb-4">{t('no_farm', lang)}</p>
      <Link to="/agrispray/farms/new" className="inline-flex items-center gap-2 min-h-[48px] px-5 rounded-xl bg-[#00C8E8] text-white font-semibold"><Plus size={18} />{t('add_farm', lang)}</Link>
    </div>
  </Card>

  return <div className="space-y-4">
    <div className="flex items-center justify-between">
      <h1 className="font-display text-xl font-bold text-slate-800">{t('farms', lang)}</h1>
      <Fresh at={at} onRefresh={load} />
    </div>

    {farms.map((farm) => {
      const bot = bots.find((b) => b.farm_id === farm.id)
      const next = jobs.find((j) => j.farm_id === farm.id)
      return <Card key={farm.id} title={<span>{farm.name} <span className="text-sm font-normal text-slate-500">· {num(farm.area_acres, 2)} acres{farm.village ? ` · ${farm.village}` : ''}</span></span>}
        action={<Link to={`/agrispray/farms/${farm.id}/edit`} className="p-2 text-slate-500" aria-label="Edit farm"><Pencil size={16} /></Link>}>
        <div className="grid md:grid-cols-2 gap-4">
          <div>{bot ? <BotPanel bot={bot} lang={lang} onChange={load} />
            : <Empty>No bot installed yet. Your installation centre will set it up after a site visit.</Empty>}</div>
          <div className="space-y-3">
            <div className="text-sm font-semibold text-slate-700 flex items-center gap-1.5"><CalendarClock size={16} />{t('next_job', lang)}</div>
            {next ? <div className="rounded-xl border border-slate-200 p-3 text-sm">
              <div className="flex justify-between"><span className="font-semibold">{next.chemicals?.name}</span><Badge s={next.status} /></div>
              <div className="text-slate-600">{fmtDate(next.scheduled_date)}, {next.window_start.slice(0, 5)} to {next.window_end.slice(0, 5)}</div>
              {next.estimate && <div className="text-slate-500 text-xs mt-1">About {num(next.estimate.spray_litres, 0)} L of spray, {num(next.estimate.product, 2)} {next.estimate.unit} of product, {inr(next.estimate.price_inr)}</div>}
            </div> : <Empty>No job booked.</Empty>}
            <Link to={`/agrispray/jobs/new?farm=${farm.id}`} className="flex items-center justify-center gap-2 min-h-[48px] rounded-xl bg-[#00C8E8] text-white font-semibold"><Plus size={18} />{t('new_job', lang)}</Link>
          </div>
        </div>
      </Card>
    })}

    <Link to="/agrispray/farms/new" className="flex items-center justify-center gap-2 min-h-[48px] rounded-xl border border-dashed border-slate-300 text-slate-600 font-medium"><Plus size={18} />{t('add_farm', lang)}</Link>

    <Card title={t('recent', lang)}>
      {missions.length ? <ul className="divide-y divide-slate-100">
        {missions.map((m) => <li key={m.id}><Link to={`/agrispray/missions/${m.id}`} className="flex items-center gap-3 py-3">
          <div className="flex-1">
            <div className="font-medium text-slate-800">{m.jobs?.chemicals?.name} · {farms.find((f) => f.id === m.jobs?.farm_id)?.name}</div>
            <div className="text-xs text-slate-500">{fmtTime(m.started_at)}{m.litres_used != null ? ` · ${num(m.litres_used, 0)} L` : ''}{m.coverage_pct != null ? ` · ${num(m.coverage_pct, 0)}% covered` : ''}</div>
          </div>
          <Badge s={m.status} /><ChevronRight size={16} className="text-slate-400" />
        </Link></li>)}
      </ul> : <Empty>No missions yet.</Empty>}
    </Card>
  </div>
}
