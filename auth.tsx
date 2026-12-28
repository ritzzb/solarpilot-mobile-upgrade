import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { User as SupabaseUser } from '@supabase/supabase-js'

import { navigate } from './router'
import {
  isSupabaseConfigured,
  openedFromBadLink,
  openedFromRecoveryLink,
  supabase,
} from './supabase'
import { clearStudioDraft } from './studio/draft'

export type Profile = { fullName: string; phone: string; city: string }
export type AppUser = { id: string; email: string; profile: Profile; demo: boolean }

type AuthValue = {
  user: AppUser | null
  loading: boolean
  /** true when real Supabase keys are present */
  configured: boolean
  signIn: (email: string, password: string) => Promise<string | null>
  signUp: (
    email: string,
    password: string,
    profile: Profile,
  ) => Promise<{ error: string | null; needsConfirm: boolean }>
  signOut: () => Promise<void>
  updateProfile: (profile: Profile) => Promise<string | null>
  resetPassword: (email: string) => Promise<string | null>
  /** true after the user opened a reset-password email link and must pick a new password */
  recovering: boolean
  /** true when the user opened a reset link that is expired or already used */
  badResetLink: boolean
  updatePassword: (password: string) => Promise<string | null>
  continueDemo: (profile: Profile) => void
}

const AuthContext = createContext<AuthValue | null>(null)
const DEMO_KEY = 'solarpilot.demoUser'

// ---- validation (also enforced again by Supabase on the server) ----
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
export const PHONE_RE = /^[6-9][0-9]{9}$/

export function cleanText(value: string, max = 80) {
  return value.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, max)
}

function fromSupabase(u: SupabaseUser): AppUser {
  const meta = (u.user_metadata ?? {}) as Record<string, unknown>
  return {
    id: u.id,
    email: u.email ?? '',
    demo: false,
    profile: {
      fullName: typeof meta.full_name === 'string' ? meta.full_name : '',
      phone: typeof meta.phone === 'string' ? meta.phone : '',
      city: typeof meta.city === 'string' ? meta.city : '',
    },
  }
}

function readDemo(): AppUser | null {
  try {
    const raw = localStorage.getItem(DEMO_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<AppUser>
    if (!parsed.profile) return null
    return {
      id: 'demo-local',
      email: '',
      demo: true,
      profile: {
        fullName: cleanText(String(parsed.profile.fullName ?? '')),
        phone: cleanText(String(parsed.profile.phone ?? ''), 10),
        city: cleanText(String(parsed.profile.city ?? '')),
      },
    }
  } catch {
    return null
  }
}

function friendly(message: string) {
  const m = message.toLowerCase()
  if (m.includes('invalid login')) return 'Email or password is incorrect.'
  if (m.includes('already registered') || m.includes('already been registered'))
    return 'An account with this email already exists. Try signing in.'
  if (m.includes('email not confirmed')) return 'Please confirm your email first, then sign in.'
  if (m.includes('rate limit') || m.includes('too many'))
    return 'Too many attempts. Please wait a minute and try again.'
  if (m.includes('different from the old') || m.includes('same as the old'))
    return 'Please choose a password you have not used before.'
  if (m.includes('reauthenticat') || m.includes('current password') || m.includes('expired'))
    return 'This reset link has expired. Please request a new one.'
  if (m.includes('password')) return 'Please choose a stronger password (at least 8 characters).'
  return 'Something went wrong. Please try again.'
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [recovering, setRecovering] = useState(openedFromRecoveryLink)

  useEffect(() => {
    if (!supabase) {
      setUser(readDemo())
      setLoading(false)
      return
    }
    let active = true
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      setUser(data.session ? fromSupabase(data.session.user) : null)
      setLoading(false)
    })
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      setUser(session ? fromSupabase(session.user) : null)
    })
    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [])

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) return 'Sign-in is not connected yet.'
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    return error ? friendly(error.message) : null
  }, [])

  const signUp = useCallback(
    async (email: string, password: string, profile: Profile) => {
      if (!supabase) return { error: 'Sign-up is not connected yet.', needsConfirm: false }
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: profile.fullName, phone: profile.phone, city: profile.city },
        },
      })
      if (error) return { error: friendly(error.message), needsConfirm: false }
      return { error: null, needsConfirm: !data.session }
    },
    [],
  )

  const signOut = useCallback(async () => {
    if (supabase) await supabase.auth.signOut()
    try {
      localStorage.removeItem(DEMO_KEY)
    } catch {
      /* storage unavailable */
    }
    setUser(null)
    setRecovering(false)
    clearStudioDraft()
  }, [])

  const updateProfile = useCallback(
    async (profile: Profile) => {
      if (!user) return 'Please sign in first.'
      if (user.demo || !supabase) {
        try {
          localStorage.setItem(DEMO_KEY, JSON.stringify({ profile }))
        } catch {
          return 'Could not save on this device.'
        }
        setUser({ ...user, profile })
        return null
      }
      const { data, error } = await supabase.auth.updateUser({
        data: { full_name: profile.fullName, phone: profile.phone, city: profile.city },
      })
      if (error) return friendly(error.message)
      if (data.user) setUser(fromSupabase(data.user))
      return null
    },
    [user],
  )

  const resetPassword = useCallback(async (email: string) => {
    if (!supabase) return 'Password reset is not connected yet.'
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + window.location.pathname,
    })
    return error ? friendly(error.message) : null
  }, [])

  const updatePassword = useCallback(async (password: string) => {
    if (!supabase) return 'Password change is not connected yet.'
    const { error } = await supabase.auth.updateUser({ password })
    if (error) return friendly(error.message)
    setRecovering(false)
    return null
  }, [])

  // Reset-link visitors land on the home page; send them to the new-password form.
  useEffect(() => {
    if ((recovering || openedFromBadLink) && !window.location.hash.startsWith('#/login')) {
      navigate('/login')
    }
  }, [recovering])

  const continueDemo = useCallback((profile: Profile) => {
    try {
      localStorage.setItem(DEMO_KEY, JSON.stringify({ profile }))
    } catch {
      /* storage unavailable: session-only demo */
    }
    setUser({ id: 'demo-local', email: '', demo: true, profile })
  }, [])

  const value = useMemo<AuthValue>(
    () => ({
      user,
      loading,
      configured: isSupabaseConfigured,
      signIn,
      signUp,
      signOut,
      updateProfile,
      resetPassword,
      recovering,
      badResetLink: openedFromBadLink,
      updatePassword,
      continueDemo,
    }),
    [user, loading, signIn, signUp, signOut, updateProfile, resetPassword, recovering, updatePassword, continueDemo],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
