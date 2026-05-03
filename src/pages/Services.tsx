import { Link } from 'react-router-dom'
import { Cpu, Bot, Factory, Monitor, ChevronRight } from 'lucide-react'
import AnimatedSection from '../components/ui/AnimatedSection'
import GlassCard from '../components/ui/GlassCard'

const services = [
  {
    icon: Cpu, title: 'Hardware & Electronics', href: '/services/hardware',
    for: ['I have a product idea that needs electronics', 'I need a PCB designed, fabricated, and assembled', 'I want a 3D model or prototype of my product'],
    items: ['PCB schematic design & layout', 'PCB fabrication & assembly', '3D product design', 'Simulation & stress testing', 'Embedded firmware'],
    iconBg: 'bg-blue-600',
  },
  {
    icon: Bot, title: 'Software & Automation', href: '/services/software',
    for: ['My team spends hours doing the same thing in Excel', 'I want to automate workflow without 5 developers', 'I need data scraped or systems talking to each other'],
    items: ['Power Automate / Power Apps / Power BI', 'Python & AHK automation', 'Selenium web automation', 'Web scraping & data extraction', 'Excel VBA / macro automation', 'Software integration'],
    iconBg: 'bg-violet-600',
  },
  {
    icon: Factory, title: 'Industry Integration', href: '/services/industry',
    for: ['My factory machines are not connected', 'I want to install an AMR or robot', 'I need real-time monitoring of my production line'],
    items: ['AMR / AGV installation', 'Robot arm integration', 'PLC & SCADA integration', 'Machine-to-machine connectivity', 'Vision inspection systems', 'OEE dashboards'],
    iconBg: 'bg-orange-500',
  },
  {
    icon: Monitor, title: 'Web & App Development', href: '/services/webapps',
    for: ['I need a professional website or web app', 'I want a client portal or booking system', 'I need an internal tool for my team'],
    items: ['Business websites', 'Custom web applications', 'Mobile apps (Android / iOS)', 'Admin dashboards', 'API integrations'],
    iconBg: 'bg-emerald-600',
  },
]

export default function Services() {
  return (
    <div className="min-h-screen pt-24 pb-32 px-4">
      <div className="max-w-6xl mx-auto">
        <AnimatedSection className="text-center mb-20">
          <span className="tag mb-4 inline-flex">Services</span>
          <h1 className="section-heading mb-4">Everything Your Business Needs</h1>
          <p className="section-sub mx-auto text-slate-500">
            We are not a typical agency. We are engineers, developers, and automation specialists working as your dedicated technical team.
          </p>
        </AnimatedSection>

        <AnimatedSection className="text-center mb-12">
          <h2 className="text-xl font-display font-semibold text-slate-700 mb-2">Which challenge fits yours?</h2>
          <p className="text-sm text-slate-500">Click on a service that matches your situation.</p>
        </AnimatedSection>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {services.map((svc, i) => {
            const Icon = svc.icon
            return (
              <AnimatedSection key={svc.title} delay={i * 0.1}>
                <Link to={svc.href} className="block group">
                  <GlassCard hover className="p-7 h-full">
                    <div className={`w-14 h-14 rounded-2xl ${svc.iconBg} flex items-center justify-center mb-5 shadow-md group-hover:scale-110 transition-transform duration-200`}>
                      <Icon size={26} className="text-white" />
                    </div>
                    <h3 className="text-xl font-display font-semibold text-slate-900 mb-4 group-hover:text-accent-cyan transition-colors">
                      {svc.title}
                    </h3>

                    <div className="mb-4">
                      <p className="text-xs text-slate-400 uppercase tracking-wider mb-2">For clients who say...</p>
                      <ul className="space-y-1.5">
                        {svc.for.map((f) => (
                          <li key={f} className="text-sm text-slate-500 flex items-start gap-2">
                            <span className="text-accent-cyan mt-0.5">›</span> {f}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <p className="text-xs text-slate-400 uppercase tracking-wider mb-2">What we do</p>
                      <div className="flex flex-wrap gap-1.5">
                        {svc.items.map((item) => (
                          <span key={item} className="px-2 py-0.5 rounded-full bg-slate-100 text-xs text-slate-500 border border-slate-200">
                            {item}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 text-accent-cyan text-sm mt-5 opacity-0 group-hover:opacity-100 transition-opacity">
                      Explore Service <ChevronRight size={14} />
                    </div>
                  </GlassCard>
                </Link>
              </AnimatedSection>
            )
          })}
        </div>

        <AnimatedSection className="text-center mt-16">
          <p className="text-slate-500 mb-4 text-sm">Not sure which service you need?</p>
          <Link to="/get-quote" className="btn-primary">
            Tell us your challenge — we'll figure it out →
          </Link>
        </AnimatedSection>
      </div>
    </div>
  )
}
