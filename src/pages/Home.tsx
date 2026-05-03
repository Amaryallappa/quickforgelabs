import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useScroll, useTransform, useMotionValue, useSpring, useMotionTemplate } from 'framer-motion'
import { ArrowRight, Cpu, Bot, Factory, Monitor, CheckCircle, ChevronRight, Timer, Wrench, Package, Globe } from 'lucide-react'
import AnimatedSection from '../components/ui/AnimatedSection'
import GlassCard from '../components/ui/GlassCard'
import { supabase } from '../lib/supabase'
import type { CaseStudy } from '../types'

const services = [
  {
    icon: Cpu,
    title: 'Hardware & Electronics',
    body: 'PCB design, 3D product modeling, simulation & prototyping',
    href: '/services/hardware',
    iconBg: 'bg-blue-600',
  },
  {
    icon: Bot,
    title: 'Software & Automation',
    body: 'Power Automate, Python bots, Excel automation, web scraping',
    href: '/services/software',
    iconBg: 'bg-violet-600',
  },
  {
    icon: Factory,
    title: 'Industry Integration',
    body: 'AMR/AGV setup, robot installation, SCADA & machine connectivity',
    href: '/services/industry',
    iconBg: 'bg-orange-500',
  },
  {
    icon: Monitor,
    title: 'Web & App Dev',
    body: 'Custom web apps, mobile apps, dashboards, and portals',
    href: '/services/webapps',
    iconBg: 'bg-emerald-600',
  },
]

const pains = [
  { icon: Timer, text: 'Your team wastes hours on repetitive data entry every week' },
  { icon: Wrench, text: "Your machines don't talk to each other — and no one knows how to fix that" },
  { icon: Package, text: 'You have a great product idea but no one to design the electronics' },
  { icon: Globe, text: "Your business has no digital presence and you're losing customers online" },
]

const initialStats = [
  { value: '50+', label: 'Projects Delivered' },
  { value: '30+', label: 'Happy Clients' },
  { value: '5', label: 'Industry Sectors' },
  { value: '100%', label: 'On-time Delivery' },
]

const stats_keys = ['projects_delivered', 'happy_clients', 'industry_sectors', 'ontime_delivery']
const stats_labels = ['Projects Delivered', 'Happy Clients', 'Industry Sectors', 'On-time Delivery']

const serviceTypeLabel: Record<string, string> = {
  hardware: 'Hardware',
  software: 'Automation',
  industry: 'Industry',
  webapps: 'Web & App',
}

function useCountUp(target: number, duration = 2000) {
  const [count, setCount] = useState(0)
  const ref = useRef(false)
  useEffect(() => {
    if (ref.current) return
    ref.current = true
    const steps = 50
    const increment = target / steps
    let current = 0
    const timer = setInterval(() => {
      current += increment
      if (current >= target) {
        setCount(target)
        clearInterval(timer)
      } else {
        setCount(Math.floor(current))
      }
    }, duration / steps)
    return () => clearInterval(timer)
  }, [target, duration])
  return count
}

export default function Home() {
  const [featuredStudies, setFeaturedStudies] = useState<CaseStudy[]>([])
  const [stats, setStats] = useState(initialStats)
  const heroRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    supabase.from('site_stats').select('*').limit(1).maybeSingle().then(({ data }) => {
      if (data) {
        setStats([
          { value: data.projects_delivered, label: 'Projects Delivered' },
          { value: data.happy_clients, label: 'Happy Clients' },
          { value: data.industry_sectors, label: 'Industry Sectors' },
          { value: data.ontime_delivery, label: 'On-time Delivery' },
        ])
      }
    })
  }, [])
  
  // Mouse tracking spotlight
  const mouseX = useMotionValue(window.innerWidth / 2)
  const mouseY = useMotionValue(window.innerHeight / 2)
  const smoothX = useSpring(mouseX, { stiffness: 50, damping: 20 })
  const smoothY = useSpring(mouseY, { stiffness: 50, damping: 20 })

  function handleMouseMove(e: React.MouseEvent) {
    if (!heroRef.current) return
    const { left, top } = heroRef.current.getBoundingClientRect()
    mouseX.set(e.clientX - left)
    mouseY.set(e.clientY - top)
  }

  const { scrollYProgress } = useScroll({ 
    target: heroRef,
    offset: ["start start", "end start"]
  })
  const heroY = useTransform(scrollYProgress, [0, 1], ['0%', '30%'])
  const heroOpacity = useTransform(scrollYProgress, [0, 0.8], [1, 0])

  useEffect(() => {
    supabase
      .from('case_studies')
      .select('*, images:case_study_images(image_url, display_order)')
      .order('created_at', { ascending: false })
      .limit(3)
      .then(({ data }) => data && setFeaturedStudies(data))
  }, [])

  return (
    <div className="overflow-hidden relative">
      <div className="absolute inset-0 bg-grid-pattern opacity-100 pointer-events-none z-0" />
      
      {/* Hero */}
      <section 
        ref={heroRef} 
        onMouseMove={handleMouseMove}
        className="relative min-h-screen flex items-center justify-center overflow-hidden"
      >
        {/* Dynamic Mouse Spotlight */}
        <motion.div
          className="pointer-events-none absolute inset-0 z-0 transition-opacity duration-300"
          style={{
            background: useMotionTemplate`radial-gradient(600px circle at ${smoothX}px ${smoothY}px, rgba(0, 200, 232, 0.08), transparent 80%)`,
          }}
        />

        {/* Mesh background */}
        <div className="absolute inset-0 bg-gradient-radial from-accent-cyan/5 via-transparent to-transparent pointer-events-none" />
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-accent-cyan/5 rounded-full blur-3xl animate-float pointer-events-none" />
        <div className="absolute bottom-1/4 right-1/4 w-64 h-64 bg-brand-charcoal/5 rounded-full blur-3xl animate-float [animation-delay:3s]" />

        <motion.div style={{ y: heroY, opacity: heroOpacity }} className="relative z-10 text-center max-w-5xl mx-auto px-4">
          <motion.h1
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.3 }}
            className="text-5xl md:text-7xl lg:text-8xl font-display font-bold leading-[1.08] mb-6 text-black flex flex-col items-center"
          >
            <span className="gradient-text">Build your dream</span>
            <img 
              src="/Ams Minar.png" 
              alt="Apnoke Sath" 
              className="h-[1.5em] md:h-[1.8em] lg:h-[2.2em] w-auto mt-8 object-contain"
            />
          </motion.h1>
        </motion.div>

        {/* Scroll indicator */}
        <motion.div
          animate={{ y: [0, 10, 0] }}
          transition={{ repeat: Infinity, duration: 2 }}
          className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 text-slate-400"
        >
          <span className="text-xs font-mono">scroll</span>
          <div className="w-px h-12 bg-gradient-to-b from-slate-400/40 to-transparent" />
        </motion.div>
      </section>

      {/* Pain Points */}
      <section className="py-24 px-4">
        <div className="max-w-6xl mx-auto">
          <AnimatedSection className="text-center mb-12">
            <h2 className="text-2xl md:text-3xl font-display font-semibold text-slate-700 mb-3">
              Sound familiar?
            </h2>
            <p className="text-slate-500">These are real problems we solve every week.</p>
          </AnimatedSection>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {pains.map((pain, i) => {
              const Icon = pain.icon
              return (
                <AnimatedSection key={i} delay={i * 0.08}>
                  <GlassCard className="p-6 h-full text-center">
                    <div className="w-12 h-12 rounded-2xl bg-accent-cyan/10 border border-accent-cyan/20 flex items-center justify-center mb-5 shadow-sm mx-auto">
                      <Icon size={22} className="text-accent-cyan" />
                    </div>
                    <p className="text-sm text-slate-600 leading-relaxed">{pain.text}</p>
                  </GlassCard>
                </AnimatedSection>
              )
            })}
          </div>
          <AnimatedSection className="text-center mt-8">
            <p className="text-slate-500 text-sm">
              We've solved all of these — and we can solve yours.{' '}
              <Link to="/get-quote" className="text-accent-cyan font-semibold hover:underline">
                Tell us your challenge →
              </Link>
            </p>
          </AnimatedSection>
        </div>
      </section>

      {/* Services */}
      <section className="py-24 px-4 bg-slate-50">
        <div className="max-w-6xl mx-auto">
          <AnimatedSection className="mb-14">
            <h2 className="section-heading mb-4">One team. Every engineering need.</h2>
            <p className="section-sub text-slate-500">
              We bridge hardware, software, and industrial automation under one roof.
            </p>
          </AnimatedSection>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {services.map((svc, i) => {
              const Icon = svc.icon
              return (
                <AnimatedSection key={svc.title} delay={i * 0.1}>
                  <Link to={svc.href}>
                    <GlassCard hover className="p-6 h-full group text-center">
                      <div className={`w-12 h-12 rounded-xl ${svc.iconBg} flex items-center justify-center mb-5 group-hover:scale-110 transition-transform shadow-md mx-auto`}>
                        <Icon size={22} className="text-white" />
                      </div>
                      <h3 className="font-display font-semibold text-slate-900 mb-2 group-hover:text-accent-cyan transition-colors">
                        {svc.title}
                      </h3>
                      <p className="text-sm text-slate-500 leading-relaxed mb-4">{svc.body}</p>
                      <span className="text-xs text-accent-blue flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity justify-center">
                        Explore <ChevronRight size={12} />
                      </span>
                    </GlassCard>
                  </Link>
                </AnimatedSection>
              )
            })}
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="py-20 px-4">
        <div className="max-w-4xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {stats.map((s, i) => (
              <AnimatedSection key={s.label} delay={i * 0.1} className="text-center">
                <div className="text-4xl md:text-5xl font-display font-bold text-accent-cyan mb-2">
                  {s.value}
                </div>
                <div className="text-sm text-slate-500">{s.label}</div>
              </AnimatedSection>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Case Studies */}
      <section className="py-24 px-4 bg-slate-50">
        <div className="max-w-6xl mx-auto">
          <AnimatedSection className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 mb-12">
            <div>
              <h2 className="section-heading mb-3">Real problems. Real solutions.</h2>
              <p className="text-slate-500">A few highlights from our recent work.</p>
            </div>
            <Link to="/portfolio" className="btn-ghost text-sm px-5 py-2.5 shrink-0">
              View All →
            </Link>
          </AnimatedSection>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {featuredStudies.length > 0
              ? featuredStudies.map((cs, i) => (
                  <AnimatedSection key={cs.id} delay={i * 0.1}>
                    <Link to={`/portfolio#${cs.id}`}>
                      <GlassCard hover className="p-6 h-full group">
                        {cs.images && cs.images.length > 0 && (
                          <div className="aspect-video rounded-xl overflow-hidden mb-5 bg-bg-primary">
                            <img
                              src={cs.images[0].image_url}
                              alt={cs.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                            />
                          </div>
                        )}
                        <span className="tag mb-3 inline-flex">
                          {serviceTypeLabel[cs.service_type]}
                        </span>
                        <h3 className="font-display font-semibold text-slate-900 mb-2 group-hover:text-accent-cyan transition-colors line-clamp-2">
                          {cs.title}
                        </h3>
                        {cs.result_stat && (
                          <p className="text-sm font-semibold text-accent-cyan mt-3">
                            {cs.result_stat}
                          </p>
                        )}
                      </GlassCard>
                    </Link>
                  </AnimatedSection>
                ))
              : Array.from({ length: 3 }).map((_, i) => (
                  <AnimatedSection key={i} delay={i * 0.1}>
                    <GlassCard className="p-6 h-full">
                      <div className="aspect-video rounded-xl bg-slate-100 mb-5 animate-pulse" />
                      <div className="h-4 bg-slate-100 rounded mb-3 w-20 animate-pulse" />
                      <div className="h-5 bg-slate-100 rounded mb-2 animate-pulse" />
                      <div className="h-5 bg-slate-100 rounded w-3/4 animate-pulse" />
                    </GlassCard>
                  </AnimatedSection>
                ))}
          </div>
        </div>
      </section>

      {/* Process Teaser */}
      <section className="py-24 px-4">
        <div className="max-w-5xl mx-auto text-center">
          <AnimatedSection>
            <h2 className="section-heading mb-4">Simple process. Zero hassle.</h2>
            <p className="section-sub mx-auto text-slate-500 mb-12">
              From your first message to final delivery — we keep it clear, fast, and stress-free.
            </p>
          </AnimatedSection>
          <div className="flex flex-col md:flex-row items-center justify-center gap-4 md:gap-0">
            {['Tell us your problem', 'We scope & quote', 'You approve', 'We build', 'Delivered + supported'].map(
              (step, i) => (
                <AnimatedSection key={step} delay={i * 0.1} className="flex items-center gap-3 md:gap-4">
                  <div className="flex flex-col items-center gap-2">
                    <div className="w-10 h-10 rounded-full bg-accent-cyan/10 border border-accent-cyan/20 flex items-center justify-center text-sm font-bold text-accent-cyan">
                      {i + 1}
                    </div>
                    <span className="text-xs text-slate-500 text-center max-w-[80px]">{step}</span>
                  </div>
                  {i < 4 && (
                    <div className="hidden md:block w-12 h-px bg-gradient-to-r from-accent-cyan/30 to-accent-cyan/5 mb-5" />
                  )}
                </AnimatedSection>
              )
            )}
          </div>
          <AnimatedSection className="mt-10">
            <Link to="/how-it-works" className="btn-ghost text-sm">
              See Full Process →
            </Link>
          </AnimatedSection>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-32 px-4">
        <AnimatedSection>
          <div className="max-w-4xl mx-auto relative">
            <div className="glass-card p-12 text-center relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-radial from-accent-cyan/5 via-transparent to-transparent pointer-events-none" />
              <div className="relative z-10">
                <h2 className="section-heading mb-4">Ready to stop doing it the hard way?</h2>
                <p className="text-slate-500 mb-8 max-w-xl mx-auto">
                  Whether it's a PCB, a bot, or a full automation pipeline — we'll build it right.
                </p>
                <Link to="/get-quote" className="btn-primary text-base px-10 py-4">
                  Get Your Free Quote — Takes 2 minutes <ArrowRight size={18} />
                </Link>
              </div>
            </div>
          </div>
        </AnimatedSection>
      </section>
    </div>
  )
}
