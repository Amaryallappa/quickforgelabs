import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Mail, Phone, Linkedin, Youtube, MessageSquare, Calendar, Github } from 'lucide-react'
import AnimatedSection from '../components/ui/AnimatedSection'
import GlassCard from '../components/ui/GlassCard'
import Button from '../components/ui/Button'
import { supabase } from '../lib/supabase'
import { quoteSchema } from '../lib/validation'
import toast from 'react-hot-toast'
import { z } from 'zod'

export default function Contact() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '' })
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  async function send() {
    const result = quoteSchema.safeParse({
      name: form.name,
      email: form.email,
      phone: form.phone,
      details: form.message,
    })

    if (!result.success) {
      const newErrors: Record<string, string> = {}
      result.error?.issues?.forEach((e) => {
        if (e.path[0]) {
          const key = e.path[0] === 'details' ? 'message' : e.path[0] as string
          newErrors[key] = e.message
        }
      })
      setErrors(newErrors)
      toast.error('Please fix the errors in the form.')
      return
    }

    setErrors({})
    setSending(true)
    const { error } = await supabase.from('quote_requests').insert({
      service_type: 'contact',
      needs: [],
      timeline: 'flexible',
      budget: 'discuss',
      name: form.name,
      email: form.email,
      phone: form.phone || null,
      extra_details: form.message,
    })
    setSending(false)
    if (error) {
      toast.error('Failed to send. Please email us directly.')
    } else {
      setSent(true)
      toast.success('Message sent!')
    }
  }

  return (
    <div className="min-h-screen pt-24 pb-32 px-4">
      <div className="max-w-4xl mx-auto">
        <AnimatedSection className="text-center mb-16">
          <span className="tag mb-4 inline-flex">Contact</span>
          <h1 className="section-heading mb-4">Let's Talk</h1>
          <p className="section-sub mx-auto text-slate-500">
            Have a project or just want to chat? We're happy to have a conversation. No sales pitch — just engineers who listen.
          </p>
        </AnimatedSection>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Left â€” Options */}
          <div className="space-y-5">
            <AnimatedSection direction="left">
              <GlassCard className="p-6">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-12 h-12 rounded-2xl bg-accent-cyan/10 border border-accent-cyan/20 flex items-center justify-center shadow-sm">
                    <MessageSquare size={22} className="text-accent-cyan" />
                  </div>
                  <h3 className="font-semibold text-slate-900">Have a project?</h3>
                </div>
                <p className="text-sm text-slate-500 mb-4">Ready to share your requirements? Our 5-step wizard takes 2 minutes.</p>
                <Link to="/get-quote" className="btn-primary text-sm px-5 py-2.5 inline-flex">
                  Get a Free Quote →
                </Link>
              </GlassCard>
            </AnimatedSection>

            <AnimatedSection direction="left" delay={0.1}>
              <GlassCard className="p-6">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-12 h-12 rounded-2xl bg-accent-cyan/10 border border-accent-cyan/20 flex items-center justify-center shadow-sm">
                    <Calendar size={22} className="text-accent-cyan" />
                  </div>
                  <h3 className="font-semibold text-slate-900">Prefer a call first?</h3>
                </div>
                <p className="text-sm text-slate-500 mb-4">Book a free 15-min discovery call. No prep needed.</p>
                <a href="mailto:quickforgelabs@gmail.com?subject=Discovery Call Request" className="btn-ghost text-sm px-5 py-2.5 inline-flex">
                  Request a Call →
                </a>
              </GlassCard>
            </AnimatedSection>

            <AnimatedSection direction="left" delay={0.15}>
              <GlassCard className="p-6 space-y-4">
                <h3 className="font-semibold text-slate-900 mb-2">Direct Contact</h3>
                {[
                  { icon: Mail, label: 'quickforgelabs@gmail.com', href: 'mailto:quickforgelabs@gmail.com' },
                  { icon: Phone, label: '+91 9481658414', href: 'tel:+919481658414' },
                  { icon: Linkedin, label: 'linkedin.com/in/quick-forge-labs', href: 'https://www.linkedin.com/in/quick-forge-labs' },
                  { icon: Youtube, label: 'youtube.com/@Quickforgelabs', href: 'https://www.youtube.com/@Quickforgelabs' },
                  { icon: Github, label: 'github.com/quickforgelabs', href: 'https://github.com/quickforgelabs' },
                ].map((item) => {
                  const Icon = item.icon
                  return (
                    <a key={item.label} href={item.href} target="_blank" rel="noreferrer"
                      className="flex items-center gap-3 text-sm text-slate-500 hover:text-accent-cyan transition-colors group">
                      <Icon size={15} className="text-accent-cyan shrink-0 group-hover:scale-110 transition-transform" />
                      {item.label}
                    </a>
                  )
                })}
                <div className="pt-2 border-t border-slate-100">
                  <p className="text-xs text-slate-400">Mon–Fri 9AM–7PM IST · Sat 10AM–3PM</p>
                </div>
              </GlassCard>
            </AnimatedSection>
          </div>

          {/* Right â€” Simple form */}
          <AnimatedSection direction="right">
            <GlassCard className="p-6 h-full">
              <h3 className="font-semibold text-slate-900 mb-5">Or just drop us a message</h3>
              {sent ? (
                <div className="text-center py-10">
                  <div className="text-4xl mb-3">✅</div>
                  <p className="text-slate-900 font-semibold mb-2">Message received!</p>
                  <p className="text-sm text-slate-500">We'll get back to you within 24 hours.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <label className="text-xs text-slate-500 mb-1.5 block">Your Name *</label>
                    <input className="input-field" placeholder="Name" value={form.name}
                      onChange={(e) => {
                        const val = e.target.value
                        setForm((f) => ({ ...f, name: val }))
                        const res = quoteSchema.shape.name.safeParse(val)
                        setErrors(prev => ({ ...prev, name: res.success ? '' : (res.error?.issues?.[0]?.message || 'Invalid') }))
                      }} />
                    {errors.name && <p className="text-[10px] text-red-400 mt-1">{errors.name}</p>}
                  </div>
                  <div>
                    <label className="text-xs text-slate-500 mb-1.5 block">Your Email *</label>
                    <input className="input-field" type="email" placeholder="you@email.com" value={form.email}
                      onChange={(e) => {
                        const val = e.target.value
                        setForm((f) => ({ ...f, email: val }))
                        const res = quoteSchema.shape.email.safeParse(val)
                        setErrors(prev => ({ ...prev, email: res.success ? '' : (res.error?.issues?.[0]?.message || 'Invalid') }))
                      }} />
                    {errors.email && <p className="text-[10px] text-red-400 mt-1">{errors.email}</p>}
                  </div>
                  <div>
                    <label className="text-xs text-slate-500 mb-1.5 block">Your Mobile Number (Optional)</label>
                    <input className="input-field" type="tel" placeholder="10-digit number" value={form.phone}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, '').slice(0, 10)
                        setForm((f) => ({ ...f, phone: val }))
                        const res = quoteSchema.shape.phone.safeParse(val)
                        setErrors(prev => ({ ...prev, phone: res.success ? '' : (res.error?.issues?.[0]?.message || 'Invalid') }))
                      }} />
                    {errors.phone && <p className="text-[10px] text-red-400 mt-1">{errors.phone}</p>}
                  </div>
                  <div>
                    <label className="text-xs text-slate-500 mb-1.5 block">Message *</label>
                    <textarea className="textarea-field" rows={5}
                      placeholder="Tell us what you need..." value={form.message}
                      onChange={(e) => {
                        const val = e.target.value
                        setForm((f) => ({ ...f, message: val }))
                        const res = quoteSchema.shape.details.safeParse(val)
                        setErrors(prev => ({ ...prev, message: res.success ? '' : (res.error?.issues?.[0]?.message || 'Invalid') }))
                      }} />
                    {errors.message && <p className="text-[10px] text-red-400 mt-1">{errors.message}</p>}
                  </div>
                  <Button onClick={send} disabled={sending} fullWidth>
                    {sending ? 'Sending...' : 'Send Message'}
                  </Button>
                  <p className="text-xs text-slate-500 text-center">
                    A real engineer (not a bot) will reply within 24 hours.
                  </p>
                </div>
              )}
            </GlassCard>
          </AnimatedSection>
        </div>
      </div>
    </div>
  )
}
