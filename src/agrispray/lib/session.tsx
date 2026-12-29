import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { ag, supabase } from './db'
import type { Profile } from './types'

interface Ctx { session: Session | null; profile: Profile | null; loading: boolean; reload: () => Promise<void>; signOut: () => Promise<void> }
const SessionCtx = createContext<Ctx>({ session: null, profile: null, loading: true, reload: async () => {}, signOut: async () => {} })

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  const loadProfile = useCallback(async (s: Session | null) => {
    if (!s) { setProfile(null); return }
    const { data } = await ag.from('profiles').select('*').eq('id', s.user.id).maybeSingle()
    if (data) return setProfile(data as Profile)
    // first visit to the portal: make the AgriSpray profile (shop customers never get one)
    const { data: made } = await ag.rpc('ensure_profile', { p_full_name: null })
    setProfile((made as Profile) ?? null)
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session); await loadProfile(data.session); setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => { setSession(s); loadProfile(s) })
    return () => sub.subscription.unsubscribe()
  }, [loadProfile])

  const value: Ctx = {
    session, profile, loading,
    reload: () => loadProfile(session),
    signOut: async () => { await supabase.auth.signOut(); setProfile(null) },
  }
  return <SessionCtx.Provider value={value}>{children}</SessionCtx.Provider>
}

export const useSession = () => useContext(SessionCtx)
