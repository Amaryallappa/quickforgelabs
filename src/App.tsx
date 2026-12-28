import { Suspense, lazy, useEffect } from 'react'
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Toaster } from 'react-hot-toast'
import Navbar from './components/layout/Navbar'
import Footer from './components/layout/Footer'

const Home = lazy(() => import('./pages/Home'))
const Services = lazy(() => import('./pages/Services'))
const ServiceDetail = lazy(() => import('./pages/ServiceDetail'))
const Portfolio = lazy(() => import('./pages/Portfolio'))
const HowItWorks = lazy(() => import('./pages/HowItWorks'))
const GetQuote = lazy(() => import('./pages/GetQuote'))
const Community = lazy(() => import('./pages/Community'))
const About = lazy(() => import('./pages/About'))
const FAQ = lazy(() => import('./pages/FAQ'))
const Contact = lazy(() => import('./pages/Contact'))
const Admin = lazy(() => import('./pages/Admin'))
const AgriSprayApp = lazy(() => import('./agrispray/AgriSprayApp'))

const pageVariants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.25 } },
}

function PageWrapper({ children }: { children: React.ReactNode }) {
  return (
    <motion.div variants={pageVariants} initial="initial" animate="animate" exit="exit" className="relative">
      {children}
    </motion.div>
  )
}

function AppRoutes() {
  const location = useLocation()
  // the AgriSpray portals have their own header and bottom bar
  const isAdmin = location.pathname.startsWith('/admin') || location.pathname.startsWith('/agrispray')

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [location.pathname])

  return (
    <>
      {!isAdmin && <Navbar />}
      <AnimatePresence mode="wait">
        <Suspense fallback={
          <div className="min-h-screen flex items-center justify-center">
            <div className="w-8 h-8 border-2 border-accent-cyan border-t-transparent rounded-full animate-spin" />
          </div>
        }>
          <Routes location={location} key={location.pathname.startsWith('/agrispray') ? '/agrispray' : location.pathname}>
            <Route path="/" element={<PageWrapper><Home /></PageWrapper>} />
            <Route path="/services" element={<PageWrapper><Services /></PageWrapper>} />
            <Route path="/services/:slug" element={<PageWrapper><ServiceDetail /></PageWrapper>} />
            <Route path="/portfolio" element={<PageWrapper><Portfolio /></PageWrapper>} />
            <Route path="/how-it-works" element={<PageWrapper><HowItWorks /></PageWrapper>} />
            <Route path="/get-quote" element={<PageWrapper><GetQuote /></PageWrapper>} />
            <Route path="/community" element={<PageWrapper><Community /></PageWrapper>} />
            <Route path="/about" element={<PageWrapper><About /></PageWrapper>} />
            <Route path="/faq" element={<PageWrapper><FAQ /></PageWrapper>} />
            <Route path="/contact" element={<PageWrapper><Contact /></PageWrapper>} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/agrispray/*" element={<AgriSprayApp />} />
            <Route path="*" element={
              <PageWrapper>
                <div className="min-h-screen flex items-center justify-center text-center px-4">
                  <div>
                    <div className="text-7xl font-display font-bold text-accent-cyan/30 mb-4">404</div>
                    <h1 className="text-2xl font-display font-semibold mb-3">Page not found</h1>
                    <p className="text-white/50 mb-6">The page you're looking for doesn't exist.</p>
                    <a href="/" className="btn-primary">Go Home â†’</a>
                  </div>
                </div>
              </PageWrapper>
            } />
          </Routes>
        </Suspense>
      </AnimatePresence>
      {!isAdmin && <Footer />}
    </>
  )
}

export default function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: '#1a2035',
            color: '#f8fafc',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: '12px',
            fontSize: '14px',
          },
        }}
      />
      <AppRoutes />
    </BrowserRouter>
  )
}
