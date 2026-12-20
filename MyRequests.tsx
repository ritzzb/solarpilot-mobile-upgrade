import { useEffect, useState } from 'react'

import { loadMyRequests, setRequestStatus, type MyRequest } from './vendors'

import './VendorPage.css'

const LABEL: Record<string, string> = { sent: 'Sent', chosen: 'You chose this installer', closed: 'Closed' }

// Customer view of the projects they sent to installers, with the "choose" step.
export default function MyRequests() {
  const [items, setItems] = useState<MyRequest[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let live = true
    void loadMyRequests().then((list) => live && setItems(list))
    return () => {
      live = false
    }
  }, [])

  async function change(id: string, status: 'chosen' | 'closed') {
    setError('')
    const err = await setRequestStatus(id, status)
    if (err) return setError(err)
    setItems((list) => (list ?? []).map((r) => (r.id === id ? { ...r, status } : r)))
  }

  if (!items || items.length === 0) return null

  return (
    <section className="card" aria-label="Your installer requests">
      <h2>Projects sent to installers</h2>
      {error && <div className="notice notice-error" role="alert">{error}</div>}
      <ul className="design-list">
        {items.map((r) => (
          <li key={r.id} className="design-item request-item">
            <div>
              <strong>{r.vendorName}</strong>
              <span>{r.vendorCity} · {r.projectType}{r.kwp !== null ? ` · ${r.kwp} kWp` : ''}</span>
              <small>{LABEL[r.status] ?? r.status} · {new Date(r.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</small>
            </div>
            {r.status === 'sent' && (
              <div className="btn-row">
                <button type="button" className="btn btn-primary btn-sm" onClick={() => change(r.id, 'chosen')}>Choose this installer</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => change(r.id, 'closed')}>Close</button>
              </div>
            )}
            {r.status === 'chosen' && <small>They can now see your name and number.</small>}
          </li>
        ))}
      </ul>
    </section>
  )
}
