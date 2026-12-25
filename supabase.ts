import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// Only the PUBLIC "anon" key belongs in the browser. It is safe to ship because
// access is controlled by Row Level Security in your database.
// NEVER put a service_role / secret key in a VITE_ variable: Vite bundles every
// VITE_ value into the public JavaScript that visitors download.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

function looksLikePlaceholder(value?: string) {
  return !value || /^your[_-]/i.test(value) || value.includes('YOUR_')
}

// Refuse a secret key even if someone pastes one in by mistake.
function looksLikeSecretKey(value: string) {
  if (value.startsWith('sb_secret_')) return true
  const part = value.split('.')[1]
  if (!part) return false
  try {
    const json = atob(part.replace(/-/g, '+').replace(/_/g, '/'))
    return (JSON.parse(json) as { role?: string }).role === 'service_role'
  } catch {
    return false
  }
}

// Supabase removes the #access_token=... part of a reset-password link as soon as the
// client starts, so we must read it here, BEFORE createClient() runs below.
const hash = typeof window === 'undefined' ? '' : window.location.hash
export const openedFromRecoveryLink = /[#&]type=recovery(&|$)/.test(hash)
export const openedFromBadLink = /[#&]error_code=/.test(hash)

const usable =
  !looksLikePlaceholder(url) &&
  !looksLikePlaceholder(key) &&
  /^https:\/\//.test(url ?? '')

if (usable && key && looksLikeSecretKey(key)) {
  console.error(
    'SolarPilot: a Supabase SECRET key was found in VITE_SUPABASE_ANON_KEY. ' +
      'It was ignored. Replace it with the public anon key and rotate the secret key.',
  )
}

export const isSupabaseConfigured = usable && !!key && !looksLikeSecretKey(key)

// null until real keys are added, so the site still works in demo mode.
export const supabase: SupabaseClient | null =
  isSupabaseConfigured && url && key ? createClient(url, key) : null
