import { useState } from 'react'

import { Link } from './router'
import SchemeUpdates from './SchemeUpdates'

export default function CalculatorPage() {
  const [bill, setBill] = useState('3000')
  const [location, setLocation] = useState('')
  const [calculated, setCalculated] = useState(false)

  const monthlyBill = Math.max(0, Number(bill) || 0)
  const estimatedCapacity = Math.max(1, Math.round(monthlyBill / 1000))
  const estimatedCost = estimatedCapacity * 55000
  const annualSavings = Math.round(monthlyBill * 12 * 0.75)

  return (
    <div className="page">
      <header className="page-head">
        <span className="eyebrow">Solar calculator</span>
        <h1>Discover your solar potential.</h1>
        <p>Start with your monthly electricity bill and get an illustrative planning estimate.</p>
      </header>

      <div className="calc-layout">
        <form
          className="card calc-card"
          onSubmit={(e) => {
            e.preventDefault()
            setCalculated(true)
          }}
        >
          <h2>Your details</h2>
          <div className="field">
            <label htmlFor="bill">Monthly electricity bill (₹)</label>
            <input
              id="bill"
              type="number"
              inputMode="numeric"
              min="0"
              max="10000000"
              value={bill}
              onChange={(e) => {
                setBill(e.target.value)
                setCalculated(false)
              }}
              placeholder="e.g. 3000"
            />
          </div>
          <div className="field">
            <label htmlFor="location">Your city or location</label>
            <input
              id="location"
              type="text"
              maxLength={80}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Pune"
            />
          </div>
          <button type="submit" className="btn btn-primary btn-block">
            Calculate my solar potential ↗
          </button>
          <small className="muted">Estimates are illustrative, not a quotation or guaranteed savings.</small>
        </form>

        <div className="card calc-result" aria-live="polite">
          {calculated ? (
            <>
              <span className="eyebrow">Illustrative planning estimate</span>
              <div className="estimate-row"><span>Possible system size</span><strong>{estimatedCapacity} kW</strong></div>
              <div className="estimate-row"><span>Indicative installation budget</span><strong>₹{estimatedCost.toLocaleString('en-IN')}</strong></div>
              <div className="estimate-row"><span>Potential annual savings</span><strong>₹{annualSavings.toLocaleString('en-IN')}</strong></div>
              <small className="muted">
                {location ? `Location: ${location}. ` : ''}
                Simplified demonstration only. Actual system size, price and savings need a proper site
                and tariff assessment.
              </small>
              <div className="btn-row stack">
                <Link to="/studio" className="btn btn-primary">Check if it fits your roof ↗</Link>
                <Link to="/installers" className="btn btn-outline">Find installers</Link>
              </div>
            </>
          ) : (
            <div className="empty-state">
              <div className="empty-icon" aria-hidden="true">☀</div>
              <h3>Your estimate appears here</h3>
              <p>Enter your bill and press calculate.</p>
            </div>
          )}
        </div>
      </div>

      <SchemeUpdates />
    </div>
  )
}
