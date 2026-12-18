import { useState } from 'react'

import { Link, useRoute } from '../router'
import { CO2_KG_PER_KWH, SUN_HOURS, powerOutput } from './maths'
import { Empty, NumField, Row, SelectField, toNum, units } from './ui'

export default function PowerTool() {
  const { params } = useRoute()
  const [kwp, setKwp] = useState(params.get('kwp') ?? '5')
  const [sun, setSun] = useState('5')
  const [perf, setPerf] = useState('78')
  const [shade, setShade] = useState('0')
  const [degrade, setDegrade] = useState('0.5')
  const [tariff, setTariff] = useState('8')

  const r = powerOutput({
    kWp: toNum(kwp),
    sunHours: toNum(sun),
    performance: Math.min(0.9, Math.max(0.6, toNum(perf) / 100)),
    shadingLossPct: Math.min(40, Math.max(0, toNum(shade))),
    degradationPct: Math.min(2, Math.max(0, toNum(degrade))),
    tariff: toNum(tariff),
  })
  const top = r ? Math.max(...r.months.map((m) => m.units)) : 1

  return (
    <div className="calc-layout">
      <form className="card calc-card" onSubmit={(e) => e.preventDefault()}>
        <h2>Your system</h2>
        <NumField id="pw-kwp" label="System size" unit="kWp" value={kwp} onChange={setKwp} min={0.1} max={100000} hint="Panels in watts times count, divided by 1000." />
        <SelectField id="pw-sun" label="Sunshine at your place" value={sun} onChange={setSun} options={SUN_HOURS.map((s) => ({ value: String(s.hours), label: s.label }))} />
        <NumField id="pw-shade" label="Loss from shade" unit="%" value={shade} onChange={setShade} min={0} max={40} hint="Use 0 for a clear roof. Nearby trees or buildings can cost 5 to 15 percent." />
        <NumField id="pw-perf" label="System efficiency" unit="%" value={perf} onChange={setPerf} min={60} max={90} hint="Covers heat, wiring and inverter losses. 75 to 80 is typical." />
        <div className="field-row">
          <NumField id="pw-deg" label="Yearly fade of panels" unit="%" value={degrade} onChange={setDegrade} min={0} max={2} />
          <NumField id="pw-tariff" label="Price per unit" unit="₹" value={tariff} onChange={setTariff} min={0} max={50} hint="Optional, for the value line." />
        </div>
        <small className="muted">Month by month figures follow a rough India wide pattern. Real output changes with weather, so treat it as a guide.</small>
      </form>

      <div className="card calc-result" aria-live="polite">
        {r ? (
          <>
            <span className="eyebrow">Expected output</span>
            <Row big label="Each year" value={`${units(r.yearly)} kWh`} />
            <Row label="Each day, on average" value={`${r.daily.toFixed(1)} kWh`} />
            <Row label="Peak power at noon" value={`about ${r.peakKw} kW`} />
            {r.valueYear1 !== null && <Row label="Value of units in year 1" value={`₹${units(r.valueYear1)}`} />}
            <Row label="Over 25 years" value={`${units(r.lifetimeUnits)} kWh`} />
            <Row label="Carbon not emitted each year" value={`${r.co2TonnesPerYear} tonnes`} />
            <figure className="bars">
              <figcaption>Units each month (kWh)</figcaption>
              <ul>
                {r.months.map((m) => (
                  <li key={m.month} title={`${m.month}: ${units(m.units)} kWh`}>
                    <span className="bar" style={{ height: `${Math.max(6, (m.units / top) * 100)}%` }} />
                    <span className="bar-label">{m.month}</span>
                    <span className="visually-hidden">{units(m.units)} kWh</span>
                  </li>
                ))}
              </ul>
            </figure>
            <small className="muted">Carbon figure uses {CO2_KG_PER_KWH} kg per unit of grid power. In year 25 the system still makes about {units(r.year25Units)} kWh.</small>
            <div className="btn-row stack">
              <Link to={`/calculator?tool=cost&kwp=${toNum(kwp)}`} className="btn btn-primary">Estimate the cost</Link>
              <Link to="/studio" className="btn btn-outline">Design it on your roof ↗</Link>
            </div>
          </>
        ) : (
          <Empty text="Enter the size of the system to see what it makes." />
        )}
      </div>
    </div>
  )
}
