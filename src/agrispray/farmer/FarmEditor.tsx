import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Crosshair, Trash2, BatteryCharging, Droplet } from 'lucide-react'
import { ag } from '../lib/db'
import { useSession } from '../lib/session'
import type { Farm, LatLon } from '../lib/types'
import { acresToGuntha, currentPosition, distanceM, fitToBox, m2ToAcres, ringAreaM2, toPolygon } from '../lib/geo'
import { Btn, Card, Field, Spinner, inputCls, num } from '../components/ui'

const FT = 0.3048

function bearing(a: LatLon, b: LatLon) {
  const y = Math.sin((b.lon - a.lon) * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180)
  const x = Math.cos(a.lat * Math.PI / 180) * Math.sin(b.lat * Math.PI / 180) -
    Math.sin(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.cos((b.lon - a.lon) * Math.PI / 180)
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360
}

export default function FarmEditor() {
  const { id } = useParams()
  const nav = useNavigate()
  const { profile } = useSession()
  const [loading, setLoading] = useState(!!id)
  const [name, setName] = useState(''); const [village, setVillage] = useState('')
  const [variety, setVariety] = useState('Co 86032'); const [planted, setPlanted] = useState('')
  const [spacingFt, setSpacingFt] = useState(6); const [heading, setHeading] = useState<number | ''>('')
  const [corners, setCorners] = useState<LatLon[]>([])
  const [rowA, setRowA] = useState<LatLon | null>(null)
  const [charger, setCharger] = useState<LatLon | null>(null); const [water, setWater] = useState<LatLon | null>(null)
  const [manual, setManual] = useState(''); const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!id) return
    ag.from('farms').select('*').eq('id', id).single().then(({ data, error }) => {
      if (error || !data) { toast.error('Farm not found'); return nav('/agrispray') }
      const f = data as Farm
      setName(f.name); setVillage(f.village ?? ''); setVariety(f.variety ?? ''); setPlanted(f.planted_on ?? '')
      setSpacingFt(+(f.row_spacing_m / FT).toFixed(1)); setHeading(f.row_heading_deg ?? '')
      setCorners(f.boundary.coordinates[0].slice(0, -1).map(([lon, lat]) => ({ lat, lon })))
      setCharger(f.charger); setWater(f.water_point); setLoading(false)
    })
  }, [id, nav])

  const ring = corners.map((c) => [c.lon, c.lat])
  const acres = m2ToAcres(ringAreaM2(ring))
  const waterFar = useMemo(() => water && corners.length ? Math.max(...corners.map((c) => distanceM(water, c))) : 0, [water, corners])

  async function here(set: (p: LatLon) => void) {
    try { set(await currentPosition()) } catch (e) { toast.error((e as Error).message) }
  }
  function addManual() {
    const m = manual.split(/[ ,]+/).map(Number)
    if (m.length !== 2 || m.some(isNaN) || Math.abs(m[0]) > 90) return toast.error('Type latitude, longitude, e.g. 16.7012, 74.2405')
    setCorners((c) => [...c, { lat: m[0], lon: m[1] }]); setManual('')
  }

  async function save() {
    if (!name.trim()) return toast.error('Give the farm a name')
    if (corners.length < 3) return toast.error('Add at least 3 corners of the boundary')
    if (!charger || !water) return toast.error('Place the charging dock and the water point')
    setBusy(true)
    const row = {
      name: name.trim(), village: village || null, variety: variety || null, planted_on: planted || null,
      row_spacing_m: +(spacingFt * FT).toFixed(2), row_heading_deg: heading === '' ? null : heading,
      boundary: toPolygon(corners), area_acres: +acres.toFixed(3),
      charger, water_point: { ...water, fill_lpm: water.fill_lpm ?? 20 },
    }
    const { error } = id ? await ag.from('farms').update(row).eq('id', id)
      : await ag.from('farms').insert({ ...row, farmer_id: profile!.id })
    setBusy(false)
    if (error) return toast.error(error.message)
    toast.success('Farm saved'); nav('/agrispray')
  }

  if (loading) return <Spinner />
  const { proj } = fitToBox([...ring, ...(charger ? [[charger.lon, charger.lat]] : []), ...(water ? [[water.lon, water.lat]] : [])], 320, 220)

  return <div className="space-y-4 max-w-2xl">
    <h1 className="font-display text-xl font-bold text-slate-800">{id ? 'Edit farm' : 'Add farm'}</h1>
    <Card title="1. Farm">
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Farm name"><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Plot 3 near the well" /></Field>
        <Field label="Village"><input className={inputCls} value={village} onChange={(e) => setVillage(e.target.value)} /></Field>
      </div>
    </Card>

    <Card title="2. Boundary" action={<span className="text-sm text-slate-600">{num(acres, 2)} acres · {num(acresToGuntha(acres), 0)} guntha</span>}>
      <p className="text-sm text-slate-600 mb-3">Walk to each corner of the field and tap the button. Your installation centre can also record it by driving the bot round.</p>
      <svg viewBox="0 0 320 220" className="w-full bg-slate-50 rounded-xl border border-slate-200 mb-3" role="img" aria-label="Farm boundary preview">
        {corners.length > 2 && <polygon points={ring.map((p) => proj(p).join(',')).join(' ')} fill="#00C8E8" fillOpacity={0.12} stroke="#0099B4" strokeWidth={1.5} />}
        {ring.map((p, i) => { const [x, y] = proj(p); return <g key={i}><circle cx={x} cy={y} r={5} fill="#0099B4" /><text x={x + 7} y={y - 6} fontSize={11} fill="#334155">{i + 1}</text></g> })}
        {charger && (() => { const [x, y] = proj([charger.lon, charger.lat]); return <g><rect x={x - 6} y={y - 6} width={12} height={12} rx={2} fill="#16a34a" /><text x={x + 9} y={y + 4} fontSize={11} fill="#166534">Dock</text></g> })()}
        {water && (() => { const [x, y] = proj([water.lon, water.lat]); return <g><circle cx={x} cy={y} r={6} fill="#2563eb" /><text x={x + 9} y={y + 4} fontSize={11} fill="#1e40af">Water</text></g> })()}
        {!corners.length && <text x={160} y={115} textAnchor="middle" fontSize={13} fill="#64748b">No corners yet</text>}
      </svg>
      <div className="grid grid-cols-2 gap-2 mb-3">
        <Btn onClick={() => here((p) => setCorners((c) => [...c, p]))}><Crosshair size={16} />Add corner here</Btn>
        <Btn kind="ghost" onClick={() => setCorners((c) => c.slice(0, -1))} disabled={!corners.length}><Trash2 size={16} />Remove last</Btn>
      </div>
      <div className="flex gap-2">
        <input className={inputCls} value={manual} onChange={(e) => setManual(e.target.value)} placeholder="or type: 16.7012, 74.2405" />
        <Btn kind="ghost" onClick={addManual}>Add</Btn>
      </div>
    </Card>

    <Card title="3. Crop and rows">
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Variety"><input className={inputCls} value={variety} onChange={(e) => setVariety(e.target.value)} /></Field>
        <Field label="Planting date" hint="Used to offer only chemicals suited to the crop's age"><input type="date" className={inputCls} value={planted} onChange={(e) => setPlanted(e.target.value)} /></Field>
        <Field label="Row spacing (feet)"><input type="number" step="0.5" min={3} max={9} className={inputCls} value={spacingFt} onChange={(e) => setSpacingFt(+e.target.value)} /></Field>
        <Field label="Row direction (degrees from north)" hint="Or stand at one end of a row, tap Start, walk to the other end, tap End">
          <div className="flex gap-2">
            <input type="number" min={0} max={359} className={inputCls} value={heading} onChange={(e) => setHeading(e.target.value === '' ? '' : +e.target.value)} />
            {!rowA ? <Btn kind="ghost" onClick={() => here(setRowA)}>Start</Btn>
              : <Btn kind="ghost" onClick={() => here((b) => { setHeading(Math.round(bearing(rowA, b) % 180)); setRowA(null) })}>End</Btn>}
          </div>
        </Field>
      </div>
    </Card>

    <Card title="4. Charging dock and water point">
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="rounded-xl border border-slate-200 p-3">
          <div className="font-semibold text-sm flex items-center gap-1.5 mb-1"><BatteryCharging size={16} className="text-green-600" />Charging dock</div>
          <div className="text-xs text-slate-500 mb-2">{charger ? `${charger.lat.toFixed(6)}, ${charger.lon.toFixed(6)}` : 'Usually at one corner, near power'}</div>
          <div className="flex gap-2 flex-wrap">
            <Btn kind="ghost" onClick={() => here(setCharger)}>Here</Btn>
            {corners.map((c, i) => <Btn key={i} kind="ghost" onClick={() => setCharger(c)}>Corner {i + 1}</Btn>)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 p-3">
          <div className="font-semibold text-sm flex items-center gap-1.5 mb-1"><Droplet size={16} className="text-blue-600" />Water point</div>
          <div className="text-xs text-slate-500 mb-2">{water ? `${water.lat.toFixed(6)}, ${water.lon.toFixed(6)}` : 'Where a hose or tank reaches the field edge'}</div>
          <Btn kind="ghost" onClick={() => here(setWater)}>Here</Btn>
        </div>
      </div>
      {waterFar > 150 && <p className="mt-3 text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
        The far corner is {num(waterFar, 0)} m from the water point. Each 14 L refill trip will take longer; a point nearer the middle of one side saves spray time.</p>}
    </Card>

    <Btn onClick={save} busy={busy} className="w-full">Save farm</Btn>
  </div>
}
