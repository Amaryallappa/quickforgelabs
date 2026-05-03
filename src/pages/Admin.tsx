import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Lock, Plus, Trash2, Edit3, ExternalLink, X, Eye, Inbox, Briefcase, Cpu, Bot, Factory, Monitor, LogOut, BarChart3, Save } from 'lucide-react'
import GlassCard from '../components/ui/GlassCard'
import Button from '../components/ui/Button'
import { supabase, uploadImage } from '../lib/supabase'
import type { CaseStudy, QuoteRequest } from '../types'
import toast from 'react-hot-toast'

const SERVICE_TYPES = ['hardware', 'software', 'industry', 'webapps']
const ADMIN_PASSWORD = import.meta.env.VITE_ADMIN_PASSWORD || 'admin123'

function LoginScreen({ onLogin }: { onLogin: () => void }) {
  const [pw, setPw] = useState('')
  const [error, setError] = useState('')

  function attempt() {
    if (pw === ADMIN_PASSWORD) {
      sessionStorage.setItem('qfl_admin', '1')
      onLogin()
    } else {
      setError('Incorrect password.')
      setPw('')
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-sm w-full"
      >
        <GlassCard className="p-8 text-center">
          <div className="mb-6">
            <img src="/quickforgelabs2.png" alt="Logo" className="h-10 w-auto mx-auto" />
          </div>
          <div className="w-16 h-16 rounded-full bg-accent-cyan/15 border border-accent-cyan/25 flex items-center justify-center mx-auto mb-5">
            <Lock size={28} className="text-accent-cyan" />
          </div>
          <h1 className="text-2xl font-display font-bold mb-1 text-slate-900">Admin Panel</h1>
          <p className="text-sm text-slate-500 mb-6">QuickForgeLabs - Case Study Manager</p>
          <div className="space-y-3">
            <input
              type="password"
              className="input-field text-center tracking-widest"
              placeholder="Enter password"
              value={pw}
              onChange={(e) => { setPw(e.target.value); setError('') }}
              onKeyDown={(e) => e.key === 'Enter' && attempt()}
              autoFocus
            />
            {error && <p className="text-red-400 text-sm">{error}</p>}
            <Button onClick={attempt} fullWidth>
              Access Admin Panel
            </Button>
          </div>
        </GlassCard>
      </motion.div>
    </div>
  )
}

interface FormState {
  id?: string
  title: string
  description: string
  service_type: string
  result_stat: string
  client_type: string
  urls: { label: string; url: string }[]
  existingImages: { id: string; image_url: string; display_order: number }[]
  newImages: File[]
}

const emptyForm: FormState = {
  title: '', description: '', service_type: 'hardware',
  result_stat: '', client_type: '', urls: [],
  existingImages: [], newImages: [],
}

export default function Admin() {
  const [authed, setAuthed] = useState(sessionStorage.getItem('qfl_admin') === '1')
  const [activeTab, setActiveTab] = useState<'leads' | 'portfolio' | 'stats'>('leads')
  const [studies, setStudies] = useState<CaseStudy[]>([])
  const [leads, setLeads] = useState<QuoteRequest[]>([])
  const [loading, setLoading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [siteStats, setSiteStats] = useState({
    projects_delivered: '',
    happy_clients: '',
    industry_sectors: '',
    ontime_delivery: '',
  })
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (authed) {
      loadStudies()
      loadLeads()
      loadStats()
    }
  }, [authed])

  async function loadStats() {
    const { data } = await supabase.from('site_stats').select('*').limit(1).maybeSingle()
    if (data) {
      setSiteStats({
        projects_delivered: data.projects_delivered,
        happy_clients: data.happy_clients,
        industry_sectors: data.industry_sectors,
        ontime_delivery: data.ontime_delivery,
      })
    }
  }

  async function saveStats() {
    setSaving(true)
    const { data: existing } = await supabase.from('site_stats').select('id').limit(1).maybeSingle()
    
    let error;
    if (existing) {
      const { error: err } = await supabase.from('site_stats').update(siteStats).eq('id', existing.id)
      error = err
    } else {
      const { error: err } = await supabase.from('site_stats').insert(siteStats)
      error = err
    }

    setSaving(false)
    if (error) {
      toast.error('Failed to update stats.')
    } else {
      toast.success('Stats updated successfully!')
    }
  }

  async function loadLeads() {
    const { data } = await supabase.from('quote_requests').select('*').order('created_at', { ascending: false })
    if (data) setLeads(data)
  }

  async function deleteLead(id: string) {
    if (!confirm('Delete this lead? This cannot be undone.')) return
    const { error } = await supabase.from('quote_requests').delete().eq('id', id)
    if (error) toast.error('Failed to delete.')
    else { toast.success('Deleted.'); loadLeads() }
  }

  async function loadStudies() {
    setLoading(true)
    const { data } = await supabase
      .from('case_studies')
      .select('*, images:case_study_images(id, image_url, display_order)')
      .order('created_at', { ascending: false })
    if (data) setStudies(data)
    setLoading(false)
  }

  function editStudy(cs: CaseStudy) {
    setForm({
      id: cs.id,
      title: cs.title,
      description: cs.description,
      service_type: cs.service_type,
      result_stat: cs.result_stat || '',
      client_type: cs.client_type || '',
      urls: cs.urls || [],
      existingImages: cs.images?.sort((a, b) => a.display_order - b.display_order) || [],
      newImages: [],
    })
    setShowForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function newStudy() {
    setForm(emptyForm)
    setShowForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function addUrl() {
    setForm((f) => ({ ...f, urls: [...f.urls, { label: '', url: '' }] }))
  }
  function removeUrl(i: number) {
    setForm((f) => ({ ...f, urls: f.urls.filter((_, idx) => idx !== i) }))
  }
  function updateUrl(i: number, field: 'label' | 'url', val: string) {
    setForm((f) => {
      const urls = [...f.urls]
      urls[i] = { ...urls[i], [field]: val }
      return { ...f, urls }
    })
  }

  async function saveStudy() {
    if (!form.title.trim() || !form.description.trim()) {
      toast.error('Title and description are required.')
      return
    }
    const totalImages = form.existingImages.length + form.newImages.length
    if (totalImages < 2 || totalImages > 6) {
      toast.error('Please upload between 2 and 6 images.')
      return
    }
    setSaving(true)
    try {
      let studyId = form.id
      const payload = {
        title: form.title,
        description: form.description,
        service_type: form.service_type,
        result_stat: form.result_stat || null,
        client_type: form.client_type || null,
        urls: form.urls.filter((u) => u.url.trim()),
        updated_at: new Date().toISOString(),
      }

      if (studyId) {
        const { error } = await supabase.from('case_studies').update(payload).eq('id', studyId)
        if (error) throw error
      } else {
        const { data, error } = await supabase.from('case_studies').insert(payload).select().single()
        if (error || !data) throw error
        studyId = data.id
      }

      // Upload new images
      for (let i = 0; i < form.newImages.length; i++) {
        const file = form.newImages[i]
        const path = `${studyId}/${Date.now()}_${i}_${file.name}`
        const url = await uploadImage('case-studies', file, path)
        await supabase.from('case_study_images').insert({
          case_study_id: studyId,
          image_url: url,
          display_order: form.existingImages.length + i,
        })
      }

      toast.success(form.id ? 'Case study updated!' : 'Case study created!')
      setShowForm(false)
      setForm(emptyForm)
      loadStudies()
    } catch (e) {
      toast.error('Failed to save. Check Supabase permissions.')
      console.error(e)
    }
    setSaving(false)
  }

  async function deleteStudy(id: string) {
    const { error } = await supabase.from('case_studies').delete().eq('id', id)
    setDeletingId(null)
    if (error) toast.error('Failed to delete.')
    else { toast.success('Deleted.'); loadStudies() }
  }

  async function removeExistingImage(imgId: string) {
    setForm((f) => ({ ...f, existingImages: f.existingImages.filter((i) => i.id !== imgId) }))
    await supabase.from('case_study_images').delete().eq('id', imgId)
  }

  if (!authed) return <LoginScreen onLogin={() => setAuthed(true)} />

  return (
    <div className="min-h-screen pt-24 pb-32 px-4">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <h1 className="text-3xl font-display font-bold text-slate-900">Admin Dashboard</h1>
            <p className="text-slate-500 text-sm mt-1">Manage incoming leads and portfolio case studies</p>
            
            <div className="flex gap-2 mt-6">
              <button 
                onClick={() => { setActiveTab('leads'); setShowForm(false); }}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all ${
                  activeTab === 'leads' ? 'bg-slate-800 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 border border-transparent'
                }`}
              >
                <Inbox size={16} /> Incoming Leads
                {leads.length > 0 && <span className="ml-1 bg-accent-cyan text-white text-[10px] px-1.5 py-0.5 rounded-full">{leads.length}</span>}
              </button>
              <button 
                onClick={() => setActiveTab('portfolio')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all ${
                  activeTab === 'portfolio' ? 'bg-slate-800 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 border border-transparent'
                }`}
              >
                <Briefcase size={16} /> Portfolio
              </button>
              <button 
                onClick={() => setActiveTab('stats')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all ${
                  activeTab === 'stats' ? 'bg-slate-800 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 border border-transparent'
                }`}
              >
                <BarChart3 size={16} /> Site Stats
              </button>
            </div>
          </div>
          
          <div className="flex gap-3 shrink-0">
            <a href="/" target="_blank" className="btn-ghost text-sm px-4 py-2">
              <Eye size={15} /> View Site
            </a>
            <button 
              onClick={() => { sessionStorage.removeItem('qfl_admin'); setAuthed(false); }}
              className="p-2 rounded-lg border border-slate-200 text-slate-400 hover:text-red-500 hover:border-red-200 transition-colors"
              title="Log Out"
            >
              <LogOut size={18} />
            </button>
            {activeTab === 'portfolio' && (
              <Button onClick={newStudy}>
                <Plus size={16} /> New Case Study
              </Button>
            )}
          </div>
        </div>

        {activeTab === 'leads' ? (
          <div className="space-y-4">
            {leads.length === 0 ? (
              <div className="text-center py-20">
                <p className="text-white/50 text-lg mb-4">No quote requests yet.</p>
              </div>
            ) : (
              leads.map((lead) => (
                <GlassCard key={lead.id} className="p-6">
                  <div className="flex justify-between items-start gap-4 mb-4">
                    <div>
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="font-bold text-lg text-slate-900">{lead.name}</h3>
                        <span className="tag text-xs capitalize bg-slate-100 text-slate-600 border-slate-200">{lead.service_type}</span>
                        <span className="text-xs text-slate-400">{new Date(lead.created_at).toLocaleString()}</span>
                      </div>
                      <div className="flex flex-wrap gap-4 text-sm text-slate-600 mb-1">
                        <a href={`mailto:${lead.email}`} className="hover:text-accent-cyan transition-colors font-medium">📧 {lead.email}</a>
                        {lead.phone && <a href={`tel:${lead.phone}`} className="hover:text-accent-cyan transition-colors font-medium">📱 {lead.phone}</a>}
                      </div>
                    </div>
                    <button onClick={() => deleteLead(lead.id!)}
                      className="p-2 rounded-lg border border-slate-200 text-slate-400 hover:text-red-500 hover:border-red-200 transition-colors shrink-0">
                      <Trash2 size={15} />
                    </button>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-100">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Budget</p>
                      <p className="text-sm font-semibold text-slate-700">{lead.budget}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Timeline</p>
                      <p className="text-sm font-semibold text-slate-700">{lead.timeline}</p>
                    </div>
                    {lead.needs && lead.needs.length > 0 && (
                      <div className="md:col-span-2">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">Specific Needs</p>
                        <div className="flex flex-wrap gap-2">
                          {lead.needs.map(n => (
                            <span key={n} className="text-xs px-2 py-1 bg-white rounded-md border border-slate-200 text-slate-600">{n}</span>
                          ))}
                        </div>
                      </div>
                    )}
                    {lead.extra_details && (
                      <div className="md:col-span-2 mt-2 pt-2 border-t border-slate-200/60">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Message</p>
                        <p className="text-sm text-slate-600 whitespace-pre-wrap leading-relaxed">{lead.extra_details}</p>
                      </div>
                    )}
                  </div>
                </GlassCard>
              ))
            )}
          </div>
        ) : activeTab === 'stats' ? (
          <div className="max-w-2xl mx-auto">
            <GlassCard className="p-8">
              <div className="flex items-center gap-3 mb-8">
                <div className="w-10 h-10 rounded-xl bg-accent-cyan/10 flex items-center justify-center text-accent-cyan">
                  <BarChart3 size={20} />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-slate-900">Manage Site Statistics</h2>
                  <p className="text-sm text-slate-500">These numbers appear on your home page hero section.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-8">
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 block">Projects Delivered</label>
                  <input 
                    className="input-field" 
                    value={siteStats.projects_delivered}
                    onChange={e => setSiteStats({...siteStats, projects_delivered: e.target.value})}
                    placeholder="e.g. 50+"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 block">Happy Clients</label>
                  <input 
                    className="input-field" 
                    value={siteStats.happy_clients}
                    onChange={e => setSiteStats({...siteStats, happy_clients: e.target.value})}
                    placeholder="e.g. 30+"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 block">Industry Sectors</label>
                  <input 
                    className="input-field" 
                    value={siteStats.industry_sectors}
                    onChange={e => setSiteStats({...siteStats, industry_sectors: e.target.value})}
                    placeholder="e.g. 5"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 block">On-time Delivery</label>
                  <input 
                    className="input-field" 
                    value={siteStats.ontime_delivery}
                    onChange={e => setSiteStats({...siteStats, ontime_delivery: e.target.value})}
                    placeholder="e.g. 100%"
                  />
                </div>
              </div>

              <Button onClick={saveStats} disabled={saving} fullWidth className="py-4">
                {saving ? 'Saving...' : <><Save size={18} /> Save Site Statistics</>}
              </Button>
            </GlassCard>
          </div>
        ) : (
          <>
            {/* Edit / Create Form */}
        <AnimatePresence>
          {showForm && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mb-10 overflow-hidden"
            >
              <GlassCard className="p-6 md:p-8">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-xl font-display font-bold text-slate-900">
                    {form.id ? 'Edit Case Study' : 'New Case Study'}
                  </h2>
                  <button onClick={() => setShowForm(false)} className="text-slate-400 hover:text-slate-900 transition-colors">
                    <X size={20} />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {/* Title */}
                  <div className="md:col-span-2">
                    <label className="text-xs text-slate-500 mb-1.5 block font-medium">Project Title *</label>
                    <input className="input-field" placeholder="e.g. Eliminated 40h/week of manual data entry..."
                      value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
                  </div>

                  {/* Service type */}
                  <div>
                    <label className="text-xs text-slate-500 mb-1.5 block font-medium">Service Type *</label>
                    <select className="input-field" value={form.service_type}
                      onChange={(e) => setForm((f) => ({ ...f, service_type: e.target.value }))}>
                      {SERVICE_TYPES.map((t) => (
                        <option key={t} value={t} className="bg-bg-primary">{t}</option>
                      ))}
                    </select>
                  </div>

                  {/* Client type */}
                  <div>
                    <label className="text-xs text-slate-500 mb-1.5 block font-medium">Client Type</label>
                    <input className="input-field" placeholder="e.g. IoT Startup, Logistics Company"
                      value={form.client_type} onChange={(e) => setForm((f) => ({ ...f, client_type: e.target.value }))} />
                  </div>

                  {/* Description */}
                  <div className="md:col-span-2">
                    <label className="text-xs text-slate-500 mb-1.5 block font-medium">Description *</label>
                    <textarea className="textarea-field" rows={5}
                      placeholder="Describe the problem, solution, and outcome. Use line breaks freely."
                      value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
                  </div>

                  {/* Result stat */}
                  <div className="md:col-span-2">
                    <label className="text-xs text-slate-500 mb-1.5 block font-medium">Key Result / Stat</label>
                    <input className="input-field" placeholder="e.g. 40% reduction in pick cycle time"
                      value={form.result_stat} onChange={(e) => setForm((f) => ({ ...f, result_stat: e.target.value }))} />
                  </div>

                  {/* URLs */}
                  <div className="md:col-span-2">
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs text-white/50">Project Links (YouTube, LinkedIn, etc.)</label>
                      <button onClick={addUrl} className="text-xs text-accent-cyan hover:text-accent-cyan-light transition-colors flex items-center gap-1">
                        <Plus size={12} /> Add Link
                      </button>
                    </div>
                    <div className="space-y-2">
                      {form.urls.map((u, i) => (
                        <div key={i} className="flex gap-2">
                          <input className="input-field w-32 text-sm" placeholder="Label" value={u.label}
                            onChange={(e) => updateUrl(i, 'label', e.target.value)} />
                          <input className="input-field flex-1 text-sm" placeholder="https://..." value={u.url}
                            onChange={(e) => updateUrl(i, 'url', e.target.value)} />
                          <button onClick={() => removeUrl(i)} className="p-2 text-slate-400 hover:text-red-400 transition-colors">
                            <X size={16} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Images */}
                  <div className="md:col-span-2">
                    <label className="text-xs text-slate-500 mb-2 block font-medium">
                      Images (2â€“6 required) â€” {form.existingImages.length + form.newImages.length} / 6
                    </label>

                    {/* Existing images */}
                    {form.existingImages.length > 0 && (
                      <div className="flex flex-wrap gap-3 mb-3">
                        {form.existingImages.map((img) => (
                          <div key={img.id} className="relative group">
                            <img src={img.image_url} alt="" className="h-24 w-auto rounded-lg object-cover border border-slate-200 shadow-sm" />
                            <button
                              onClick={() => removeExistingImage(img.id)}
                              className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-red-500 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              <X size={10} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* New images preview */}
                    {form.newImages.length > 0 && (
                      <div className="flex flex-wrap gap-3 mb-3">
                        {form.newImages.map((f, i) => (
                          <div key={i} className="relative group">
                            <img src={URL.createObjectURL(f)} alt="" className="h-24 w-auto rounded-lg object-cover border border-accent-cyan/30" />
                            <button
                              onClick={() => setForm((fst) => ({ ...fst, newImages: fst.newImages.filter((_, idx) => idx !== i) }))}
                              className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-red-500 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              <X size={10} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <input ref={fileRef} type="file" accept="image/*" multiple className="hidden"
                      onChange={(e) => {
                        const files = Array.from(e.target.files || [])
                        const remaining = 6 - form.existingImages.length
                        setForm((f) => ({ ...f, newImages: [...f.newImages, ...files].slice(0, remaining) }))
                      }}
                    />
                    {(form.existingImages.length + form.newImages.length) < 6 && (
                      <button onClick={() => fileRef.current?.click()}
                        className="flex items-center gap-2 px-4 py-3 border border-dashed border-slate-200 rounded-xl text-sm text-slate-500 hover:border-accent-cyan/40 hover:text-slate-900 transition-all w-full justify-center"
                      >
                        <Plus size={16} /> Add Images
                      </button>
                    )}
                    <p className="text-xs text-slate-400 mt-1">Min 2, max 6. Supported: JPG, PNG, WebP</p>
                  </div>
                </div>

                <div className="flex gap-3 mt-6">
                  <Button variant="ghost" onClick={() => setShowForm(false)}>Cancel</Button>
                  <Button onClick={saveStudy} disabled={saving} fullWidth>
                    {saving ? 'Saving...' : form.id ? 'Update Case Study' : 'Publish Case Study'}
                  </Button>
                </div>
              </GlassCard>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Case Studies List */}
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <GlassCard key={i} className="p-5 flex gap-4 animate-pulse">
                <div className="w-24 h-16 rounded-lg bg-white/[0.04]" />
                <div className="flex-1 space-y-2">
                  <div className="h-5 bg-white/[0.04] rounded w-2/3" />
                  <div className="h-4 bg-white/[0.03] rounded w-1/3" />
                </div>
              </GlassCard>
            ))}
          </div>
        ) : studies.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-slate-500 text-lg mb-4">No case studies yet.</p>
            <Button onClick={newStudy}><Plus size={16} /> Add First Case Study</Button>
          </div>
        ) : (
          <div className="space-y-4">
            {studies.map((cs) => (
              <GlassCard key={cs.id} className="p-5 flex flex-col sm:flex-row items-start gap-4">
                {cs.images && cs.images.length > 0 ? (
                  <img
                    src={cs.images.sort((a, b) => a.display_order - b.display_order)[0].image_url}
                    alt={cs.title}
                    className="w-28 h-20 rounded-xl object-cover border border-slate-200 shrink-0 shadow-sm"
                  />
                ) : (
                  <div className="w-28 h-20 rounded-xl bg-slate-100 flex items-center justify-center shrink-0 text-slate-400">
                    {cs.service_type === 'hardware' ? <Cpu size={32} strokeWidth={1.5} /> :
                     cs.service_type === 'software' ? <Bot size={32} strokeWidth={1.5} /> :
                     cs.service_type === 'industry' ? <Factory size={32} strokeWidth={1.5} /> :
                     <Monitor size={32} strokeWidth={1.5} />}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="tag text-xs capitalize bg-slate-100 text-slate-600 border-slate-200">{cs.service_type}</span>
                      <span className="text-xs text-slate-400">{new Date(cs.created_at).toLocaleDateString()}</span>
                      <span className="text-xs text-slate-400 font-bold">{cs.images?.length || 0} images</span>
                    </div>
                    <h3 className="font-bold text-slate-900 text-sm mb-1 line-clamp-1">{cs.title}</h3>
                  {cs.result_stat && (
                    <p className="text-xs text-accent-cyan-light">{cs.result_stat}</p>
                  )}
                  {cs.urls && cs.urls.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-2">
                      {cs.urls.map((u, i) => (
                        <a key={i} href={u.url} target="_blank" rel="noreferrer"
                          className="flex items-center gap-1 text-xs text-slate-500 hover:text-accent-cyan transition-colors">
                          <ExternalLink size={10} />{u.label}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex gap-2 shrink-0 items-center">
                  <button onClick={() => editStudy(cs)}
                    className="p-2 rounded-lg border border-slate-200 text-slate-400 hover:text-accent-cyan hover:border-accent-cyan/30 transition-colors">
                    <Edit3 size={15} />
                  </button>
                  {deletingId === cs.id ? (
                    <div className="flex items-center gap-2 bg-red-50 border border-red-100 px-3 py-1.5 rounded-lg">
                      <span className="text-xs text-red-600 font-bold">Sure?</span>
                      <button onClick={() => deleteStudy(cs.id)} className="text-xs text-red-600 hover:text-red-800 font-bold transition-colors">Yes</button>
                      <span className="text-slate-300">|</span>
                      <button onClick={() => setDeletingId(null)} className="text-xs text-slate-400 hover:text-slate-600 transition-colors">No</button>
                    </div>
                  ) : (
                    <button onClick={() => setDeletingId(cs.id)}
                      className="p-2 rounded-lg border border-slate-200 text-slate-400 hover:text-red-500 hover:border-red-200 transition-colors">
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              </GlassCard>
            ))}
          </div>
        )}
        </>
        )}
      </div>
    </div>
  )
}
