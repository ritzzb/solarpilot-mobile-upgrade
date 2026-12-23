import { useEffect, useState, type FormEvent } from 'react'

import { EMAIL_RE, PHONE_RE, cleanText, useAuth } from './auth'
import { Link, navigate, safeNext, useRoute } from './router'
import { fromBadLink } from './supabase'

type Mode = 'signin' | 'signup' | 'reset'

export default function Login() {
  const { user, loading, configured, signIn, signUp, resetPassword, continueDemo, recovery, setNewPassword } = useAuth()
  const route = useRoute()
  const next = safeNext(route.params.get('next'))

  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [city, setCity] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(fromBadLink ? 'That link has expired or was already used. Please ask for a new one.' : '')
  const [info, setInfo] = useState('')

  useEffect(() => {
    if (!loading && user && !recovery) navigate(next)
  }, [loading, user, next, recovery])

  function switchMode(m: Mode) {
    setMode(m)
    setError('')
    setInfo('')
  }

  function validate(): string {
    if (!EMAIL_RE.test(email.trim())) return 'Please enter a valid email address.'
    if (mode === 'reset') return ''
    if (password.length < 8) return 'Password must be at least 8 characters.'
    if (mode === 'signup') {
      if (cleanText(fullName).length < 2) return 'Please enter your name.'
      if (phone && !PHONE_RE.test(phone)) return 'Enter a 10-digit Indian mobile number, or leave it blank.'
    }
    return ''
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    setError('')
    setInfo('')
    const problem = validate()
    if (problem) {
      setError(problem)
      return
    }
    setBusy(true)
    try {
      const mail = email.trim().toLowerCase()
      if (mode === 'signin') {
        const err = await signIn(mail, password)
        if (err) setError(err)
      } else if (mode === 'signup') {
        const res = await signUp(mail, password, {
          fullName: cleanText(fullName),
          phone,
          city: cleanText(city),
        })
        if (res.error) setError(res.error)
        else if (res.needsConfirm) {
          setInfo('Almost done. Check your email and tap the confirmation link, then sign in.')
          setMode('signin')
        }
      } else {
        const err = await resetPassword(mail)
        if (err) setError(err)
        else setInfo('If that email has an account, a reset link is on its way.')
      }
    } finally {
      setBusy(false)
    }
  }

  function onDemo(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (cleanText(fullName).length < 2) {
      setError('Please enter your name.')
      return
    }
    if (phone && !PHONE_RE.test(phone)) {
      setError('Enter a 10-digit Indian mobile number, or leave it blank.')
      return
    }
    continueDemo({ fullName: cleanText(fullName), phone, city: cleanText(city) })
    navigate(next)
  }

  async function onNewPassword(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    if (password.length < 8) return setError('Password must be at least 8 characters.')
    setError('')
    setBusy(true)
    const err = await setNewPassword(password)
    setBusy(false)
    if (err) setError(err)
  }

  const title = mode === 'signin' ? 'Welcome back' : mode === 'signup' ? 'Create your account' : 'Reset your password'

  return (
    <div className="auth-wrap">
      <div className="card auth-card">
        <Link to="/" className="brand auth-brand" aria-label="SolarPilot home">
          <span className="brand-icon" aria-hidden="true">☀</span>
          <span>Solar<span className="brand-green">Pilot</span></span>
        </Link>

        {recovery && user ? (
          <>
            <h1>Set a new password</h1>
            <form onSubmit={onNewPassword} noValidate>
              <div className="field">
                <label htmlFor="new-password">New password</label>
                <input id="new-password" type="password" autoComplete="new-password" maxLength={72} value={password} onChange={(e) => setPassword(e.target.value)} />
                <small>At least 8 characters.</small>
              </div>
              {error && <div className="notice notice-error" role="alert">{error}</div>}
              <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
                {busy ? 'Please wait…' : 'Save new password'}
              </button>
            </form>
          </>
        ) : !configured ? (
          <>
            <h1>Create your profile</h1>
            <div className="notice notice-info">
              Online accounts are not switched on yet, so this profile is saved only on this device.
            </div>
            <form onSubmit={onDemo} noValidate>
              <div className="field">
                <label htmlFor="d-name">Your name</label>
                <input id="d-name" autoComplete="name" maxLength={80} value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="d-phone">Mobile number (optional)</label>
                <input id="d-phone" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))} placeholder="10-digit number" />
              </div>
              <div className="field">
                <label htmlFor="d-city">City (optional)</label>
                <input id="d-city" autoComplete="address-level2" maxLength={80} value={city} onChange={(e) => setCity(e.target.value)} />
              </div>
              {error && <div className="notice notice-error" role="alert">{error}</div>}
              <button type="submit" className="btn btn-primary btn-block">Continue</button>
            </form>
          </>
        ) : (
          <>
            <h1>{title}</h1>
            <form onSubmit={onSubmit} noValidate>
              {mode === 'signup' && (
                <>
                  <div className="field">
                    <label htmlFor="s-name">Your name</label>
                    <input id="s-name" autoComplete="name" maxLength={80} value={fullName} onChange={(e) => setFullName(e.target.value)} />
                  </div>
                  <div className="field-row">
                    <div className="field">
                      <label htmlFor="s-phone">Mobile (optional)</label>
                      <input id="s-phone" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))} />
                    </div>
                    <div className="field">
                      <label htmlFor="s-city">City (optional)</label>
                      <input id="s-city" autoComplete="address-level2" maxLength={80} value={city} onChange={(e) => setCity(e.target.value)} />
                    </div>
                  </div>
                </>
              )}
              <div className="field">
                <label htmlFor="email">Email</label>
                <input id="email" type="email" autoComplete="email" inputMode="email" maxLength={120} value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              {mode !== 'reset' && (
                <div className="field">
                  <label htmlFor="password">Password</label>
                  <div className="field-input">
                    <input
                      id="password"
                      type={showPw ? 'text' : 'password'}
                      autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                      maxLength={72}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <button type="button" className="inline-toggle" onClick={() => setShowPw(!showPw)} aria-pressed={showPw}>
                      {showPw ? 'Hide' : 'Show'}
                    </button>
                  </div>
                  {mode === 'signup' && <small>At least 8 characters.</small>}
                </div>
              )}
              {error && <div className="notice notice-error" role="alert">{error}</div>}
              {info && <div className="notice notice-ok" role="status">{info}</div>}
              <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
                {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Send reset link'}
              </button>
            </form>

            <div className="auth-links">
              {mode === 'signin' && (
                <>
                  <button type="button" className="link-button" onClick={() => switchMode('reset')}>Forgot password?</button>
                  <span>New here? <button type="button" className="link-button" onClick={() => switchMode('signup')}>Create an account</button></span>
                </>
              )}
              {mode !== 'signin' && (
                <button type="button" className="link-button" onClick={() => switchMode('signin')}>Back to sign in</button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
