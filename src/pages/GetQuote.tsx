import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { CheckCircle, ArrowLeft, ArrowRight, Send, Cpu, Bot, Factory, Monitor, Zap, Calendar, CalendarDays, Infinity as InfinityIcon } from 'lucide-react'
import Button from '../components/ui/Button'
import GlassCard from '../components/ui/GlassCard'
import { supabase } from '../lib/supabase'
import { quoteSchema } from '../lib/validation'
import toast from 'react-hot-toast'
import { z } from 'zod'

const STEPS = 5

const serviceCards = [
  { value: 'hardware', icon: Cpu, title: 'Hardware & Electronics', desc: 'PCB, 3D design, simulation, fabrication', iconBg: 'bg-blue-600' },
  { value: 'software', icon: Bot, title: 'Software & Automation', desc: 'RPA, Python, Excel, web scraping', iconBg: 'bg-violet-600' },
  { value: 'industry', icon: Factory, title: 'Industry Integration', desc: 'Robots, AMR/AGV, SCADA, machines', iconBg: 'bg-orange-500' },
  { value: 'webapps', icon: Monitor, title: 'Web & App Dev', desc: 'Websites, web apps, mobile, dashboards', iconBg: 'bg-emerald-600' },
]

const needsByService: Record<string, { value: string; label: string }[]> = {
  hardware: [
    { value: 'pcb_new', label: 'PCB design (new from scratch)' },
    { value: 'pcb_fab', label: 'PCB fabrication & assembly' },
    { value: '3d_design', label: '3D product / enclosure design' },
    { value: 'simulation', label: 'Simulation or stress testing' },
    { value: 'firmware', label: 'Need firmware / embedded code too' },
    { value: 'redesign', label: 'Redesign / improve existing hardware' },
    { value: 'idea_only', label: "I have an idea but don't know where to start" },
  ],
  software: [
    { value: 'excel_auto', label: 'Automate repetitive data/Excel work' },
    { value: 'power_automate', label: 'Power Automate / Power Apps flow' },
    { value: 'power_bi', label: 'Power BI dashboard' },
    { value: 'web_scraping', label: 'Scrape data from websites' },
    { value: 'integration', label: 'Connect two software systems together' },
    { value: 'python_ahk', label: 'Python / AHK automation script' },
    { value: 'selenium', label: 'Web browser automation (Selenium)' },
  ],
  industry: [
    { value: 'amr_agv', label: 'Install/integrate an AMR or AGV' },
    { value: 'm2m', label: 'Connect machines to each other' },
    { value: 'plc_scada', label: 'Set up PLC / SCADA system' },
    { value: 'robot', label: 'Install / commission a robot arm' },
    { value: 'vision', label: 'Add machine vision / inspection' },
    { value: 'dashboard', label: 'Build a production monitoring dashboard' },
    { value: 'survey', label: 'I need a site survey first' },
  ],
  webapps: [
    { value: 'website', label: 'Business website / landing page' },
    { value: 'webapp', label: 'Custom web application' },
    { value: 'internal_tool', label: 'Internal tool / admin dashboard' },
    { value: 'mobile', label: 'Mobile app (Android / iOS)' },
    { value: 'api', label: 'API integration / third-party connection' },
    { value: 'redesign', label: 'Redesign existing website' },
  ],
}

const timelineOptions = [
  { value: 'asap', icon: Zap, label: 'ASAP', sub: 'within 2 weeks' },
  { value: '1_month', icon: Calendar, label: 'Within 1 month', sub: '' },
  { value: '1_3_months', icon: CalendarDays, label: '1–3 months', sub: '' },
  { value: 'flexible', icon: InfinityIcon, label: 'Flexible', sub: 'no fixed deadline' },
]

const budgetOptions = [
  { value: 'under_20k', label: 'Under ₹20,000', sub: '/ $250' },
  { value: '20k_60k', label: '₹20,000 – ₹60,000', sub: '/ $250–$750' },
  { value: '60k_150k', label: '₹60,000 – ₹1,50,000', sub: '/ $750–$1,800' },
  { value: '150k_500k', label: '₹1,50,000 – ₹5,00,000', sub: '/ $1,800–$6,000' },
  { value: 'above_500k', label: 'Above ₹5,00,000', sub: '/ $6,000+' },
  { value: 'discuss', label: 'I\'d rather discuss', sub: 'this' },
]

interface FormState {
  serviceType: string
  needs: string[]
  timeline: string
  budget: string
  name: string
  email: string
  phone: string
  details: string
}

export default function GetQuote() {
  const navigate = useNavigate()
  const [step, setStep] = useState(1)
  const [submitted, setSubmitted] = useState(false)
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState<FormState>({
    serviceType: '', needs: [], timeline: '', budget: '',
    name: '', email: '', phone: '', details: '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  const progress = ((step - 1) / STEPS) * 100

  function toggleNeed(val: string) {
    setForm((f) => ({
      ...f,
      needs: f.needs.includes(val) ? f.needs.filter((n) => n !== val) : [...f.needs, val],
    }))
  }

  async function handleSubmit() {
    const result = quoteSchema.safeParse({
      name: form.name,
      email: form.email,
      phone: form.phone,
      details: form.details,
    })

    if (!result.success) {
      const newErrors: Record<string, string> = {}
      result.error?.issues?.forEach((e) => {
        if (e.path[0]) newErrors[e.path[0] as string] = e.message
      })
      setErrors(newErrors)
      toast.error('Please fix the errors in the form.')
      return
    }

    setErrors({})
    setLoading(true)
    const { error } = await supabase.from('quote_requests').insert({
      service_type: form.serviceType,
      needs: form.needs,
      timeline: form.timeline,
      budget: form.budget,
      name: form.name,
      email: form.email,
      phone: form.phone || null,
      extra_details: form.details || null,
    })
    setLoading(false)
    if (error) {
      toast.error('Something went wrong. Please try again.')
    } else {
      setSubmitted(true)
    }
  }

  const slideVariants = {
    enter: (dir: number) => ({ x: dir > 0 ? 60 : -60, opacity: 0 }),
    center: { x: 0, opacity: 1 },
    exit: (dir: number) => ({ x: dir > 0 ? -60 : 60, opacity: 0 }),
  }
  const [direction, setDirection] = useState(1)

  function goNext(auto = false) {
    setDirection(1)
    setStep((s) => Math.min(s + 1, STEPS))
  }
  function goBack() {
    setDirection(-1)
    setStep((s) => Math.max(s - 1, 1))
  }

  if (submitted) {
    return (
      <div className="min-h-screen pt-24 pb-32 px-4 flex items-center justify-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-lg w-full text-center"
        >
          <GlassCard className="p-10">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2, type: 'spring', stiffness: 200 }}
              className="w-20 h-20 rounded-full bg-accent-cyan/20 border border-accent-cyan/30 flex items-center justify-center mx-auto mb-6"
            >
              <CheckCircle size={36} className="text-accent-cyan" />
            </motion.div>
            <h2 className="text-3xl font-display font-bold text-slate-900 mb-3">You're all set!</h2>
            <p className="text-slate-500 mb-6 leading-relaxed">
              Thanks, <span className="text-slate-900">{form.name.split(' ')[0]}</span>! We've received your request.
              One of our engineers will review your requirements and get back to you within{' '}
              <span className="text-accent-cyan">48 hours</span> — usually sooner.
            </p>
            <div className="glass-card p-4 text-left text-sm space-y-2 mb-6 bg-slate-50 border-slate-100">
              <p><span className="text-slate-500">Service:</span> <span className="text-slate-900 capitalize">{form.serviceType}</span></p>
              <p><span className="text-slate-500">Timeline:</span> <span className="text-slate-900">{form.timeline}</span></p>
              <p><span className="text-slate-500">Budget:</span> <span className="text-slate-900">{form.budget}</span></p>
              <p><span className="text-slate-500">Contact:</span> <span className="text-slate-900">{form.email}</span></p>
            </div>
            <p className="text-sm text-slate-500">Keep an eye on your inbox at <span className="text-slate-700">{form.email}</span></p>
          </GlassCard>
        </motion.div>
      </div>
    )
  }

  return (
    <div className="min-h-screen pt-24 pb-32 px-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="text-center mb-10">
          <h1 className="text-3xl md:text-4xl font-display font-bold text-slate-900 mb-3">Get a Free Quote</h1>
          <p className="text-slate-500 text-sm">Takes 2 minutes. No obligation.</p>
        </motion.div>

        {/* Progress */}
        <div className="mb-8">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>Step {step} of {STEPS}</span>
            <span>{step < STEPS ? 'almost there!' : 'last step!'}</span>
          </div>
          <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-accent-cyan to-blue-400 rounded-full"
              animate={{ width: `${(step / STEPS) * 100}%` }}
              transition={{ duration: 0.4 }}
            />
          </div>
          <div className="flex justify-between mt-2">
            {Array.from({ length: STEPS }).map((_, i) => (
              <div
                key={i}
                className={`w-2 h-2 rounded-full transition-all duration-300 ${
                  i < step ? 'bg-accent-cyan' : 'bg-slate-200'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Step Content */}
        <AnimatePresence mode="wait" custom={direction}>
          <motion.div
            key={step}
            custom={direction}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            <GlassCard className="p-6 md:p-8">
              {/* Step 1 â€” Service Type */}
              {step === 1 && (
                <div>
                  <h2 className="text-xl font-display font-semibold text-slate-900 mb-2">What do you need?</h2>
                  <p className="text-sm text-slate-500 mb-6">Pick the one that fits best. You can add detail later.</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {serviceCards.map((svc) => {
                      const Icon = svc.icon
                      return (
                      <motion.button
                        key={svc.value}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => {
                          setForm((f) => ({ ...f, serviceType: svc.value, needs: [] }))
                          setTimeout(goNext, 200)
                        }}
                        className={`p-4 rounded-xl border text-left transition-all duration-200 ${
                          form.serviceType === svc.value
                            ? 'border-accent-cyan/60 bg-accent-cyan/5 shadow-sm'
                            : 'border-slate-100 hover:border-accent-cyan/30 hover:bg-slate-50'
                        }`}
                      >
                        <div className={`w-12 h-12 rounded-xl ${svc.iconBg} flex items-center justify-center mb-4 shadow-md group-hover:scale-110 transition-transform`}>
                          <Icon size={24} className="text-white" />
                        </div>
                        <div className="font-semibold text-sm text-slate-900 mb-1">{svc.title}</div>
                        <div className="text-xs text-slate-500">{svc.desc}</div>
                      </motion.button>
                      )
                    })}
                  </div>
                  <button
                    onClick={() => navigate('/contact')}
                    className="mt-4 text-sm text-slate-400 hover:text-slate-600 transition-colors"
                  >
                    Not sure yet? → Help me decide
                  </button>
                </div>
              )}

              {/* Step 2 â€” Needs */}
              {step === 2 && form.serviceType && (
                <div>
                  <h2 className="text-xl font-display font-semibold text-slate-900 mb-2">What's the main challenge?</h2>
                  <p className="text-sm text-slate-500 mb-6">Pick all that apply.</p>
                  <div className="flex flex-wrap gap-2 mb-6">
                    {needsByService[form.serviceType]?.map((n) => (
                      <motion.button
                        key={n.value}
                        whileHover={{ scale: 1.03 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => toggleNeed(n.value)}
                        className={`px-4 py-2 rounded-full text-sm font-bold border transition-all duration-300 ${
                          form.needs.includes(n.value)
                            ? 'bg-slate-800 text-white border-slate-800 shadow-md'
                            : 'bg-white border-slate-200 text-slate-500 hover:border-accent-cyan/30 hover:text-slate-900'
                        }`}
                      >
                        {n.label}
                      </motion.button>
                    ))}
                  </div>
                  <div className="flex gap-3">
                    <Button variant="ghost" onClick={goBack}><ArrowLeft size={16} /> Back</Button>
                    <Button onClick={goNext} fullWidth disabled={form.needs.length === 0}>
                      Next <ArrowRight size={16} />
                    </Button>
                  </div>
                </div>
              )}

              {/* Step 3 — Timeline */}
              {step === 3 && (
                <div>
                  <h2 className="text-xl font-display font-semibold text-slate-900 mb-2">When do you need this?</h2>
                  <p className="text-sm text-slate-500 mb-6">No commitment — just helps us prioritize.</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
                    {timelineOptions.map((t) => {
                      const Icon = t.icon
                      return (
                      <motion.button
                        key={t.value}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => {
                          setForm((f) => ({ ...f, timeline: t.value }))
                          setTimeout(goNext, 200)
                        }}
                        className={`p-4 rounded-xl border text-left flex items-center transition-all duration-300 ${
                          form.timeline === t.value
                            ? 'border-slate-800 bg-slate-800 text-white shadow-lg'
                            : 'border-slate-100 hover:border-accent-cyan/30 hover:bg-slate-50 text-slate-900'
                        }`}
                      >
                        <div className={`mr-3 ${form.timeline === t.value ? 'text-white' : 'text-accent-cyan'}`}><Icon size={20} /></div>
                        <div>
                          <span className={`font-bold text-sm block ${form.timeline === t.value ? 'text-white' : 'text-slate-900'}`}>{t.label}</span>
                          {t.sub && <span className={`text-xs block ${form.timeline === t.value ? 'text-slate-300' : 'text-slate-500'}`}>{t.sub}</span>}
                        </div>
                      </motion.button>
                      )
                    })}
                  </div>
                  <Button variant="ghost" onClick={goBack}><ArrowLeft size={16} /> Back</Button>
                </div>
              )}

              {/* Step 4 â€” Budget */}
              {step === 4 && (
                <div>
                  <h2 className="text-xl font-display font-semibold text-slate-900 mb-2">Any idea about your budget?</h2>
                  <p className="text-sm text-slate-500 mb-6">We work with all sizes. Helps us suggest the right approach.</p>
                  <div className="space-y-2 mb-6">
                    {budgetOptions.map((b) => (
                      <motion.button
                        key={b.value}
                        whileHover={{ scale: 1.01 }}
                        whileTap={{ scale: 0.99 }}
                        onClick={() => {
                          setForm((f) => ({ ...f, budget: b.value }))
                          setTimeout(goNext, 200)
                        }}
                        className={`w-full p-4 rounded-xl border text-left flex items-center justify-between transition-all duration-300 ${
                          form.budget === b.value
                            ? 'border-slate-800 bg-slate-800 text-white shadow-lg'
                            : 'border-slate-100 hover:border-accent-cyan/30 hover:bg-slate-50 text-slate-900'
                        }`}
                      >
                        <span className={`font-bold text-sm ${form.budget === b.value ? 'text-white' : 'text-slate-900'}`}>{b.label}</span>
                        <span className={`text-xs ${form.budget === b.value ? 'text-slate-300' : 'text-slate-500'}`}>{b.sub}</span>
                      </motion.button>
                    ))}
                  </div>
                  <p className="text-xs text-slate-400 text-center mb-4">All quotes are fixed-price. No hourly surprises.</p>
                  <Button variant="ghost" onClick={goBack}><ArrowLeft size={16} /> Back</Button>
                </div>
              )}

              {/* Step 5 â€” Contact */}
              {step === 5 && (
                <div>
                  <h2 className="text-xl font-display font-semibold text-slate-900 mb-2">Last step — how do we reach you?</h2>
                  <p className="text-sm text-slate-500 mb-6">We'll reply within 24–48 hours. No spam, ever.</p>
                  <div className="space-y-4 mb-4">
                    <div>
                      <label className="text-xs text-slate-500 mb-1.5 block">Full Name *</label>
                      <input
                        className="input-field"
                        placeholder="Your name"
                        value={form.name}
                        onChange={(e) => {
                          const val = e.target.value
                          setForm((f) => ({ ...f, name: val }))
                          const res = quoteSchema.shape.name.safeParse(val)
                          setErrors(prev => ({ ...prev, name: res.success ? '' : (res.error?.issues?.[0]?.message || 'Invalid') }))
                        }}
                      />
                      {errors.name && <p className="text-[10px] text-red-400 mt-1">{errors.name}</p>}
                    </div>
                    <div>
                      <label className="text-xs text-slate-500 mb-1.5 block">Email Address *</label>
                      <input
                        className="input-field"
                        type="email"
                        placeholder="you@company.com"
                        value={form.email}
                        onChange={(e) => {
                          const val = e.target.value
                          setForm((f) => ({ ...f, email: val }))
                          const res = quoteSchema.shape.email.safeParse(val)
                          setErrors(prev => ({ ...prev, email: res.success ? '' : (res.error?.issues?.[0]?.message || 'Invalid') }))
                        }}
                      />
                      {errors.email && <p className="text-[10px] text-red-400 mt-1">{errors.email}</p>}
                    </div>
                    <div>
                      <label className="text-xs text-slate-500 mb-1.5 block">Phone / WhatsApp <span className="text-white/50">(optional)</span></label>
                      <input
                        className="input-field"
                        placeholder="10-digit mobile number"
                        value={form.phone}
                        onChange={(e) => {
                          const val = e.target.value.replace(/\D/g, '').replace(/^0+/, '')
                          setForm((f) => ({ ...f, phone: val }))
                          const res = quoteSchema.shape.phone.safeParse(val)
                          setErrors(prev => ({ ...prev, phone: res.success ? '' : (res.error?.issues?.[0]?.message || 'Invalid') }))
                        }}
                      />
                      {errors.phone && <p className="text-[10px] text-red-400 mt-1">{errors.phone}</p>}
                    </div>
                    <div>
                      <label className="text-xs text-slate-500 mb-1.5 block">Extra details <span className="text-white/50">(optional)</span></label>
                      <textarea
                        className="textarea-field"
                        rows={3}
                        placeholder="Describe your project briefly..."
                        maxLength={500}
                        value={form.details}
                        onChange={(e) => {
                          const val = e.target.value
                          setForm((f) => ({ ...f, details: val }))
                          const res = quoteSchema.shape.details.safeParse(val)
                          setErrors(prev => ({ ...prev, details: res.success ? '' : (res.error?.issues?.[0]?.message || 'Invalid') }))
                        }}
                      />
                      {errors.details && <p className="text-[10px] text-red-400 mt-1">{errors.details}</p>}
                    </div>
                  </div>
                  <div className="flex gap-3 mb-4">
                    <Button variant="ghost" onClick={goBack}><ArrowLeft size={16} /> Back</Button>
                    <Button onClick={handleSubmit} fullWidth disabled={loading}>
                      {loading ? 'Sending...' : "Send My Request — It's Free"}
                      <Send size={16} />
                    </Button>
                  </div>
                  <div className="flex items-center justify-center gap-4 text-xs text-slate-400">
                    <span>🔒 Your info is safe</span>
                    <span>·</span>
                    <span>📧 Reply within 48h</span>
                    <span>·</span>
                    <span>✅ No obligation</span>
                  </div>
                </div>
              )}
            </GlassCard>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}
