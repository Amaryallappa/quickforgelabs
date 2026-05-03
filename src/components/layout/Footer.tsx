import { Link } from 'react-router-dom'
import { Mail, Phone, Linkedin, Github, Youtube, ArrowRight } from 'lucide-react'

const services = [
  { label: 'Hardware & Electronics', href: '/services/hardware' },
  { label: 'Software & Automation', href: '/services/software' },
  { label: 'Industry Integration', href: '/services/industry' },
  { label: 'Web & App Development', href: '/services/webapps' },
]

const company = [
  { label: 'About Us', href: '/about' },
  { label: 'Portfolio', href: '/portfolio' },
  { label: 'How It Works', href: '/how-it-works' },
  { label: 'Community', href: '/community' },
  { label: 'FAQ', href: '/faq' },
  { label: 'Contact', href: '/contact' },
]

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-slate-50 mt-32">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12">
          {/* Brand */}
          <div className="lg:col-span-1 space-y-4">
            <div className="flex items-center gap-3">
              <img src="/quickforgelabs2.png" alt="QuickForgeLabs" className="h-10 w-auto" />
              <span className="font-display font-bold text-slate-900">
                QuickForge<span className="text-accent-cyan">Labs</span>
              </span>
            </div>
            <p className="text-sm text-slate-500 leading-relaxed">
              We Build. We Automate. You Grow.
              <br />
              From PCB to Python — one team for all your engineering challenges.
            </p>
            <div className="flex items-center gap-3">
              <a
                href="mailto:quickforgelabs@gmail.com"
                className="p-2 rounded-lg border border-slate-200 text-slate-400 hover:text-accent-cyan hover:border-accent-cyan/30 transition-colors"
              >
                <Mail size={16} />
              </a>
              <a
                href="tel:+919481658414"
                className="p-2 rounded-lg border border-slate-200 text-slate-400 hover:text-accent-cyan hover:border-accent-cyan/30 transition-colors"
              >
                <Phone size={16} />
              </a>
              <a
                href="https://www.linkedin.com/in/quick-forge-labs"
                target="_blank"
                rel="noreferrer"
                className="p-2 rounded-lg border border-slate-200 text-slate-400 hover:text-accent-cyan hover:border-accent-cyan/30 transition-colors"
              >
                <Linkedin size={16} />
              </a>
              <a
                href="https://www.youtube.com/@Quickforgelabs"
                target="_blank"
                rel="noreferrer"
                className="p-2 rounded-lg border border-slate-200 text-slate-400 hover:text-accent-cyan hover:border-accent-cyan/30 transition-colors"
              >
                <Youtube size={16} />
              </a>
              <a
                href="https://github.com/quickforgelabs"
                target="_blank"
                rel="noreferrer"
                className="p-2 rounded-lg border border-slate-200 text-slate-400 hover:text-accent-cyan hover:border-accent-cyan/30 transition-colors"
              >
                <Github size={16} />
              </a>
            </div>
          </div>

          {/* Services */}
          <div className="space-y-4">
            <h4 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">Services</h4>
            <ul className="space-y-2.5">
              {services.map((s) => (
                <li key={s.href}>
                  <Link
                    to={s.href}
                    className="text-sm text-slate-500 hover:text-accent-cyan transition-colors flex items-center gap-1 group"
                  >
                    <ArrowRight size={12} className="opacity-0 group-hover:opacity-100 -ml-3 group-hover:ml-0 transition-all" />
                    {s.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Company */}
          <div className="space-y-4">
            <h4 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">Company</h4>
            <ul className="space-y-2.5">
              {company.map((c) => (
                <li key={c.href}>
                  <Link
                    to={c.href}
                    className="text-sm text-slate-500 hover:text-accent-cyan transition-colors flex items-center gap-1 group"
                  >
                    <ArrowRight size={12} className="opacity-0 group-hover:opacity-100 -ml-3 group-hover:ml-0 transition-all" />
                    {c.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* CTA */}
          <div className="space-y-4">
            <h4 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">Start a Project</h4>
            <p className="text-sm text-slate-500 leading-relaxed">
              Ready to solve your engineering challenge? Get a free quote in 2 minutes.
            </p>
            <Link to="/get-quote" className="btn-primary text-sm px-5 py-2.5 inline-flex">
              Get Free Quote →
            </Link>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-white/[0.05] flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-slate-400">
            © {new Date().getFullYear()} QuickForgeLabs. All rights reserved.
          </p>
          <div className="flex items-center gap-6">
            <Link to="/faq" className="text-xs text-slate-400 hover:text-slate-700 transition-colors">
              FAQ
            </Link>
            <Link to="/contact" className="text-xs text-slate-400 hover:text-slate-700 transition-colors">
              Privacy
            </Link>
            <Link to="/admin" className="text-xs text-slate-400 hover:text-slate-700 transition-colors">
              Admin
            </Link>
          </div>
        </div>
      </div>
    </footer>
  )
}
