import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronDown } from 'lucide-react'
import { Link } from 'react-router-dom'
import AnimatedSection from '../components/ui/AnimatedSection'
import GlassCard from '../components/ui/GlassCard'

const faqData = [
  {
    category: 'Getting Started',
    items: [
      { q: 'How do I know if you can handle my project?', a: "Submit a quick quote request or message us — we'll tell you honestly within 24 hours if it's in our wheelhouse. We won't take a project we can't deliver on." },
      { q: "Do I need to know exactly what I want before reaching out?", a: "Not at all. Many clients come to us with a problem, not a solution. Figuring out the right technical approach is part of what we do." },
      { q: 'How quickly can I get a quote?', a: "For most projects, we provide a detailed quote within 24–48 hours. Complex projects may need a discovery call first." },
      { q: 'Is the initial quote really free?', a: "Yes, always. We'll scope and price your project at no cost. You only pay when you decide to proceed." },
    ],
  },
  {
    category: 'Pricing & Payment',
    items: [
      { q: 'Do you charge by the hour or by project?', a: "Always by project — never hourly. You know the total cost before work begins. No moving goalposts." },
      { q: 'What are your payment terms?', a: "Typically 30% to start, 30% at a mid-project milestone, and 40% on delivery and acceptance. Smaller projects (under ₹15,000) are 50/50." },
      { q: 'What happens if the scope changes mid-project?', a: "We handle this with a simple change request process. New work is quoted separately and you approve before we proceed. No hidden additions." },
    ],
  },
  {
    category: 'Process & Communication',
    items: [
      { q: 'Who will I be talking to during my project?', a: "You communicate directly with the engineer working on your project — not an account manager. Direct access, always." },
      { q: 'How often will I get project updates?', a: "Weekly updates minimum. For fast-turnaround work (under 2 weeks), we update every 2–3 days." },
      { q: 'Can I give feedback during the project, not just at the end?', a: "Yes — by design. We build in review checkpoints at each milestone so you can course-correct before we proceed, not after." },
    ],
  },
  {
    category: 'Ownership & IP',
    items: [
      { q: 'Do I own the work after delivery?', a: "100% yes. All source code, design files, documentation, and assets are transferred to you on final delivery. We retain no rights." },
      { q: "Will you use my project in your portfolio?", a: "Only with your explicit permission. We'll ask before showcasing any client work." },
      { q: "Is there any ongoing licensing fee?", a: "No — only if your project uses third-party licensed software, which we'll flag upfront. Our own work has zero ongoing licensing fees." },
    ],
  },
  {
    category: 'Hardware-Specific',
    items: [
      { q: "Do I need to source components or do you handle that?", a: "We handle component selection and provide the BOM. We can also coordinate procurement and assembly, or hand you the files." },
      { q: "Can you take over a hardware project someone else started?", a: "Yes. We regularly do design reviews and take over incomplete projects. We'll audit honestly before quoting." },
    ],
  },
  {
    category: 'Automation-Specific',
    items: [
      { q: "Will I be able to modify the automation myself after delivery?", a: "Yes — we document everything and can build in admin interfaces so you can update rules and schedules without touching code." },
      { q: "What if the website I need scraped changes its layout?", a: "Scrapers can break when a site redesigns. We include a 30-day fix window, and offer a low-cost maintenance plan after that." },
    ],
  },
  {
    category: 'Industry Integration',
    items: [
      { q: "We have very old machines â€” can you still connect them?", a: "Usually yes. If a machine has any communication port (RS232, 4-20mA, digital I/O, OPC), we can work with it. Confirmed during site assessment." },
      { q: "Do you come on-site or work remotely?", a: "Machine integration always requires on-site work. PCB design, software, and most web work is fully remote." },
      { q: "What happens if the integration breaks after you leave?", a: "All integration projects include a 60-day support window. Extended AMC contracts are also available." },
    ],
  },
]

function FAQItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="border-b border-slate-100 last:border-0">
      <button
        onClick={() => setOpen(!open)}
        className="w-full text-left py-4 flex items-start justify-between gap-4 group"
      >
        <span className="text-sm font-medium text-slate-700 group-hover:text-slate-900 transition-colors leading-relaxed">
          {q}
        </span>
        <motion.div animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.2 }} className="shrink-0 mt-0.5">
          <ChevronDown size={16} className="text-slate-400" />
        </motion.div>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            <p className="text-sm text-slate-500 leading-relaxed pb-4">{a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default function FAQ() {
  return (
    <div className="min-h-screen pt-24 pb-32 px-4">
      <div className="max-w-3xl mx-auto">
        <AnimatedSection className="text-center mb-16">
          <span className="tag mb-4 inline-flex">FAQ</span>
          <h1 className="section-heading mb-4">Questions? We've Got Answers.</h1>
          <p className="section-sub mx-auto text-slate-500">
            Everything you need to know before starting a project with us.
          </p>
        </AnimatedSection>

        <div className="space-y-6">
          {faqData.map((cat, i) => (
            <AnimatedSection key={cat.category} delay={i * 0.05}>
              <GlassCard className="p-6">
                <h2 className="text-sm font-semibold text-accent-cyan uppercase tracking-wider mb-2">{cat.category}</h2>
                <div>
                  {cat.items.map((item) => (
                    <FAQItem key={item.q} q={item.q} a={item.a} />
                  ))}
                </div>
              </GlassCard>
            </AnimatedSection>
          ))}
        </div>

        <AnimatedSection className="text-center mt-16">
          <p className="text-slate-500 mb-4">Didn't find your answer?</p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link to="/contact" className="btn-ghost">Send Us a Message →</Link>
            <Link to="/get-quote" className="btn-primary">Get a Free Quote →</Link>
          </div>
        </AnimatedSection>
      </div>
    </div>
  )
}
