import { useState } from 'react'

import { RATES, rupees } from '../quote'
import { Link, useRoute } from '../router'
import { MOUNT_LABEL, SUN_HOURS, STRUCTURE_PER_KWP, epcCost, type Mount } from './maths'
import { Empty, NumField, Row, SelectField, toNum } from './ui'

export default function CostTool() {
  const { params } = useRoute()
  const [kwp, setKwp] = useState(params.get('kwp') ?? '5')
  const [mount, setMount] = useState<Mount>('tilted')
  const [margin, setMargin] = useState('15')
  const [gst, setGst] = useState('0')
  const [tariff, setTariff] = useState('8')
  const [sun, setSun] = useState('5')
  const [panelRate, setPanelRate] = useState(String(RATES.panelPerWp))
  const [invRate, setInvRate] = useState(String(RATES.inverterPerKw))
  const [cableRate, setCableRate] = useState(String(RATES.cablesProtectionPerKwp))
  const [labourRate, setLabourRate] = useState(String(RATES.installPerKwp))

  const r = epcCost({
    kWp: toNum(kwp),
    mount,
    marginPct: Math.min(60, Math.max(0, toNum(margin))),
    gstPct: Math.min(28, Math.max(0, toNum(gst))),
    tariff: toNum(tariff),
    sunHours: toNum(sun),
    performance: 0.78,
    rates: {
      panelPerWp: toNum(panelRate),
      inverterPerKw: toNum(invRate),
      cablesProtectionPerKwp: toNum(cableRate),
      installPerKwp: toNum(labourRate),
    },
  })

  return (
    <div className="calc-layout">
      <form className="card calc-card" onSubmit={(e) => e.preventDefault()}>
        <h2>Your project</h2>
        <NumField id="ec-kwp" label="System size" unit="kWp" value={kwp} onChange={setKwp} min={0.1} max={100000} />
        <SelectField id="ec-mount" label="How it is mounted" value={mount} onChange={(v) => setMount(v as Mount)} options={(Object.keys(MOUNT_LABEL) as Mount[]).map((k) => ({ value: k, label: MOUNT_LABEL[k] }))} hint={`Structure is assumed at ${rupees(STRUCTURE_PER_KWP[mount])} per kWp.`} />
        <div className="field-row">
          <NumField id="ec-margin" label="Your margin on cost" unit="%" value={margin} onChange={setMargin} min={0} max={60} />
          <NumField id="ec-gst" label="GST on the price" unit="%" value={gst} onChange={setGst} min={0} max={28} hint="Left at 0. Enter the rate your accountant advises." />
        </div>
        <div className="field-row">
          <NumField id="ec-tariff" label="Price per unit" unit="₹" value={tariff} onChange={setTariff} min={0} max={50} hint="For the payback line." />
          <SelectField id="ec-sun" label="Sunshine" value={sun} onChange={setSun} options={SUN_HOURS.map((s) => ({ value: String(s.hours), label: s.label.split(' (')[0] }))} />
        </div>
        <details className="calc-details">
          <summary>Change the rates used</summary>
          <p className="muted">These are rough starting rates, not a price list. Put in your own supplier prices.</p>
          <div className="field-row">
            <NumField id="ec-panel" label="Panels, per watt" unit="₹" value={panelRate} onChange={setPanelRate} min={1} max={200} />
            <NumField id="ec-inv" label="Inverter, per kW" unit="₹" value={invRate} onChange={setInvRate} min={1} max={100000} />
            <NumField id="ec-cable" label="Cables and protection, per kWp" unit="₹" value={cableRate} onChange={setCableRate} min={0} max={100000} />
            <NumField id="ec-lab" label="Installation, per kWp" unit="₹" value={labourRate} onChange={setLabourRate} min={0} max={100000} />
          </div>
        </details>
      </form>

      <div className="card calc-result" aria-live="polite">
        {r ? (
          <>
            <span className="eyebrow">Cost and price</span>
            <Row big label={toNum(gst) > 0 ? 'Total with GST' : 'Selling price'} value={rupees(r.total)} />
            <table className="calc-table">
              <caption className="visually-hidden">Cost break up</caption>
              <tbody>
                {r.lines.map((l) => (
                  <tr key={l.item}><th scope="row">{l.item}</th><td>{rupees(l.amount)}</td></tr>
                ))}
                <tr className="sum"><th scope="row">Your cost</th><td>{rupees(r.cost)}</td></tr>
                <tr><th scope="row">Margin ({Math.round(toNum(margin))}%)</th><td>{rupees(r.margin)}</td></tr>
                <tr className="sum"><th scope="row">Price before GST</th><td>{rupees(r.price)}</td></tr>
                {r.gst > 0 && <tr><th scope="row">GST ({Math.round(toNum(gst))}%)</th><td>{rupees(r.gst)}</td></tr>}
              </tbody>
            </table>
            <Row label="Price per watt, before GST" value={`₹${r.perWp}`} />
            {r.paybackYears !== null && <Row label="Customer payback" value={`about ${r.paybackYears} years`} />}
            <h3 className="calc-sub">Typical timeline</h3>
            <ol className="calc-steps">
              {r.schedule.map((s) => (
                <li key={s.step}><strong>{s.step}</strong><span>{s.time}</span></li>
              ))}
            </ol>
            <small className="muted">Excludes subsidies, civil work and any roof repair. Rates and times vary by city and supplier. Confirm with a site visit.</small>
            <div className="btn-row stack">
              <Link to="/studio" className="btn btn-primary">Design the layout ↗</Link>
              <Link to="/installers" className="btn btn-outline">Find installers</Link>
            </div>
          </>
        ) : (
          <Empty text="Enter the system size to see the cost." />
        )}
      </div>
    </div>
  )
}
