import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { ag } from '../lib/db'
import { useSession } from '../lib/session'
import { t } from '../lib/i18n'
import type { Chemical, Farm, Plan } from '../lib/types'
import { sprayHours, type Hour } from '../lib/weather'
import { Btn, Card, Empty, Field, Spinner, inputCls, inr, num } from '../components/ui'

const MODE_FACTOR: Record<string, number> = { crop_band: 0.45, crop_canopy: 0.6, blanket: 1 }
const MODE_TEXT: Record<string, string> = {
  crop_band: 'Sprays only over the cane row where the camera sees cane',
  crop_canopy: 'Sprays where cane is present, more on taller cane',
  blanket: 'Sprays the whole strip (before the cane is up)',
}
const today = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10)

export default function NewJob() {
  const [qs] = useSearchParams()
  const nav = useNavigate()
  const { profile } = useSession()
  const lang = profile?.language ?? 'en'
  const [farms, setFarms] = useState<Farm[] | null>(null)
  const [chems, setChems] = useState<Chemical[]>([])
  const [plan, setPlan] = useState<Plan | null>(null)
  const [farmId, setFarmId] = useState(qs.get('farm') ?? '')
  const [chemId, setChemId] = useState('')
  const [date, setDate] = useState(today())
  const [start, setStart] = useState('08:30'); const [end, setEnd] = useState('11:00')
  const [repeat, setRepeat] = useState<number | ''>('')
  const [approve, setApprove] = useState(false)
  const [hours, setHours] = useState<Hour[] | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    Promise.all([
      ag.from('farms').select('*').order('created_at'),
      ag.from('chemicals').select('*').eq('active', true).order('name'),
      ag.from('subscriptions').select('*, plans(*)').in('status', ['active', 'trialing']).order('start_date', { ascending: false }).limit(1),
      ag.from('plans').select('*').eq('code', 'PER_ACRE').maybeSingle(),
    ]).then(([f, c, s, p]) => {
      const fs = (f.data as Farm[]) ?? []
      setFarms(fs); if (!farmId && fs[0]) setFarmId(fs[0].id)
      setChems((c.data as Chemical[]) ?? [])
      const sub = (s.data as { plans: Plan }[] | null)?.[0]
      setPlan(sub?.plans ?? (p.data as Plan) ?? null)
    })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const farm = farms?.find((f) => f.id === farmId)
  const age = farm?.planted_on ? Math.round((Date.parse(date) - Date.parse(farm.planted_on)) / 864e5) : null
  const allowed = chems.filter((c) => age == null || (age >= c.dap_min && age <= c.dap_max))
  const chem = allowed.find((c) => c.id === chemId)
  const rate = plan?.kind === 'per_acre' ? plan.price_inr : 0

  useEffect(() => { if (chemId && !allowed.some((c) => c.id === chemId)) setChemId('') }, [allowed, chemId])
  useEffect(() => {
    setHours(null)
    const at = farm?.charger ?? (farm ? { lat: farm.boundary.coordinates[0][0][1], lon: farm.boundary.coordinates[0][0][0] } : null)
    if (at) sprayHours(at.lat, at.lon, date).then(setHours).catch(() => setHours([]))
  }, [farm, date])

  const est = useMemo(() => {
    if (!farm || !chem) return null
    const ha = farm.area_acres * 0.404686, f = MODE_FACTOR[chem.mode]
    const litres = chem.water_l_ha * ha * f
    return { litres, product: chem.dose_per_ha * ha * f, perTank: chem.dose_per_ha / chem.water_l_ha * 14, fills: Math.ceil(litres / 14), price: rate * farm.area_acres }
  }, [farm, chem, rate])

  async function book() {
    if (!farm || !chem) return toast.error('Pick a farm and a chemical')
    if (end <= start) return toast.error('Finish time must be after start time')
    if (rate > 0 && !approve) return toast.error('Tick the box to approve the charge')
    setBusy(true)
    const { error } = await ag.from('jobs').insert({
      farm_id: farm.id, chemical_id: chem.id, scheduled_date: date, window_start: start, window_end: end,
      repeat_every_days: repeat === '' ? null : repeat, created_by: profile!.id,
      approved_at: rate > 0 ? new Date().toISOString() : null,
    })
    setBusy(false)
    if (error) return toast.error(error.message)
    toast.success('Job booked. The bot starts in the window if the weather allows.'); nav('/agrispray')
  }

  if (!farms) return <Spinner />
  if (!farms.length) return <Empty>Add a farm first.</Empty>
  const good = hours?.filter((h) => h.ok && h.time >= start && h.time < end) ?? []

  return <div className="space-y-4 max-w-2xl">
    <h1 className="font-display text-xl font-bold text-slate-800">{t('new_job', lang)}</h1>
    <Card>
      <div className="space-y-3">
        <Field label="Farm"><select className={inputCls} value={farmId} onChange={(e) => setFarmId(e.target.value)}>
          {farms.map((f) => <option key={f.id} value={f.id}>{f.name} ({num(f.area_acres, 2)} acres)</option>)}</select></Field>
        <Field label="Date"><input type="date" className={inputCls} min={today()} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Chemical" hint={age != null ? `Crop is ${age} days old on that date. Only chemicals labelled for that age are shown.` : 'Add the planting date to the farm to check crop age.'}>
          <select className={inputCls} value={chemId} onChange={(e) => setChemId(e.target.value)}>
            <option value="">Choose…</option>
            {allowed.map((c) => <option key={c.id} value={c.id}>{c.name} · {c.target}</option>)}
          </select>
        </Field>
        {chem && <div className="text-sm rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1">
          <div><b>How it sprays:</b> {MODE_TEXT[chem.mode]}</div>
          <div><b>Label dose:</b> {chem.dose_per_ha} {chem.unit} per hectare in {chem.water_l_ha} L water{chem.phi_days ? `, ${chem.phi_days} days before harvest` : ''}</div>
          {chem.label_note && <div className="text-slate-600">{chem.label_note}</div>}
          {chem.source && <div className="text-xs text-slate-500">Source: {chem.source}</div>}
        </div>}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Start after"><input type="time" className={inputCls} value={start} onChange={(e) => setStart(e.target.value)} /></Field>
          <Field label="Finish by"><input type="time" className={inputCls} value={end} onChange={(e) => setEnd(e.target.value)} /></Field>
        </div>
        <Field label="Repeat"><select className={inputCls} value={repeat} onChange={(e) => setRepeat(e.target.value === '' ? '' : +e.target.value)}>
          <option value="">Once</option><option value={7}>Every week</option><option value={15}>Every 15 days</option><option value={30}>Every month</option></select></Field>
        <p className="text-xs text-slate-500">The bot pauses on its own for wind over 15 km/h, rain, or very dry air (delta T over 8 °C), and carries on when it clears.</p>
      </div>
    </Card>

    <Card title="Spray weather that day">
      {hours == null ? <Spinner /> : !hours.length ? <Empty>No forecast for that date yet (forecasts cover the next 16 days).</Empty> :
        <div>
          <div className="flex gap-1 overflow-x-auto pb-1">{hours.map((h) => <div key={h.time} title={h.why.join(', ') || 'good'}
            className={`shrink-0 w-12 text-center rounded-lg py-1.5 text-[11px] border ${h.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
            <div className="font-semibold">{h.time.slice(0, 2)}h</div><div>{Math.round(h.wind)} km/h</div><div>{h.ok ? 'good' : h.why[0].split(',')[0]}</div></div>)}</div>
          <p className="text-sm text-slate-600 mt-2">{good.length ? `${good.length} good hours inside your window.` : 'No good spray hours inside your window. Try another time or date.'}</p>
        </div>}
    </Card>

    {est && <Card title="Summary">
      <div className="text-sm space-y-1">
        <div>About <b>{num(est.litres, 0)} L</b> of spray, {est.fills} tank fills of 14 L</div>
        <div>Mix <b>{num(est.perTank, 3)} {chem!.unit}</b> of product in each 14 L fill; about <b>{num(est.product, 2)} {chem!.unit}</b> for the job</div>
        <div className="text-xs text-slate-500">Estimate for crop-targeted spraying. The real litres used are measured by the bot and shown after the job.</div>
        {rate > 0 ? <div className="pt-2 text-base">Price: <b>{inr(est.price)}</b> + GST ({inr(rate)} per acre)</div>
          : <div className="pt-2">Included in your {plan?.name ?? 'plan'}.</div>}
      </div>
      {rate > 0 && <label className="flex gap-2 text-sm mt-3"><input type="checkbox" className="h-5 w-5" checked={approve} onChange={(e) => setApprove(e.target.checked)} />
        I approve {inr(est.price)} + GST for this job, billed on the acres actually sprayed.</label>}
    </Card>}

    <Btn onClick={book} busy={busy} disabled={!chem} className="w-full">Book job</Btn>
  </div>
}
