import { Link } from 'react-router-dom'
import { CheckCircle, Wrench, Zap, Handshake, Box, Cpu, Bot, Factory, Monitor } from 'lucide-react'
import AnimatedSection from '../components/ui/AnimatedSection'
import GlassCard from '../components/ui/GlassCard'

const values = [
  { icon: Wrench, title: 'Build it right', desc: "We don't cut corners. Ever." },
  { icon: Zap, title: 'Respect your time', desc: 'Fast turnarounds, real deadlines.' },
  { icon: Handshake, title: 'No surprises', desc: 'Fixed prices, clear scope, honest communication.' },
  { icon: Box, title: 'You own it all', desc: 'Full IP transfer on every project.' },
]

const team = [
  { name: 'Hardware Lead', role: 'PCB & Embedded Engineer', skills: ['KiCad', 'Altium', 'SolidWorks', 'ESP32', 'STM32'], icon: Cpu, iconBg: 'bg-blue-600' },
  { name: 'Automation Lead', role: 'RPA & Software Engineer', skills: ['Power Automate', 'Power BI', 'Python', 'Selenium', 'AHK'], icon: Bot, iconBg: 'bg-violet-600' },
  { name: 'Industry Engineer', role: 'Industrial Automation Specialist', skills: ['Siemens PLC', 'OPC-UA', 'ROS', 'UR Robots', 'SCADA'], icon: Factory, iconBg: 'bg-orange-500' },
  { name: 'Full Stack Dev', role: 'Web & App Developer', skills: ['React', 'Node.js', 'PostgreSQL', 'REST APIs', 'Azure'], icon: Monitor, iconBg: 'bg-emerald-600' },
]

export default function About() {
  return (
    <div className="min-h-screen pt-24 pb-32 px-4">
      <div className="max-w-5xl mx-auto">
        <AnimatedSection className="text-center mb-20">
          <span className="tag mb-4 inline-flex">About Us</span>
          <h1 className="section-heading mb-4">Engineers Who Actually Build Things</h1>
          <p className="section-sub mx-auto text-slate-500">
            We are hardware engineers, software developers, and automation specialists — united by one goal: making your technical challenges disappear.
          </p>
        </AnimatedSection>

        {/* Story */}
        <AnimatedSection>
          <GlassCard className="p-8 md:p-10 mb-12">
            <h2 className="text-2xl font-display font-semibold mb-4">Why we started this</h2>
            <div className="text-slate-600 leading-relaxed space-y-3">
              <p>We started as engineers who kept seeing the same problem: businesses had real technical needs but couldn't find one partner who could handle both the hardware and the software side of things.</p>
              <p>Big agencies were too slow and too expensive. Freelancers were scattered and unreliable. So we built the team we always wished existed — hardware engineers, RPA developers, industrial automation specialists, and software developers, all working together under one roof.</p>
              <p className="text-slate-900 font-medium">Every project we take on, we treat like it's our own business problem to solve.</p>
            </div>
          </GlassCard>
        </AnimatedSection>

        {/* Values */}
        <AnimatedSection className="mb-16">
          <h2 className="text-2xl font-display font-semibold mb-6">What we stand for</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {values.map((v, i) => (
              <AnimatedSection key={v.title} delay={i * 0.08}>
                <GlassCard className="p-5 flex gap-4">
                  <div className="w-10 h-10 rounded-xl bg-accent-cyan flex items-center justify-center shrink-0 shadow-sm">
                    <v.icon size={20} className="text-white" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-slate-900 mb-1">{v.title}</h3>
                    <p className="text-sm text-slate-500">{v.desc}</p>
                  </div>
                </GlassCard>
              </AnimatedSection>
            ))}
          </div>
        </AnimatedSection>

        {/* Team */}
        <AnimatedSection className="mb-16">
          <h2 className="text-2xl font-display font-semibold mb-6">The team</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {team.map((m, i) => (
              <AnimatedSection key={m.name} delay={i * 0.08}>
                <GlassCard className="p-6">
                  <div className="flex items-center gap-4 mb-4">
                    <div className={`w-12 h-12 rounded-xl ${m.iconBg} flex items-center justify-center text-white shadow-sm`}>
                      <m.icon size={22} />
                    </div>
                    <div>
                      <h3 className="font-semibold text-slate-900">{m.name}</h3>
                      <p className="text-xs text-slate-500">{m.role}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {m.skills.map((s) => (
                      <span key={s} className="px-2 py-0.5 rounded-full bg-slate-100 text-xs text-slate-500 border border-slate-200">{s}</span>
                    ))}
                  </div>
                </GlassCard>
              </AnimatedSection>
            ))}
          </div>
        </AnimatedSection>

        {/* CTA */}
        <AnimatedSection className="text-center">
          <GlassCard className="p-10">
            <h2 className="text-2xl font-display font-semibold mb-3">Want to work with us?</h2>
            <p className="text-slate-500 mb-6 text-sm">No pitch, no pressure — just a conversation about your project.</p>
            <Link to="/get-quote" className="btn-primary">Start a Conversation →</Link>
          </GlassCard>
        </AnimatedSection>
      </div>
    </div>
  )
}
