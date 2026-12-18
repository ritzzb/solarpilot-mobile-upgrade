import { useState } from 'react'

import { Link } from '../router'
import { AREA_PER_KWP, SUN_HOURS, sizeSystem } from './maths'
import { Empty, NumField, Row, SelectField, toNum, units } from './ui'

export default function SizeTool() {
  const [mode, setMode] = useState<'units' | 'bill'>('units')
  const [monthlyUnits, setMonthlyUnits] = useState('400')
  const [bill, setBill] = useState('3200')
  const [tariff, setTariff] = useState('8')
  const [cover, setCover] = useState('90')
  const [sun, setSun] = useState('5')
  const [area, setArea] = useState('')
  const [roof, setRoof] = useState<'flush' | 'tilted'>('tilted')
  const [watts, setWatts] = useState('550')

  const unitsPerMonth = mode === 'units' ? toNum(monthlyUnits) : toNum(tariff) > 0 ? toNum(bill) / toNum(tariff) : 0
  const result = sizeSystem({
    monthlyUnits: unitsPerMonth,
    coverPct: Math.min(100, Math.max(10, toNum(cover))),
    sunHours: toNum(sun),
    roofAreaM2: toNum(area),
    roofKind: roof,
    panelWatts: toNum(watts),
    performance: 0.78,
  })

  return (
    <div className="calc-layout">
      <form className="card calc-card" onSubmit={(e) => e.preventDefault()}>
        <h2>What do you use?</h2>
        <SelectField
          id="size-mode"
          label="I know my"
          value={mode}
          onChange={(v) => setMode(v as 'units' | 'bill')}
          options={[{ value: 'units', label: 'Units used each month (kWh)' }, { value: 'bill', label: 'Monthly bill in rupees' }]}
        />
        {mode === 'units' ? (
          <NumField id="size-units" label="Units used each month" unit="kWh" value={monthlyUnits} onChange={setMonthlyUnits} min={1} max={500000} hint="Find it on your bill as units or kWh consumed." />
        ) : (
          <div className="field-row">
            <NumField id="size-bill" label="Monthly bill" unit="₹" value={bill} onChange={setBill} min={1} max={50000000} />
            <NumField id="size-tariff" label="Price per unit" unit="₹" value={tariff} onChange={setTariff} min={1} max={50} hint="Total bill divided by units." />
          </div>
        )}
        <NumField id="size-cover" label="How much of the bill to cover" unit="%" value={cover} onChange={setCover} min={10} max={100} hint="Most homes aim for 80 to 100 percent." />
        <SelectField id="size-sun" label="Sunshine at your place" value={sun} onChange={setSun} options={SUN_HOURS.map((s) => ({ value: String(s.hours), label: s.label }))} />
        <div className="field-row">
          <NumField id="size-area" label="Free roof space" unit="m²" value={area} onChange={setArea} min={0} max={1000000} hint="Leave empty if you do not know." />
          <SelectField id="size-roof" label="Roof type" value={roof} onChange={(v) => setRoof(v as 'flush' | 'tilted')} options={[{ value: 'tilted', label: 'Flat roof, tilted frames' }, { value: 'flush', label: 'Sloped roof, flush panels' }]} />
        </div>
        <NumField id="size-watts" label="Panel size" unit="W" value={watts} onChange={setWatts} min={100} max={800} />
        <small className="muted">Uses a 78% system efficiency. Space needed: about {AREA_PER_KWP.tilted} m² per kWp on a flat roof and {AREA_PER_KWP.flush} m² on a sloped roof.</small>
      </form>

      <div className="card calc-result" aria-live="polite">
        {result ? (
          <>
            <span className="eyebrow">Suggested system</span>
            <Row big label="System size" value={`${result.actualKWp.toFixed(2)} kWp`} />
            <Row label="Panels" value={`${result.panels} × ${toNum(watts)} W`} />
            <Row label="Inverter" value={`about ${result.inverterKw} kW`} />
            <Row label="Units made in a year" value={`${units(result.yearlyUnits)} kWh`} />
            <Row label="Share of your use covered" value={`${result.coveredPct}%`} />
            <p className="calc-note">
              {result.limit === 'roof'
                ? `Your roof space is the limit. Your use alone would suit about ${result.byEnergyKWp.toFixed(1)} kWp.`
                : result.byRoofKWp !== null
                  ? `Your use sets the size. Your roof could hold up to about ${result.byRoofKWp.toFixed(1)} kWp.`
                  : 'Your use sets the size. Add your free roof space to check that it fits.'}
            </p>
            <div className="btn-row stack">
              <Link to="/studio?site=rooftop" className="btn btn-primary">Check it on your roof map ↗</Link>
              <Link to={`/calculator?tool=cost&kwp=${result.actualKWp.toFixed(2)}`} className="btn btn-outline">Estimate the cost</Link>
              <Link to={`/calculator?tool=power&kwp=${result.actualKWp.toFixed(2)}`} className="btn btn-outline">See the power it makes</Link>
            </div>
          </>
        ) : (
          <Empty text="Enter your monthly units or bill to see a size." />
        )}
      </div>
    </div>
  )
}
