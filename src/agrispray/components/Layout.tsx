import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { LogOut, Home, LifeBuoy, Receipt, Cpu, Shield } from 'lucide-react'
import toast from 'react-hot-toast'
import { useSession } from '../lib/session'
import { ag } from '../lib/db'
import { t } from '../lib/i18n'
import type { Lang } from '../lib/types'

const LANGS: { v: Lang; l: string }[] = [{ v: 'en', l: 'English' }, { v: 'mr', l: 'मराठी' }, { v: 'kn', l: 'ಕನ್ನಡ' }, { v: 'hi', l: 'हिन्दी' }]

export default function Layout({ children }: { children: ReactNode }) {
  const { profile, signOut, reload } = useSession()
  const lang = profile?.language ?? 'en'
  const role = profile?.role ?? 'farmer'
  const links = role === 'admin'
    ? [{ to: '/agrispray/admin', icon: Shield, label: 'Admin' }, { to: '/agrispray/centre', icon: Cpu, label: 'Fleet' }, { to: '/agrispray/tickets', icon: LifeBuoy, label: 'Tickets' }]
    : role === 'centre'
      ? [{ to: '/agrispray/centre', icon: Cpu, label: 'Centre' }, { to: '/agrispray/tickets', icon: LifeBuoy, label: 'Tickets' }]
      : [{ to: '/agrispray', icon: Home, label: t('farms', lang) }, { to: '/agrispray/tickets', icon: LifeBuoy, label: t('help', lang) },
         ...(role === 'farmer' ? [{ to: '/agrispray/billing', icon: Receipt, label: t('billing', lang) }] : [])]

  async function setLang(v: Lang) {
    const { error } = await ag.from('profiles').update({ language: v }).eq('id', profile!.id)
    if (error) toast.error(error.message); else reload()
  }

  return <div className="min-h-screen bg-slate-50 pb-20 md:pb-6">
    <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 h-14 flex items-center gap-4">
        <span className="font-display font-bold text-slate-800">Agri<span className="text-[#00C8E8]">Spray</span></span>
        <nav className="hidden md:flex gap-1">
          {links.map((l) => <NavLink key={l.to} to={l.to} end
            className={({ isActive }) => `px-3 py-1.5 rounded-lg text-sm font-medium ${isActive ? 'bg-cyan-50 text-cyan-700' : 'text-slate-600 hover:bg-slate-100'}`}>{l.label}</NavLink>)}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {role !== 'admin' && role !== 'centre' &&
            <select value={lang} onChange={(e) => setLang(e.target.value as Lang)} className="text-sm border border-slate-200 rounded-lg px-2 py-1.5" aria-label="Language">
              {LANGS.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
            </select>}
          <span className="hidden sm:block text-xs text-slate-500">{profile?.full_name ?? profile?.phone} · {role}</span>
          <button onClick={signOut} className="p-2 rounded-lg text-slate-500 hover:bg-slate-100" aria-label={t('sign_out', lang)}><LogOut size={18} /></button>
        </div>
      </div>
    </header>
    <main className="max-w-6xl mx-auto px-4 py-4 md:py-6">{children}</main>
    {/* bottom bar on phones: big targets, icon and word */}
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-20 bg-white border-t border-slate-200 grid" style={{ gridTemplateColumns: `repeat(${links.length}, 1fr)` }}>
      {links.map((l) => <NavLink key={l.to} to={l.to} end
        className={({ isActive }) => `flex flex-col items-center justify-center h-16 text-xs font-medium ${isActive ? 'text-cyan-700' : 'text-slate-500'}`}>
        <l.icon size={20} />{l.label}</NavLink>)}
    </nav>
  </div>
}
