import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Video, CloudDownload, Loader2, AlertTriangle } from 'lucide-react'
import { ag, supabase } from '../lib/db'
import { useSession } from '../lib/session'
import { t } from '../lib/i18n'
import type { Mission, MissionEvent, MissionVideo, TrackPoint } from '../lib/types'
import { Badge, Btn, Card, Empty, Spinner, Stat, fmtTime, num } from '../components/ui'

const EVENT_TEXT: Record<string, string> = {
  lane_done: 'Finished a lane', refill: 'Refilled tank', charge: 'Charged battery', weather_pause: 'Paused for weather',
  weather_resume: 'Weather cleared, carried on', obstacle_stop: 'Stopped for an obstacle', obstacle_clear: 'Path clear',
  fault: 'Fault', fault_clear: 'Fault cleared', headland: 'Turned at the headland', dock: 'Back at the dock', note: 'Note',
}

function TrackMap({ pts }: { pts: TrackPoint[] }) {
  const p = pts.filter((q) => q.x_m != null && q.y_m != null)
  if (p.length < 2) return <Empty>No track recorded.</Empty>
  const xs = p.map((q) => q.x_m!), ys = p.map((q) => q.y_m!)
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys)
  const W = 320, H = 240, s = Math.min((W - 20) / Math.max(maxX - minX, 1), (H - 20) / Math.max(maxY - minY, 1))
  const X = (x: number) => 10 + (x - minX) * s, Y = (y: number) => H - 10 - (y - minY) * s
  return <svg viewBox={`0 0 ${W} ${H}`} className="w-full bg-slate-50 rounded-xl border border-slate-200" role="img" aria-label="Path the bot drove, green where it sprayed">
    {p.slice(1).map((q, i) => <line key={i} x1={X(p[i].x_m!)} y1={Y(p[i].y_m!)} x2={X(q.x_m!)} y2={Y(q.y_m!)}
      stroke={(q.nozzle_mask ?? 0) > 0 ? '#16a34a' : '#94a3b8'} strokeWidth={(q.nozzle_mask ?? 0) > 0 ? 2.5 : 1} />)}
  </svg>
}

export default function MissionView() {
  const { id } = useParams()
  const { profile } = useSession()
  const lang = profile?.language ?? 'en'
  const [m, setM] = useState<(Mission & { jobs: { farm_id: string; estimate: { spray_litres: number } | null; chemicals: { name: string } } }) | null>(null)
  const [events, setEvents] = useState<MissionEvent[]>([])
  const [track, setTrack] = useState<TrackPoint[]>([])
  const [videos, setVideos] = useState<MissionVideo[]>([])
  const [playing, setPlaying] = useState<{ id: string; url: string } | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const loadVideos = useCallback(async () => {
    const { data } = await ag.from('mission_videos').select('*').eq('mission_id', id!).order('segment_no')
    setVideos((data as MissionVideo[]) ?? [])
  }, [id])

  useEffect(() => {
    Promise.all([
      ag.from('missions').select('*, jobs(farm_id, estimate, chemicals(name))').eq('id', id!).single(),
      ag.from('mission_events').select('*').eq('mission_id', id!).order('at'),
      ag.from('mission_track').select('at, x_m, y_m, lat, lon, nozzle_mask').eq('mission_id', id!).order('at').limit(20000),
    ]).then(([a, b, c]) => { setM(a.data as never); setEvents((b.data as MissionEvent[]) ?? []); setTrack((c.data as TrackPoint[]) ?? []) })
    loadVideos()
    const ch = supabase.channel('mv-' + id)
      .on('postgres_changes', { event: 'UPDATE', schema: 'agrispray', table: 'mission_videos', filter: `mission_id=eq.${id}` }, loadVideos)
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [id, loadVideos])

  async function request(v: MissionVideo) {
    setBusy(v.id)
    const { error } = await ag.rpc('request_mission_video', { p_video_id: v.id })
    setBusy(null)
    if (error) return toast.error(error.message)
    toast.success('Asked the bot to upload this part. It is ready in a few minutes if the bot has signal.')
    loadVideos()
  }
  async function play(v: MissionVideo) {
    setBusy(v.id)
    const { data: path, error } = await ag.rpc('log_video_view', { p_video_id: v.id })
    if (error) { setBusy(null); return toast.error(error.message) }
    const { data, error: e2 } = await supabase.storage.from('mission-videos').createSignedUrl(path as string, 3600)
    setBusy(null)
    if (e2 || !data) return toast.error(e2?.message ?? 'Could not open the video')
    setPlaying({ id: v.id, url: data.signedUrl })
  }

  if (!m) return <Spinner />
  const planned = m.jobs?.estimate?.spray_litres
  return <div className="space-y-4">
    <div className="flex items-start justify-between gap-3">
      <div>
        <h1 className="font-display text-xl font-bold text-slate-800">{m.jobs?.chemicals?.name}</h1>
        <div className="text-sm text-slate-500">{fmtTime(m.started_at)}{m.ended_at ? ` to ${fmtTime(m.ended_at)}` : ''}</div>
      </div>
      <Badge s={m.status} />
    </div>
    {m.status === 'aborted' && <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2 flex gap-2">
      <AlertTriangle size={16} className="shrink-0 mt-0.5" />The bot stopped before the end{m.abort_reason ? `: ${m.abort_reason}` : ''}. Your installation centre has a ticket for it.</div>}

    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
      <Stat label="Area" value={`${num(m.area_ha != null ? m.area_ha / 0.404686 : null, 2)} ac`} sub={m.coverage_pct != null ? `${num(m.coverage_pct, 0)}% covered` : undefined} />
      <Stat label="Spray used" value={`${num(m.litres_used, 0)} L`} sub={planned ? `plan ${num(planned, 0)} L` : undefined} />
      <Stat label="Cane hit" value={`${num(m.crop_hit_pct, 0)}%`} sub="of cane plants seen" />
      <Stat label="Time" value={m.duration_s ? `${Math.floor(m.duration_s / 3600)}h ${Math.round(m.duration_s % 3600 / 60)}m` : '–'} sub={m.refills != null ? `${m.refills} refills` : undefined} />
    </div>

    <div className="grid md:grid-cols-2 gap-4">
      <Card title="Where it sprayed"><TrackMap pts={track} /><p className="text-xs text-slate-500 mt-2">Green: nozzles on over cane. Grey: driving without spraying.</p></Card>
      <Card title={<span className="flex items-center gap-1.5"><Video size={16} />Mission video</span>}>
        {playing && <video src={playing.url} controls autoPlay className="w-full rounded-xl mb-3 bg-black" />}
        {videos.length ? <ul className="divide-y divide-slate-100">{videos.map((v) => <li key={v.id} className="flex items-center gap-3 py-2">
          <div className="flex-1 text-sm">
            <div className="font-medium">Part {v.segment_no} · {new Date(v.started_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</div>
            <div className="text-xs text-slate-500">{Math.round(v.duration_s / 60)} min{v.bytes ? ` · ${num(v.bytes / 1e6, 0)} MB` : ''}{v.expires_at ? ` · in the cloud until ${new Date(v.expires_at).toLocaleDateString('en-IN')}` : ''}</div>
          </div>
          {v.status === 'uploaded' ? <Btn kind="ghost" busy={busy === v.id} onClick={() => play(v)}><Video size={16} />{t('view_video', lang)}</Btn>
            : v.status === 'on_bot' ? <Btn kind="ghost" busy={busy === v.id} onClick={() => request(v)}><CloudDownload size={16} />Get from bot</Btn>
            : v.status === 'requested' || v.status === 'uploading' ? <span className="text-xs text-cyan-700 flex items-center gap-1"><Loader2 size={14} className="animate-spin" />{v.status === 'requested' ? 'Waiting for bot' : 'Uploading'}</span>
            : <Badge s={v.status} />}
        </li>)}</ul> : <Empty>Video parts appear here when the job ends. They stay on the bot until you ask for one.</Empty>}
      </Card>
    </div>

    <Card title="What happened">
      {events.length ? <ol className="space-y-1.5 text-sm">{events.map((e) => <li key={e.id} className="flex gap-3">
        <span className="text-slate-500 w-14 shrink-0">{new Date(e.at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>
        <span>{EVENT_TEXT[e.type] ?? e.type}{e.data && 'lane' in e.data ? ` ${e.data.lane}` : ''}{e.data && 'message' in e.data ? `: ${e.data.message}` : ''}</span>
      </li>)}</ol> : <Empty>No events yet.</Empty>}
    </Card>
    <Link to={`/agrispray/tickets?new=1&mission=${m.id}&bot=${m.bot_id}`} className="block text-center text-sm text-slate-600 underline">{t('report_problem', lang)}</Link>
  </div>
}
