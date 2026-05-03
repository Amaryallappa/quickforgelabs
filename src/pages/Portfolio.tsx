import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ExternalLink, X, ChevronLeft, ChevronRight } from 'lucide-react'
import AnimatedSection from '../components/ui/AnimatedSection'
import GlassCard from '../components/ui/GlassCard'
import { supabase } from '../lib/supabase'
import type { CaseStudy } from '../types'
import { Link } from 'react-router-dom'

const filters = [
  { label: 'All', value: 'all' },
  { label: 'Hardware', value: 'hardware' },
  { label: 'Software & RPA', value: 'software' },
  { label: 'Industry', value: 'industry' },
  { label: 'Web & App', value: 'webapps' },
]

const serviceColor: Record<string, string> = {
  hardware: 'from-blue-500/20 to-cyan-500/20',
  software: 'from-purple-500/20 to-blue-500/20',
  industry: 'from-orange-500/20 to-amber-500/20',
  webapps: 'from-green-500/20 to-teal-500/20',
}

export default function Portfolio() {
  const [studies, setStudies] = useState<CaseStudy[]>([])
  const [filter, setFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<CaseStudy | null>(null)
  const [imgIndex, setImgIndex] = useState(0)

  useEffect(() => {
    supabase
      .from('case_studies')
      .select('*, images:case_study_images(id, image_url, display_order)')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data) setStudies(data)
        setLoading(false)
      })
  }, [])

  const filtered = filter === 'all' ? studies : studies.filter((s) => s.service_type === filter)

  function openStudy(cs: CaseStudy) {
    setSelected(cs)
    setImgIndex(0)
    document.body.style.overflow = 'hidden'
  }

  function closeStudy() {
    setSelected(null)
    document.body.style.overflow = ''
  }

  return (
    <div className="min-h-screen pt-24 pb-32 px-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <AnimatedSection className="mb-16">
          <div className="text-center">
            <span className="tag mb-4 inline-flex">Our Work</span>
            <h1 className="section-heading mb-4">Real Projects. Real Results.</h1>
            <p className="section-sub mx-auto text-slate-500">
              Every project solved a real business problem. Browse by category below.
            </p>
          </div>
        </AnimatedSection>

        {/* Filter */}
        <AnimatedSection className="flex flex-wrap items-center justify-center gap-2 mb-12">
          {filters.map((f) => (
            <motion.button
              key={f.value}
              onClick={() => setFilter(f.value)}
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-all duration-200
                ${filter === f.value
                  ? 'bg-slate-800 text-white shadow-lg'
                  : 'border border-slate-200 text-slate-500 hover:border-accent-cyan/30 hover:text-slate-900'}`}
            >
              {f.label}
            </motion.button>
          ))}
        </AnimatedSection>

        {/* Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <GlassCard key={i} className="p-6">
                <div className="aspect-video rounded-xl bg-slate-100 mb-5 animate-pulse" />
                <div className="h-4 bg-slate-100 rounded mb-3 w-20 animate-pulse" />
                <div className="h-5 bg-slate-100 rounded mb-2 animate-pulse" />
                <div className="h-4 bg-slate-100 rounded w-3/4 animate-pulse" />
              </GlassCard>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-white/50 text-lg mb-4">No projects in this category yet.</p>
            <p className="text-white/50 text-sm">Check back soon â€” we're always adding new work.</p>
          </div>
        ) : (
          <motion.div layout className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            <AnimatePresence mode="popLayout">
              {filtered.map((cs, i) => (
                <motion.div
                  key={cs.id}
                  layout
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.3, delay: i * 0.05 }}
                >
                  <GlassCard hover onClick={() => openStudy(cs)} className="p-6 h-full group cursor-pointer">
                    {cs.images && cs.images.length > 0 ? (
                      <div className="aspect-video rounded-xl overflow-hidden mb-5 bg-slate-100">
                        <img
                          src={cs.images.sort((a, b) => a.display_order - b.display_order)[0].image_url}
                          alt={cs.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      </div>
                    ) : (
                      <div className={`aspect-video rounded-xl mb-5 bg-gradient-to-br ${serviceColor[cs.service_type]} flex items-center justify-center`}>
                        <span className="text-4xl opacity-40">
                          {cs.service_type === 'hardware' ? '🔌' : cs.service_type === 'software' ? '🤖' : cs.service_type === 'industry' ? '🏭' : '💻'}
                        </span>
                      </div>
                    )}
                    <span className="tag mb-3 inline-flex capitalize">{cs.service_type}</span>
                    <h3 className="font-display font-semibold text-slate-900 mb-2 group-hover:text-accent-cyan transition-colors line-clamp-2">
                      {cs.title}
                    </h3>
                    <p className="text-sm text-slate-500 line-clamp-2 mb-3">{cs.description}</p>
                    {cs.result_stat && (
                      <p className="text-sm font-semibold text-accent-cyan">{cs.result_stat}</p>
                    )}
                    {cs.images && cs.images.length > 1 && (
                      <p className="text-xs text-slate-400 mt-2">{cs.images.length} images</p>
                    )}
                  </GlassCard>
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        )}

        {/* CTA */}
        <AnimatedSection className="text-center mt-20">
          <h3 className="text-2xl font-display font-semibold mb-4">Want results like these?</h3>
          <Link to="/get-quote" className="btn-primary">
            Start Your Project →
          </Link>
        </AnimatedSection>
      </div>

      {/* Lightbox / Detail Modal */}
      <AnimatePresence>
        {selected && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-white/90 backdrop-blur-xl"
            onClick={closeStudy}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="relative max-w-3xl w-full max-h-[90vh] overflow-y-auto glass-card p-6 md:p-8"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={closeStudy}
                className="absolute top-4 right-4 p-2 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-900 transition-colors"
              >
                <X size={20} />
              </button>

              {/* Images */}
              {selected.images && selected.images.length > 0 && (
                <div className="relative mb-6">
                  <div className="aspect-video rounded-xl overflow-hidden bg-slate-100">
                    <img
                      src={selected.images.sort((a, b) => a.display_order - b.display_order)[imgIndex].image_url}
                      alt={selected.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  {selected.images.length > 1 && (
                    <>
                      <button
                        onClick={() => setImgIndex((p) => (p - 1 + selected.images!.length) % selected.images!.length)}
                        className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-lg bg-white/80 backdrop-blur-sm shadow-md hover:bg-accent-cyan hover:text-white text-slate-900 transition-colors"
                      >
                        <ChevronLeft size={18} />
                      </button>
                      <button
                        onClick={() => setImgIndex((p) => (p + 1) % selected.images!.length)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-lg bg-white/80 backdrop-blur-sm shadow-md hover:bg-accent-cyan hover:text-white text-slate-900 transition-colors"
                      >
                        <ChevronRight size={18} />
                      </button>
                      <div className="flex items-center justify-center gap-1.5 mt-3">
                        {selected.images.map((_, i) => (
                          <button
                            key={i}
                            onClick={() => setImgIndex(i)}
                            className={`w-1.5 h-1.5 rounded-full transition-all ${i === imgIndex ? 'bg-accent-cyan w-4' : 'bg-slate-200'}`}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}

              <span className="tag mb-3 inline-flex capitalize">{selected.service_type}</span>
              {selected.client_type && (
                <p className="text-xs text-slate-500 mb-2">Client: {selected.client_type}</p>
              )}
              <h2 className="text-2xl font-display font-bold text-slate-900 mb-4">{selected.title}</h2>
              <p className="text-slate-600 leading-relaxed mb-5 whitespace-pre-wrap">{selected.description}</p>

              {selected.result_stat && (
                <div className="glass-card p-4 mb-5 border-accent-cyan/20 bg-accent-cyan/5">
                  <p className="text-sm font-semibold text-accent-cyan">📈 Result: {selected.result_stat}</p>
                </div>
              )}

              {selected.urls && selected.urls.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs text-slate-400 uppercase tracking-wider mb-3">Project Links</p>
                  {selected.urls.map((u, i) => (
                    <a
                      key={i}
                      href={u.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-2 text-sm text-accent-cyan hover:text-slate-900 transition-colors group"
                    >
                      <ExternalLink size={14} className="group-hover:scale-110 transition-transform" />
                      {u.label}
                    </a>
                  ))}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
