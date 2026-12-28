import { useState } from 'react'
import toast from 'react-hot-toast'
import { Battery, Droplets, MapPin, Pause, Play, Home } from 'lucide-react'
import { ag } from '../lib/db'
import type { Bot } from '../lib/types'
import { Badge, Btn, isOnline, num, timeAgo } from './ui'
import { t } from '../lib/i18n'
import type { Lang } from '../lib/types'

/** Live status of one bot with the three commands a farmer may send. */
export default function BotPanel({ bot, lang = 'en', onChange }: { bot: Bot; lang?: Lang; onChange?: () => void }) {
  const [busy, setBusy] = useState<string | null>(null)
  const st = bot.last_state ?? {}
  const online = isOnline(bot.last_seen_at)

  async function cmd(type: 'pause' | 'resume' | 'return_to_dock') {
    if (type === 'return_to_dock' && !confirm('Send the bot back to its dock now? The job stops where it is and resumes next time.')) return
    setBusy(type)
    const { error } = await ag.rpc('send_bot_command', { p_bot_id: bot.id, p_type: type, p_payload: {} })
    setBusy(null)
    if (error) toast.error(error.message); else { toast.success('Sent. The bot acts on it at its next check-in, within 30 seconds.'); onChange?.() }
  }

  return <div className="space-y-3">
    <div className="flex items-center justify-between">
      <div>
        <div className="font-semibold text-slate-800">{t('bot', lang)} {bot.serial}</div>
        <div className="text-xs text-slate-500">Last heard {timeAgo(bot.last_seen_at)}</div>
      </div>
      <div className="flex gap-1.5"><Badge s={online ? 'online' : 'offline'} />{st.state && <Badge s={st.state} />}</div>
    </div>
    <div className="grid grid-cols-3 gap-2 text-center">
      <div className="rounded-xl bg-slate-50 py-2"><Battery size={18} className="mx-auto text-slate-500" /><div className="font-bold">{num(st.battery_pct, 0)}%</div><div className="text-[11px] text-slate-500">{t('battery', lang)}</div></div>
      <div className="rounded-xl bg-slate-50 py-2"><Droplets size={18} className="mx-auto text-slate-500" /><div className="font-bold">{num(st.tank_l, 1)} L</div><div className="text-[11px] text-slate-500">{t('tank', lang)}</div></div>
      <div className="rounded-xl bg-slate-50 py-2"><MapPin size={18} className="mx-auto text-slate-500" /><div className="font-bold">{st.lane != null ? `${st.lane}/${st.lanes_total ?? '?'}` : '–'}</div><div className="text-[11px] text-slate-500">Lane</div></div>
    </div>
    {!!st.faults?.length && <div className="text-sm rounded-xl bg-red-50 border border-red-200 text-red-700 px-3 py-2">
      {st.faults.map((f) => <div key={f.code}>{f.message ?? f.code}</div>)}
      <div className="text-xs mt-1">Your installation centre has been told.</div>
    </div>}
    <div className="grid grid-cols-3 gap-2">
      {st.state === 'paused'
        ? <Btn kind="ghost" busy={busy === 'resume'} onClick={() => cmd('resume')}><Play size={16} />{t('resume', lang)}</Btn>
        : <Btn kind="ghost" busy={busy === 'pause'} onClick={() => cmd('pause')}><Pause size={16} />{t('pause', lang)}</Btn>}
      <Btn kind="ghost" className="col-span-2" busy={busy === 'return_to_dock'} onClick={() => cmd('return_to_dock')}><Home size={16} />{t('go_home', lang)}</Btn>
    </div>
  </div>
}
