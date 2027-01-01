import { useEffect, useRef, useState, type FormEvent } from 'react'

import { useAuth } from './auth'
import { Link } from './router'
import {
  CATEGORIES,
  SERVICE_OPTIONS,
  checkVendor,
  cleanVendor,
  loadInbox,
  loadMyVendor,
  saveVendor,
  type InboxItem,
  type VendorInput,
  type VendorRecord,
} from './vendors'

import './VendorPage.css'

const EMPTY: VendorInput = {
  businessName: '', contactName: '', phone: '', city: '', state: '', pincode: '',
  categories: [], services: [], experienceYears: 0, gst: '', about: '',
}

const STATUS_TEXT: Record<VendorRecord['status'], string> = {
  pending: 'Waiting for our check. We verify every partner before customers can see the profile.',
  verified: 'Verified. Customers can find you and send their designs.',
  rejected: 'We could not verify this profile. Email hello@solarpilot.in with your GST or business proof.',
  suspended: 'This profile is paused. Email hello@solarpilot.in.',
}

function toggle(list: string[], value: string) {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value]
}

export default function VendorPage() {
  const { user, loading, configured } = useAuth()
  const [vendor, setVendor] = useState<VendorRecord | null>(null)
  const [inbox, setInbox] = useState<InboxItem[]>([])
  const [ready, setReady] = useState(false)
  const [form, setForm] = useState<VendorInput>(EMPTY)
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState('')
  const [trap, setTrap] = useState('')
  const opened = useRef(Date.now())

  useEffect(() => {
    if (!user || user.demo || !configured) {
      setReady(true)
      return
    }
    let live = true
    void (async () => {
      const v = await loadMyVendor()
      const items = v?.status === 'verified' ? await loadInbox() : []
      if (!live) return
      setVendor(v)
      setInbox(items)
      if (v) setForm(v)
      setReady(true)
    })()
    return () => {
      live = false
    }
  }, [user, configured])

  const set = <K extends keyof VendorInput>(key: K, value: VendorInput[K]) => setForm((f) => ({ ...f, [key]: value }))

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setDone('')
    // bots fill hidden fields
    if (trap) {
      setDone('Thanks. We will check your profile shortly.')
      return
    }
    // bots also submit at once; a real person is asked to press again
    if (Date.now() - opened.current < 4000) return setError('That was quick. Please check your details and press the button again.')
    const clean = cleanVendor(form)
    const problem = checkVendor(clean)
    if (problem) return setError(problem)
    setBusy(true)
    const err = await saveVendor(clean, vendor?.id)
    if (err) {
      setBusy(false)
      return setError(err)
    }
    const v = await loadMyVendor()
    setVendor(v)
    if (v) setForm(v)
    setEditing(false)
    setBusy(false)
    if (!vendor) setDone('Profile sent. We will verify it and you will see the status here.')
    else if (vendor.status === 'verified' && v?.status === 'pending') {
      setDone('Profile updated. You changed identity details, so we will verify your profile again.')
    } else setDone('Profile updated.')
  }

  if (loading || !ready) return <div className="page"><p role="status">Loading…</p></div>

  if (!configured) {
    return (
      <div className="page">
        <div className="card"><h1>Partner sign-up</h1><p>Online accounts are not switched on yet. Please email hello@solarpilot.in to join.</p></div>
      </div>
    )
  }

  if (!user || user.demo) {
    return (
      <div className="page">
        <div className="card vendor-gate">
          <span className="eyebrow">For partners</span>
          <h1>Join as a solar partner</h1>
          <p>Create a free account with your business email, confirm it, then come back here to add your business details.</p>
          <div className="btn-row">
            <Link to="/login?next=/vendor" className="btn btn-primary">Sign in or create an account</Link>
          </div>
        </div>
      </div>
    )
  }

  const showForm = !vendor || editing

  return (
    <div className="page">
      <header className="page-head">
        <span className="eyebrow">For partners</span>
        <h1>{vendor ? 'Your partner profile' : 'Join as a solar partner'}</h1>
        <p>Customers send you their roof design and requirements. Your phone number is never shown in the public list.</p>
      </header>

      {vendor && (
        <section className="card vendor-status" aria-label="Profile status">
          <div className="card-head">
            <h2>{vendor.businessName}</h2>
            <span className={`status-pill status-${vendor.status}`}>{vendor.status}</span>
          </div>
          <p>{STATUS_TEXT[vendor.status]}</p>
          {!editing && vendor.status !== 'suspended' && (
            <button type="button" className="btn btn-outline btn-sm" onClick={() => { setEditing(true); setDone('') }}>Edit details</button>
          )}
        </section>
      )}

      {done && <div className="notice notice-ok" role="status">{done}</div>}

      {showForm && (
        <form className="card vendor-form" onSubmit={onSubmit} noValidate>
          <h2>Business details</h2>
          {vendor?.status === 'verified' && (
            <p className="muted">
              If you change the business name, contact person, mobile number, city, state, PIN code or GST number,
              your profile is hidden from customers until we verify it again.
            </p>
          )}
          <div className="field-row">
            <div className="field">
              <label htmlFor="v-biz">Business name</label>
              <input id="v-biz" maxLength={80} autoComplete="organization" value={form.businessName} onChange={(e) => set('businessName', e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="v-person">Contact person</label>
              <input id="v-person" maxLength={60} autoComplete="name" value={form.contactName} onChange={(e) => set('contactName', e.target.value)} />
            </div>
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="v-phone">Mobile number</label>
              <input id="v-phone" type="tel" inputMode="numeric" maxLength={10} autoComplete="tel-national" value={form.phone} onChange={(e) => set('phone', e.target.value.replace(/\D/g, ''))} />
              <small>Shared with a customer only after they choose you.</small>
            </div>
            <div className="field">
              <label htmlFor="v-years">Years in solar</label>
              <input id="v-years" type="number" inputMode="numeric" min={0} max={60} value={form.experienceYears} onChange={(e) => set('experienceYears', Number(e.target.value))} />
            </div>
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="v-city">City</label>
              <input id="v-city" maxLength={60} autoComplete="address-level2" value={form.city} onChange={(e) => set('city', e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="v-state">State</label>
              <input id="v-state" maxLength={40} autoComplete="address-level1" value={form.state} onChange={(e) => set('state', e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="v-pin">PIN code</label>
              <input id="v-pin" inputMode="numeric" maxLength={6} autoComplete="postal-code" value={form.pincode} onChange={(e) => set('pincode', e.target.value.replace(/\D/g, ''))} />
            </div>
          </div>

          <fieldset className="chip-set">
            <legend>Projects you take</legend>
            {CATEGORIES.map((c) => (
              <label key={c} className="chip">
                <input type="checkbox" checked={form.categories.includes(c)} onChange={() => set('categories', toggle(form.categories, c))} />
                <span>{c}</span>
              </label>
            ))}
          </fieldset>

          <fieldset className="chip-set">
            <legend>Services</legend>
            {SERVICE_OPTIONS.map((s) => (
              <label key={s} className="chip">
                <input type="checkbox" checked={form.services.includes(s)} onChange={() => set('services', toggle(form.services, s))} />
                <span>{s}</span>
              </label>
            ))}
          </fieldset>

          <div className="field">
            <label htmlFor="v-gst">GST number (optional, helps us verify you faster)</label>
            <input id="v-gst" maxLength={15} autoCapitalize="characters" value={form.gst} onChange={(e) => set('gst', e.target.value.toUpperCase())} />
          </div>
          <div className="field">
            <label htmlFor="v-about">About your business (optional)</label>
            <textarea id="v-about" rows={4} maxLength={500} value={form.about} onChange={(e) => set('about', e.target.value)} />
            <small>{form.about.length} of 500</small>
          </div>

          {/* Hidden trap. People never see it. Bots that fill every field give themselves away. */}
          <div className="trap" aria-hidden="true">
            <label htmlFor="v-site">Website</label>
            <input id="v-site" tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} />
          </div>

          {error && <div className="notice notice-error" role="alert">{error}</div>}
          <div className="btn-row">
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : vendor ? 'Save changes' : 'Send for verification'}</button>
            {editing && <button type="button" className="btn btn-ghost" onClick={() => { setEditing(false); if (vendor) setForm(vendor) }}>Cancel</button>}
          </div>
        </form>
      )}

      {vendor?.status === 'verified' && (
        <section className="card" aria-label="Customer requests">
          <h2>Customer requests</h2>
          {inbox.length === 0 ? (
            <p className="muted">No requests yet. They appear here when a customer sends you their design.</p>
          ) : (
            <ul className="inbox">
              {inbox.map((r) => (
                <li key={r.id}>
                  <div className="inbox-top">
                    <strong>{r.projectType} in {r.city}</strong>
                    <span className="muted">{new Date(r.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
                  </div>
                  <p>
                    {r.kwp !== null ? `${r.kwp} kWp` : 'Size not given'}
                    {r.panels !== null ? `, ${r.panels} panels` : ''}
                  </p>
                  {r.message && <p className="inbox-msg">{r.message}</p>}
                  {r.status === 'chosen' && r.customerPhone ? (
                    <p className="inbox-chosen">Chosen you. Call {r.customerName} on <a href={`tel:${r.customerPhone}`}>{r.customerPhone}</a>.</p>
                  ) : (
                    <small className="muted">Name and number show up after the customer chooses you.</small>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}
