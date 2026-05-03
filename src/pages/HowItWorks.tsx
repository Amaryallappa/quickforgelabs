import { Link } from 'react-router-dom'
import { MessageSquare, Search, CheckCircle, Wrench, Rocket } from 'lucide-react'
import AnimatedSection from '../components/ui/AnimatedSection'
import GlassCard from '../components/ui/GlassCard'

const steps = [
  {
    icon: MessageSquare,
    number: '01',
    title: 'You Tell Us Your Challenge',
    time: '2 minutes',
    body: "Fill out our short step-by-step form. Tell us what type of project you need and what problem you're trying to solve. No need to know the technical solution yet — that's our job.",
    iconBg: 'bg-blue-600',
  },
  {
    icon: Search,
    number: '02',
    title: 'We Scope the Solution',
    time: 'Within 24–48 hours',
    body: 'One of our engineers reviews your request, asks 2–3 clarifying questions, then prepares a clear scope document with what will be built, estimated timeline, and a fixed price.',
    iconBg: 'bg-violet-600',
  },
  {
    icon: CheckCircle,
    number: '03',
    title: 'You Approve & We Start',
    time: 'Day 1',
    body: 'Happy with the scope? Sign the simple 1-page agreement, pay 30% advance, and we kick off. You get direct access to the engineer building your project.',
    iconBg: 'bg-emerald-600',
  },
  {
    icon: Wrench,
    number: '04',
    title: 'We Build With You',
    time: 'Throughout project',
    body: "Weekly progress updates. Milestone deliverables for your review before we proceed. You can give feedback at every stage — not just at the end. We don't disappear and return with a surprise.",
    iconBg: 'bg-orange-500',
  },
  {
    icon: Rocket,
    number: '05',
    title: 'Delivery, Handover & Support',
    time: 'Final week',
    body: 'Full demo/walkthrough with your team. Complete documentation. All source files handed over - you own everything. 30-60 day support window included in every project.',
    iconBg: 'bg-cyan-600',
  },
]

const timelines = [
  { type: 'Excel / Power Automate flow', duration: '3-7 days' },
  { type: 'Python automation script', duration: '5-10 days' },
  { type: 'PCB design (simple)', duration: '3-5 days' },
  { type: 'PCB design (complex multi-layer)', duration: '2-3 weeks' },
  { type: 'Power BI dashboard', duration: '5-10 days' },
  { type: 'Web scraper', duration: '3-7 days' },
  { type: 'Web app (simple)', duration: '3-5 weeks' },
  { type: 'Machine integration', duration: '2-6 weeks' },
  { type: 'Full hardware product', duration: '6-10 weeks' },
]

export default function HowItWorks() {
  return (
    <div className="min-h-screen pt-24 pb-32 px-4">
      <div className="max-w-4xl mx-auto">
        <AnimatedSection className="text-center mb-20">
          <span className="tag mb-4 inline-flex">Our Process</span>
          <h1 className="section-heading mb-4">Simple Process. No Surprises.</h1>
          <p className="section-sub mx-auto text-slate-500">
            We've designed our entire engagement to be clear, fast, and stress-free — from your first message to final delivery.
          </p>
        </AnimatedSection>

        {/* Steps */}
        <div className="space-y-5">
          {steps.map((s, i) => {
            const Icon = s.icon
            return (
              <AnimatedSection key={s.number} delay={i * 0.1}>
                <GlassCard className="p-6 md:p-8 flex flex-col md:flex-row gap-6">
                  <div className={`w-14 h-14 rounded-2xl ${s.iconBg} flex items-center justify-center shrink-0 shadow-md`}>
                    <Icon size={24} className="text-white" />
                  </div>
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-3 mb-3">
                      <span className="font-mono text-xs text-accent-cyan font-bold">{s.number}</span>
                      <h3 className="font-display font-semibold text-slate-900 text-lg">{s.title}</h3>
                      <span className="text-xs text-slate-400 border border-slate-200 px-2 py-0.5 rounded-full ml-auto">
                        {s.time}
                      </span>
                    </div>
                    <p className="text-slate-500 leading-relaxed text-sm">{s.body}</p>
                  </div>
                </GlassCard>
              </AnimatedSection>
            )
          })}
        </div>

        {/* Payment Terms */}
        <AnimatedSection className="mt-20">
          <h2 className="text-2xl font-display font-semibold mb-6">How payment works</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { pct: '30%', label: 'On project kickoff' },
              { pct: '30%', label: 'At midpoint milestone' },
              { pct: '40%', label: 'On delivery & acceptance' },
            ].map((p, i) => (
              <GlassCard key={i} className="p-6 text-center">
                <div className="text-4xl font-display font-bold text-accent-cyan mb-2">{p.pct}</div>
                <div className="text-sm text-slate-500">{p.label}</div>
              </GlassCard>
            ))}
          </div>
          <p className="text-xs text-slate-400 mt-4 text-center">
            For smaller projects (under ₹15,000 / $200): 50% / 50%
          </p>
        </AnimatedSection>

        {/* Timeline table */}
        <AnimatedSection className="mt-20">
          <h2 className="text-2xl font-display font-semibold mb-6">Typical project timelines</h2>
          <GlassCard className="overflow-hidden">
            <div className="divide-y divide-slate-100">
              {timelines.map((t, i) => (
                <div key={i} className="flex items-center justify-between px-6 py-4 hover:bg-slate-50 transition-colors">
                  <span className="text-sm text-slate-600">{t.type}</span>
                  <span className="text-sm font-mono font-medium text-accent-cyan">{t.duration}</span>
                </div>
              ))}
            </div>
          </GlassCard>
        </AnimatedSection>

        {/* Ownership */}
        <AnimatedSection className="mt-16">
          <GlassCard className="p-8">
            <h2 className="text-xl font-display font-semibold mb-5">Everything we build is yours</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {['Full source code & design files', 'All documentation', 'Deployment access / credentials', 'No vendor lock-in', 'No licensing fees on our custom work', 'IP transfer on final delivery'].map((item) => (
                <div key={item} className="flex items-center gap-2 text-sm text-slate-600">
                  <CheckCircle size={15} className="text-accent-cyan shrink-0" />
                  {item}
                </div>
              ))}
            </div>
          </GlassCard>
        </AnimatedSection>

        {/* CTA */}
        <AnimatedSection className="text-center mt-20">
          <h3 className="text-2xl font-display font-semibold mb-3">Ready to get started?</h3>
          <p className="text-slate-500 mb-6 text-sm">Fill out our 2-minute form and we'll have a quote ready within 48 hours.</p>
          <Link to="/get-quote" className="btn-primary text-base px-8 py-4">
            Get Your Free Quote →
          </Link>
        </AnimatedSection>
      </div>
    </div>
  )
}
