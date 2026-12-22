import { useEffect, useState, type FormEvent } from 'react'

import { PHONE_RE, cleanText, useAuth } from './auth'
import { deleteDesign, loadDesigns, type SavedDesign } from './designs'
import MyRequests from './MyRequests'
import { Link, navigate } from './router'

export default function Profile() {
  const { user, loading, signOut, updateProfile } = useAuth()

  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [city, setCity] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [designs, setDesigns] = useState<SavedDesign[]>([])

  const userId = user?.id
  const profile = user?.profile

  useEffect(() => {
    if (!loading && !user) navigate('/login?next=/profile')
  }, [loading, user])

  useEffect(() => {
    if (!userId || !profile) return
    setFullName(profile.fullName)
    setPhone(profile.phone)
    setCity(profile.city)
    setDesigns(loadDesigns(userId))
  }, [userId, profile])

  if (loading || !user) {
    return (
      <div className="page">
        <div className="card skeleton-card" aria-busy="true" aria-label="Loading your profile" />
      </div>
    )
  }

  async function onSave(e: FormEvent) {
    e.preventDefault()
    setMessage('')
    setError('')
    if (cleanText(fullName).length < 2) {
      setError('Please enter your name.')
      return
    }
    if (phone && !PHONE_RE.test(phone)) {
      setError('Enter a 10-digit Indian mobile number, or leave it blank.')
      return
    }
    setSaving(true)
    const err = await updateProfile({ fullName: cleanText(fullName), phone, city: cleanText(city) })
    setSaving(false)
    if (err) setError(err)
    else setMessage('Profile saved.')
  }

  async function onSignOut() {
    await signOut()
    navigate('/')
  }

  function remove(id: string) {
    if (!userId) return
    deleteDesign(userId, id)
    setDesigns(loadDesigns(userId))
  }

  const name = user.profile.fullName || 'Solar explorer'
  const initial = name.charAt(0).toUpperCase()

  return (
    <div className="page">
      <header className="profile-head">
        <div className="avatar" aria-hidden="true">{initial}</div>
        <div>
          <h1>{name}</h1>
          <p className="muted">
            {user.demo ? 'Saved on this device only' : user.email}
          </p>
        </div>
        <button type="button" className="btn btn-outline profile-signout" onClick={onSignOut}>
          Sign out
        </button>
      </header>

      <div className="profile-grid">
        <section className="card">
          <h2>Your details</h2>
          <form onSubmit={onSave} noValidate>
            <div className="field">
              <label htmlFor="p-name">Name</label>
              <input id="p-name" autoComplete="name" maxLength={80} value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            {!user.demo && (
              <div className="field">
                <label htmlFor="p-email">Email</label>
                <input id="p-email" value={user.email} readOnly aria-readonly="true" />
              </div>
            )}
            <div className="field-row">
              <div className="field">
                <label htmlFor="p-phone">Mobile</label>
                <input id="p-phone" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))} />
              </div>
              <div className="field">
                <label htmlFor="p-city">City</label>
                <input id="p-city" autoComplete="address-level2" maxLength={80} value={city} onChange={(e) => setCity(e.target.value)} />
              </div>
            </div>
            {error && <div className="notice notice-error" role="alert">{error}</div>}
            {message && <div className="notice notice-ok" role="status">{message}</div>}
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </form>
        </section>

        {!user.demo && <MyRequests />}

        {!user.demo && (
          <section className="card" aria-label="Partner sign-up">
            <h2>Are you an installer or EPC?</h2>
            <p>Add your business, get verified and receive project requests from customers.</p>
            <Link to="/vendor" className="btn btn-outline">Partner profile ↗</Link>
          </section>
        )}

        <section className="card">
          <div className="card-head">
            <h2>Saved designs</h2>
            <Link to="/studio" className="btn btn-outline btn-sm">New design</Link>
          </div>
          {designs.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon" aria-hidden="true">▦</div>
              <h3>No designs yet</h3>
              <p>Plan panels on your roof or farm in the Design Studio, then save it here.</p>
              <Link to="/studio" className="btn btn-primary">Open Design Studio ↗</Link>
            </div>
          ) : (
            <ul className="design-list">
              {designs.map((d) => (
                <li key={d.id} className="design-item">
                  <img src={d.thumb} alt={`Preview of ${d.name}`} width={240} height={140} />
                  <div>
                    <strong>{d.name}</strong>
                    <span>{d.panels} panels · ≈ {d.yearlyKwh.toLocaleString('en-IN')} kWh/year</span>
                    <small>{new Date(d.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</small>
                  </div>
                  <button type="button" className="link-button danger" onClick={() => remove(d.id)} aria-label={`Delete ${d.name}`}>
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          )}
          <small className="muted">Designs are stored in this browser only. Clearing site data removes them.</small>
        </section>
      </div>
    </div>
  )
}
