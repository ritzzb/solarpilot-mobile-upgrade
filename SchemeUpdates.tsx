import { useEffect, useState } from 'react'

import { cleanUpdates, type SchemeUpdate } from './updates'

export default function SchemeUpdates() {
  const [items, setItems] = useState<SchemeUpdate[]>([])

  useEffect(() => {
    let live = true
    fetch('updates.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => live && setItems(cleanUpdates(d)))
      .catch(() => {}) // no list is fine; the official link below always shows
    return () => { live = false }
  }, [])

  return (
    <section className="card updates" aria-labelledby="updates-h">
      <h2 id="updates-h">PM Surya Ghar updates</h2>
      {items.length > 0 && (
        <ul>
          {items.map((u) => (
            <li key={u.link}>
              <a href={u.link} target="_blank" rel="noopener noreferrer">{u.title}</a>
              <small>{u.date} · {u.source}</small>
            </li>
          ))}
        </ul>
      )}
      <p className="muted">
        Headlines are collected automatically from official government sites. For subsidy amounts and your application,
        always use the official portal:{' '}
        <a href="https://pmsuryaghar.gov.in" target="_blank" rel="noopener noreferrer">pmsuryaghar.gov.in</a>
      </p>
    </section>
  )
}
