import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { SessionProvider, useSession } from './lib/session'
import { ag } from './lib/db'
import Login from './Login'
import Layout from './components/Layout'
import { Spinner } from './components/ui'

const FarmerHome = lazy(() => import('./farmer/FarmerHome'))
const FarmEditor = lazy(() => import('./farmer/FarmEditor'))
const NewJob = lazy(() => import('./farmer/NewJob'))
const MissionView = lazy(() => import('./farmer/MissionView'))
const Billing = lazy(() => import('./farmer/Billing'))
const Tickets = lazy(() => import('./shared/Tickets'))
const TicketView = lazy(() => import('./shared/TicketView'))
const CentreHome = lazy(() => import('./centre/CentreHome'))
const BotView = lazy(() => import('./centre/BotView'))
const AdminHome = lazy(() => import('./admin/AdminHome'))

function Gate() {
  const { session, profile, loading, reload } = useSession()
  // record DPDP consent captured on the sign-in screen
  useEffect(() => {
    const c = localStorage.getItem('agrispray_consent')
    if (profile && !profile.consent_at && c) {
      ag.from('profiles').update({ consent_at: c }).eq('id', profile.id).then(() => { localStorage.removeItem('agrispray_consent'); reload() })
    }
  }, [profile, reload])

  if (loading) return <Spinner />
  if (!session) return <Login />
  if (!profile) return <Spinner />
  const staff = profile.role === 'centre' || profile.role === 'admin'
  return <Layout>
    <Suspense fallback={<Spinner />}>
      <Routes>
        <Route index element={profile.role === 'admin' ? <Navigate to="admin" replace /> : profile.role === 'centre' ? <Navigate to="centre" replace /> : <FarmerHome />} />
        <Route path="farms/new" element={<FarmEditor />} />
        <Route path="farms/:id/edit" element={<FarmEditor />} />
        <Route path="jobs/new" element={<NewJob />} />
        <Route path="missions/:id" element={<MissionView />} />
        <Route path="billing" element={<Billing />} />
        <Route path="tickets" element={<Tickets />} />
        <Route path="tickets/:id" element={<TicketView />} />
        {staff && <Route path="centre" element={<CentreHome />} />}
        {staff && <Route path="bots/:id" element={<BotView />} />}
        {profile.role === 'admin' && <Route path="admin" element={<AdminHome />} />}
        <Route path="*" element={<Navigate to="/agrispray" replace />} />
      </Routes>
    </Suspense>
  </Layout>
}

/** Mounted at /agrispray/* in the QuickForge Labs site. */
export default function AgriSprayApp() {
  return <SessionProvider><Gate /></SessionProvider>
}
