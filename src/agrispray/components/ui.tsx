import type { ReactNode } from 'react'
import { Loader2 } from 'lucide-react'

export const inr = (n: number | null | undefined) =>
  n == null ? '–' : '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })
export const num = (n: number | null | undefined, d = 1) => (n == null ? '–' : Number(n).toLocaleString('en-IN', { maximumFractionDigits: d }))
export const fmtDate = (s: string | null | undefined) =>
  s ? new Date(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '–'
export const fmtTime = (s: string | null | undefined) =>
  s ? new Date(s).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '–'

export function timeAgo(s: string | null | undefined): string {
  if (!s) return 'never'
  const sec = Math.round((Date.now() - new Date(s).getTime()) / 1000)
  if (sec < 60) return `${sec}s ago`
  if (sec < 3600) return `${Math.round(sec / 60)} min ago`
  if (sec < 86400) return `${Math.round(sec / 3600)} h ago`
  return `${Math.round(sec / 86400)} days ago`
}
export const isOnline = (s: string | null | undefined) => !!s && Date.now() - new Date(s).getTime() < 120_000

type Tone = 'green' | 'amber' | 'red' | 'slate' | 'cyan'
const toneCls: Record<Tone, string> = {
  green: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  red: 'bg-red-50 text-red-700 border-red-200',
  slate: 'bg-slate-50 text-slate-600 border-slate-200',
  cyan: 'bg-cyan-50 text-cyan-700 border-cyan-200',
}
const STATUS_TONE: Record<string, Tone> = {
  active: 'green', done: 'green', uploaded: 'green', paid: 'green', resolved: 'green', closed: 'slate', online: 'green',
  running: 'cyan', spraying: 'cyan', dispatched: 'cyan', uploading: 'cyan', in_progress: 'cyan', assigned: 'cyan', requested: 'cyan',
  scheduled: 'slate', installed: 'slate', allocated: 'slate', in_stock: 'slate', on_bot: 'slate', issued: 'amber', open: 'amber',
  paused: 'amber', maintenance: 'amber', waiting_customer: 'amber', past_due: 'red', offline: 'red',
  failed: 'red', aborted: 'red', cancelled: 'slate', retired: 'slate', expired: 'slate', lost: 'red',
  P1: 'red', P2: 'amber', P3: 'slate', P4: 'slate',
}
/** Status always shows a word, never colour alone. */
export function Badge({ s, label }: { s: string; label?: string }) {
  const tone = STATUS_TONE[s] ?? 'slate'
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-semibold ${toneCls[tone]}`}>
    {label ?? s.replace(/_/g, ' ')}
  </span>
}

export function Card({ title, action, children, className = '' }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return <section className={`bg-white border border-slate-200 rounded-2xl p-4 md:p-5 shadow-card ${className}`}>
    {(title || action) && <div className="flex items-center justify-between gap-3 mb-3">
      {title && <h2 className="font-display font-semibold text-slate-800 text-base">{title}</h2>}{action}
    </div>}
    {children}
  </section>
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return <div className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2.5">
    <div className="text-[11px] uppercase tracking-wide text-slate-500 font-semibold">{label}</div>
    <div className="text-xl font-display font-bold text-slate-800">{value}</div>
    {sub && <div className="text-xs text-slate-500">{sub}</div>}
  </div>
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return <label className="block">
    <span className="block text-sm font-semibold text-slate-700 mb-1">{label}</span>
    {children}
    {hint && <span className="block text-xs text-slate-500 mt-1">{hint}</span>}
  </label>
}
export const inputCls = 'w-full min-h-[48px] px-3 rounded-xl border border-slate-300 bg-white text-slate-800 focus:outline-none focus:border-[#00C8E8] focus:ring-2 focus:ring-[#00C8E8]/20'

export function Btn({ children, onClick, kind = 'primary', type = 'button', disabled, busy, className = '' }: {
  children: ReactNode; onClick?: () => void; kind?: 'primary' | 'ghost' | 'danger'; type?: 'button' | 'submit'
  disabled?: boolean; busy?: boolean; className?: string
}) {
  const k = { primary: 'bg-[#00C8E8] hover:bg-[#00B4D2] text-white', ghost: 'border border-slate-300 text-slate-700 hover:bg-slate-50', danger: 'bg-red-500 hover:bg-red-600 text-white' }[kind]
  return <button type={type} onClick={onClick} disabled={disabled || busy}
    className={`inline-flex items-center justify-center gap-2 min-h-[48px] px-4 rounded-xl font-semibold text-sm disabled:opacity-50 transition ${k} ${className}`}>
    {busy && <Loader2 size={16} className="animate-spin" />}{children}
  </button>
}

export function Spinner() {
  return <div className="py-16 flex justify-center"><Loader2 className="animate-spin text-[#00C8E8]" /></div>
}
export function Empty({ children }: { children: ReactNode }) {
  return <div className="text-sm text-slate-500 py-6 text-center">{children}</div>
}

export function Table({ head, rows, empty = 'Nothing here yet.' }: { head: ReactNode[]; rows: ReactNode[][]; empty?: string }) {
  if (!rows.length) return <Empty>{empty}</Empty>
  return <div className="overflow-x-auto -mx-1">
    <table className="w-full text-sm">
      <thead><tr className="text-left text-[11px] uppercase tracking-wide text-slate-500">{head.map((h, i) => <th key={i} className="px-2 py-2 font-semibold whitespace-nowrap">{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i} className="border-t border-slate-100">{r.map((c, j) => <td key={j} className="px-2 py-2 align-top">{c}</td>)}</tr>)}</tbody>
    </table>
  </div>
}

/** Shows when the data on screen was read, so nobody acts on a stale status. */
export function Fresh({ at, onRefresh }: { at: Date | null; onRefresh: () => void }) {
  return <button onClick={onRefresh} className="text-xs text-slate-500 hover:text-[#00C8E8]">
    Updated {at ? at.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '–'} · refresh
  </button>
}
