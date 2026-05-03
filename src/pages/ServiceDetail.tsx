import { Link, useParams } from 'react-router-dom'
import { CheckCircle, Cpu, Bot, Factory, Monitor, LucideIcon } from 'lucide-react'
import AnimatedSection from '../components/ui/AnimatedSection'
import GlassCard from '../components/ui/GlassCard'

const serviceData: Record<string, {
  icon: LucideIcon; iconBg: string; title: string; tagline: string; sub: string
  sections: { title: string; items: string[] }[]
  process: string[]
  faq: { q: string; a: string }[]
}> = {
  hardware: {
    icon: Cpu, iconBg: 'bg-blue-600', title: 'Hardware & Electronics',
    tagline: 'From Idea to Circuit Board to Finished Product',
    sub: 'We handle the full hardware journey — design, simulation, fabrication, and assembly. You get a market-ready product, not just a design file.',
    sections: [
      { title: 'PCB Design & Layout', items: ['Schematic design', 'Multi-layer PCB layout', 'Component selection & BOM', 'DRC verified files', 'Gerber + drill files for fab'] },
      { title: 'PCB Fabrication & Assembly', items: ['Fab house selection & quoting', 'Prototype runs (5–10 pcs)', 'SMT / through-hole assembly', 'Quality check before delivery'] },
      { title: '3D Product Design', items: ['3D CAD models (STEP, STL, IGES)', 'Exploded views & assembly drawings', 'Print-ready STL for 3D printing', 'Tolerance-fit designs for injection molding'] },
      { title: 'Simulation & Testing', items: ['Thermal simulation', 'Stress & strain FEA analysis', 'Electrical signal integrity', 'Motion simulation for assemblies'] },
      { title: 'Embedded Firmware', items: ['Arduino, STM32, ESP32, PIC programming', 'Sensor interfacing (I2C, SPI, UART, CAN)', 'Bootloader & OTA update support'] },
    ],
    process: ['Requirements call', 'Block diagram & architecture proposal', 'Schematic design (client review)', 'PCB layout (client review)', 'Simulation & DRC verification', 'Gerber files + fab coordination', 'Assembled prototype delivered'],
    faq: [
      { q: "Do I need to know electronics to work with you?", a: "Not at all. You describe what you need the product to do, and we handle the rest." },
      { q: "Can you work from a partial schematic?", a: "Yes. We regularly take over incomplete designs and finish them." },
      { q: "How long does PCB design take?", a: "Simple boards: 3–5 days. Complex multi-layer: 1–3 weeks." },
    ],
  },
  software: {
    icon: Bot, iconBg: 'bg-violet-600', title: 'Software & Automation',
    tagline: 'Stop Doing It Manually. Start Doing It Automatically.',
    sub: 'We build software robots, automation flows, and smart integrations that do the repetitive work — so your team can focus on what actually matters.',
    sections: [
      { title: 'Microsoft Power Platform', items: ['Power Automate flows & approvals', 'Power Apps — custom internal tools', 'Power BI dashboards & scheduled reports', 'SharePoint, Teams, Outlook integrations'] },
      { title: 'Python Automation', items: ['File processing (PDF, Excel, CSV)', 'Email automation', 'Scheduled task scripts', 'API integrations between systems', 'Custom desktop automation tools'] },
      { title: 'Selenium / Web Automation', items: ['Browser-based form filling & data entry', 'Login + session-based workflows', 'Multi-step web automation', 'Screenshot & reporting automation'] },
      { title: 'Web Scraping & Data Extraction', items: ['Single-page and paginated scraping', 'JS-heavy site scraping', 'Structured output (Excel, CSV, JSON, DB)', 'Scheduled scrapers with email delivery'] },
      { title: 'Excel Automation & VBA', items: ['Excel macros and VBA scripts', 'One-click report generation', 'Dynamic dashboards with live data', 'Form-to-report automation'] },
      { title: 'AHK & Software Integration', items: ['Windows keyboard/mouse automation', 'CRM + ERP sync', 'Webhook-based real-time data sync', 'API bridging between incompatible systems'] },
    ],
    process: ['Process discovery & mapping', 'Automation feasibility + ROI estimate', 'Build (dev + test)', 'UAT — you test in your environment', 'Go-live + documentation', '30-day support window'],
    faq: [
      { q: "Will I be able to modify the automation myself?", a: "Yes — we document everything and can build admin interfaces for no-code updates." },
      { q: "What if the website I'm scraping changes?", a: "Scrapers can break on site redesigns. We include a 30-day fix window, plus ongoing maintenance plans." },
      { q: "Does the automation run on my computer or a server?", a: "Depends on the project. Desktop automations run on your machine. Cloud flows run independently 24/7." },
    ],
  },
  industry: {
    icon: Factory, iconBg: 'bg-orange-500', title: 'Industry Machine Integration',
    tagline: 'Your Factory Is Running. Now Make It Smart.',
    sub: 'We connect your machines, install intelligent robots, and build dashboards that give you real-time visibility over your entire production floor.',
    sections: [
      { title: 'AMR / AGV Installation', items: ['Site survey & path planning', 'AMR/AGV selection advisory', 'Physical installation & commissioning', 'WMS/ERP integration', 'Fleet management setup', 'Operator training'] },
      { title: 'Industrial Robot Integration', items: ['Robot arm installation', 'End-of-arm tooling setup', 'PLC communication', 'Safety fence / light curtain integration', 'Production cycle optimization'] },
      { title: 'PLC & SCADA Integration', items: ['PLC programming (Siemens, Allen-Bradley, Mitsubishi)', 'SCADA setup & configuration', 'HMI design & development', 'Historical data logging', 'Remote monitoring'] },
      { title: 'M2M Connectivity', items: ['OPC-UA / Modbus / MQTT setup', 'Cross-vendor machine networking', 'Data aggregation to central system', 'Edge computing for real-time processing'] },
      { title: 'Vision & Inspection Systems', items: ['Camera selection & mounting', 'Defect detection (OpenCV, Cognex, Keyence)', 'Rejection system integration', 'Defect logging with image + timestamp'] },
      { title: 'Production Monitoring Dashboards', items: ['Real-time OEE monitoring', 'Live machine status', 'Shift-wise production reports', 'Predictive maintenance alerts', 'Mobile-accessible dashboards'] },
    ],
    process: ['Site visit / virtual walkthrough', 'Current state assessment', 'Integration architecture proposal', 'Client approval + phased plan', 'Hardware setup & software config', 'Testing & commissioning', 'Operator training', 'Go-live + 60-day support'],
    faq: [
      { q: "We have very old machines — can you still integrate them?", a: "Usually yes. If a machine has RS232, 4-20mA, digital I/O, or OPC, we can connect it." },
      { q: "Do we need to stop production for installation?", a: "We plan installation during scheduled downtime or off-shifts to minimize disruption." },
      { q: "What if something breaks after the project ends?", a: "All projects include a 60-day support window. Extended AMC contracts available." },
    ],
  },
  webapps: {
    icon: Monitor, iconBg: 'bg-emerald-600', title: 'Web & App Development',
    tagline: 'Your Business Deserves a Digital Presence That Actually Works',
    sub: 'We build fast, professional web apps and mobile apps — designed to attract clients, serve your team, and scale with your growth.',
    sections: [
      { title: 'Business Websites', items: ['Responsive design (mobile + desktop)', 'Contact forms & lead capture', 'SEO-ready structure', 'Analytics integration', 'CMS for self-editing'] },
      { title: 'Custom Web Applications', items: ['Client portals', 'Booking/scheduling systems', 'Inventory management', 'Custom CRM / ERP front-ends', 'Real-time dashboards'] },
      { title: 'Internal Tools', items: ['Employee attendance & leave systems', 'Task & project tracking tools', 'Internal request management', 'Reporting & analytics dashboards'] },
      { title: 'Mobile Apps', items: ['Cross-platform (Android & iOS)', 'Field service apps', 'Customer-facing apps', 'Mobile versions of web tools'] },
      { title: 'API Integration', items: ['Payment gateways (Razorpay, Stripe)', 'WhatsApp Business API', 'Email marketing sync', 'ERP/CRM data feeds'] },
    ],
    process: ['Requirement discussion & wireframe', 'UI/UX design mockups (Figma)', 'Development (2-week sprints with demos)', 'Testing (functional + device)', 'Deployment & go-live', 'Handover + 30-day support'],
    faq: [
      { q: "What tech stack do you use?", a: "React / Next.js frontend, Node.js / Python / .NET backend, PostgreSQL / MySQL / MongoDB databases. Hosted on AWS, Azure, or Vercel." },
      { q: "Can I update the website content myself?", a: "Yes — we integrate a CMS so you can edit text and images without touching code." },
      { q: "Do you provide ongoing maintenance?", a: "Yes — monthly maintenance plans are available for updates, security patches, and feature additions." },
    ],
  },
}

export default function ServiceDetail() {
  const { slug } = useParams<{ slug: string }>()
  const data = serviceData[slug || '']

  if (!data) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <p className="text-slate-500 mb-4">Service not found.</p>
        <Link to="/services" className="btn-primary">Back to Services</Link>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen pt-24 pb-32 px-4">
      <div className="max-w-4xl mx-auto">
        {/* Hero */}
        <AnimatedSection className="mb-16">
          <Link to="/services" className="text-sm text-slate-400 hover:text-accent-cyan transition-colors mb-6 inline-block">
            ← All Services
          </Link>
          <div className={`w-16 h-16 rounded-2xl ${data.iconBg} flex items-center justify-center mb-6 shadow-md`}>
            <data.icon size={32} strokeWidth={1.5} className="text-white" />
          </div>
          <h1 className="section-heading mb-4">{data.tagline}</h1>
          <p className="section-sub text-slate-500 mb-6">{data.sub}</p>
          <Link to={`/get-quote?service=${slug}`} className="btn-primary">
            Get a Quote for This Service →
          </Link>
        </AnimatedSection>

        {/* Service Sections */}
        <div className="space-y-5 mb-16">
          {data.sections.map((section, i) => (
            <AnimatedSection key={section.title} delay={i * 0.07}>
              <GlassCard className="p-6">
                <h3 className="font-display font-semibold text-slate-900 mb-4">{section.title}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {section.items.map((item) => (
                    <div key={item} className="flex items-center gap-2 text-sm text-slate-600">
                      <CheckCircle size={13} className="text-accent-cyan shrink-0" />
                      {item}
                    </div>
                  ))}
                </div>
              </GlassCard>
            </AnimatedSection>
          ))}
        </div>

        {/* Process */}
        <AnimatedSection className="mb-16">
          <h2 className="text-2xl font-display font-semibold mb-6">Our Process</h2>
          <GlassCard className="p-6">
            <div className="space-y-3">
              {data.process.map((step, i) => (
                <div key={step} className="flex items-center gap-4">
                  <div className="w-7 h-7 rounded-full bg-slate-800 flex items-center justify-center text-xs font-bold text-white shrink-0 shadow-sm">
                    {i + 1}
                  </div>
                  <span className="text-sm text-slate-600">{step}</span>
                  {i < data.process.length - 1 && (
                    <div className="hidden" />
                  )}
                </div>
              ))}
            </div>
          </GlassCard>
        </AnimatedSection>

        {/* FAQ */}
        <AnimatedSection className="mb-16">
          <h2 className="text-2xl font-display font-semibold mb-6">Common Questions</h2>
          <div className="space-y-4">
            {data.faq.map((item, i) => (
              <GlassCard key={i} className="p-5">
                <h4 className="font-medium text-slate-900 mb-2 text-sm">{item.q}</h4>
                <p className="text-sm text-slate-500">{item.a}</p>
              </GlassCard>
            ))}
          </div>
        </AnimatedSection>

        {/* CTA */}
        <AnimatedSection className="text-center">
          <GlassCard className="p-8">
            <h3 className="text-xl font-display font-semibold text-slate-900 mb-3">Ready to start?</h3>
            <p className="text-slate-500 text-sm mb-5">Get a free quote. We'll scope your project within 48 hours.</p>
            <Link to={`/get-quote?service=${slug}`} className="btn-primary">
              Get a Free Quote →
            </Link>
          </GlassCard>
        </AnimatedSection>
      </div>
    </div>
  )
}
