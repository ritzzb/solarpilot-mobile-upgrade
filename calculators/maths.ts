// Maths for the three planning calculators. Pure functions, no UI.
//
// Every constant here is an ASSUMPTION for a rough plan, not a measured value or a price list.
// The calculators show these numbers to the person and let them change the important ones.

export const SUN_HOURS = [
  { id: 'low', label: 'Cloudy or hilly (about 4 hours)', hours: 4 },
  { id: 'typical', label: 'Most of India (about 5 hours)', hours: 5 },
  { id: 'high', label: 'Sunny and dry, like Rajasthan or Gujarat (about 5.6 hours)', hours: 5.6 },
] as const

/** Roof space needed per kWp, panels plus walking and service gaps. */
export const AREA_PER_KWP = { flush: 7, tilted: 10 } as const

/** Share of the month's units, by month (Jan to Dec), relative to an average month. Rough India-wide shape. */
const MONTH_SHAPE = [0.92, 1.0, 1.1, 1.1, 1.08, 0.88, 0.75, 0.77, 0.88, 0.95, 0.92, 0.88]
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** Kilograms of CO2 not emitted per kWh of grid power replaced. A round figure for the Indian grid. */
export const CO2_KG_PER_KWH = 0.71

const num = (n: number) => (Number.isFinite(n) ? n : 0)
const roundHalf = (n: number) => Math.round(n * 2) / 2

// ---------- system size ----------

export type SizeInput = {
  monthlyUnits: number // kWh per month
  coverPct: number // share of the bill to cover, 10 to 100
  sunHours: number
  roofAreaM2: number // free, shadow-free space. 0 means unknown.
  roofKind: keyof typeof AREA_PER_KWP
  panelWatts: number
  performance: number // 0.6 to 0.9
}

export type SizeResult = {
  byEnergyKWp: number
  byRoofKWp: number | null
  kWp: number
  limit: 'energy' | 'roof'
  panels: number
  actualKWp: number
  yearlyUnits: number
  coveredPct: number
  inverterKw: number
}

export function sizeSystem(i: SizeInput): SizeResult | null {
  const units = num(i.monthlyUnits)
  if (units <= 0 || i.sunHours <= 0 || i.panelWatts <= 0 || i.performance <= 0) return null
  const perKwpYear = 365 * i.sunHours * i.performance
  const byEnergyKWp = (units * 12 * (i.coverPct / 100)) / perKwpYear
  const byRoofKWp = i.roofAreaM2 > 0 ? i.roofAreaM2 / AREA_PER_KWP[i.roofKind] : null
  const roofLimits = byRoofKWp !== null && byRoofKWp < byEnergyKWp
  const wanted = roofLimits ? (byRoofKWp as number) : byEnergyKWp
  const kWp = Math.max(0.5, roundHalf(wanted))
  const exact = (kWp * 1000) / i.panelWatts
  const panels = Math.max(1, roofLimits ? Math.floor(exact) : Math.ceil(exact)) // never push past the roof
  const actualKWp = (panels * i.panelWatts) / 1000
  const yearlyUnits = Math.round(actualKWp * perKwpYear)
  return {
    byEnergyKWp,
    byRoofKWp,
    kWp,
    limit: roofLimits ? 'roof' : 'energy',
    panels,
    actualKWp,
    yearlyUnits,
    coveredPct: Math.min(100, Math.round((yearlyUnits / (units * 12)) * 100)),
    inverterKw: Math.max(1, Math.ceil(actualKWp / 1.15)),
  }
}

// ---------- system power ----------

export type PowerInput = {
  kWp: number
  sunHours: number
  performance: number // 0.6 to 0.9, covers heat, wiring and inverter losses
  shadingLossPct: number // 0 to 40
  degradationPct: number // per year, 0 to 2
  tariff: number // rupees per unit, for the value line. 0 hides it.
}

export type PowerResult = {
  daily: number
  yearly: number
  months: { month: string; units: number }[]
  peakKw: number
  lifetimeUnits: number // 25 years with degradation
  year25Units: number
  co2TonnesPerYear: number
  valueYear1: number | null
}

export function powerOutput(i: PowerInput): PowerResult | null {
  if (!(i.kWp > 0) || !(i.sunHours > 0) || !(i.performance > 0)) return null
  const shade = 1 - i.shadingLossPct / 100
  const daily = i.kWp * i.sunHours * i.performance * shade
  const yearly = daily * 365
  const mean = MONTH_SHAPE.reduce((a, b) => a + b, 0) / 12
  const months = MONTH_SHAPE.map((m, k) => ({ month: MONTHS[k], units: Math.round(((yearly / 12) * m) / mean) }))
  const d = i.degradationPct / 100
  let lifetime = 0
  for (let y = 0; y < 25; y++) lifetime += yearly * Math.pow(1 - d, y)
  return {
    daily,
    yearly: Math.round(yearly),
    months,
    peakKw: Math.round(i.kWp * i.performance * shade * 100) / 100,
    lifetimeUnits: Math.round(lifetime),
    year25Units: Math.round(yearly * Math.pow(1 - d, 24)),
    co2TonnesPerYear: Math.round(((yearly * CO2_KG_PER_KWH) / 1000) * 10) / 10,
    valueYear1: i.tariff > 0 ? Math.round(Math.round(yearly) * i.tariff) : null,
  }
}

// ---------- EPC cost ----------

export type Rates = {
  panelPerWp: number
  inverterPerKw: number
  cablesProtectionPerKwp: number
  installPerKwp: number
}

export const STRUCTURE_PER_KWP = { flush: 4500, tilted: 7500, ground: 9500 } as const
export type Mount = keyof typeof STRUCTURE_PER_KWP
export const MOUNT_LABEL: Record<Mount, string> = {
  flush: 'Rooftop, flush on the roof',
  tilted: 'Flat roof, tilted frames',
  ground: 'Ground mount',
}

export type CostInput = {
  kWp: number
  mount: Mount
  marginPct: number // EPC margin on top of cost, 0 to 60
  gstPct: number // 0 to 28
  tariff: number // rupees per unit, for the payback line. 0 hides it.
  sunHours: number
  performance: number
  rates: Rates
}

export type CostLine = { item: string; amount: number }
export type CostResult = {
  lines: CostLine[]
  cost: number
  margin: number
  price: number // before GST
  gst: number
  total: number
  perWp: number // price before GST per Wp
  paybackYears: number | null
  schedule: { step: string; time: string }[]
}

export function epcCost(i: CostInput): CostResult | null {
  if (!(i.kWp > 0)) return null
  const r = Math.round
  const inverterKw = Math.max(1, Math.ceil(i.kWp / 1.15))
  const lines: CostLine[] = [
    { item: 'Solar panels', amount: r(i.kWp * 1000 * i.rates.panelPerWp) },
    { item: 'Inverter', amount: r(inverterKw * i.rates.inverterPerKw) },
    { item: 'Mounting structure', amount: r(i.kWp * STRUCTURE_PER_KWP[i.mount]) },
    { item: 'Cables, earthing and protection', amount: r(i.kWp * i.rates.cablesProtectionPerKwp) },
    { item: 'Installation and commissioning', amount: r(i.kWp * i.rates.installPerKwp) },
  ]
  const cost = lines.reduce((s, l) => s + l.amount, 0)
  const margin = r((cost * i.marginPct) / 100)
  const price = cost + margin
  const gst = r((price * i.gstPct) / 100)
  const yearlyUnits = i.kWp * 365 * i.sunHours * i.performance
  const days = Math.max(2, Math.ceil(i.kWp / 6)) // one crew of four fits about 6 kWp a day
  return {
    lines,
    cost,
    margin,
    price,
    gst,
    total: price + gst,
    perWp: Math.round((price / (i.kWp * 1000)) * 10) / 10,
    paybackYears: i.tariff > 0 ? Math.round(((price + gst) / (yearlyUnits * i.tariff)) * 10) / 10 : null,
    schedule: [
      { step: 'Site survey and design', time: '2 to 5 days' },
      { step: 'Approvals and net metering application', time: '2 to 6 weeks, set by your electricity company' },
      { step: 'Ordering and delivery of equipment', time: '1 to 3 weeks' },
      { step: 'Installation on site', time: `${days} ${days === 1 ? 'day' : 'days'} for one crew of four` },
      { step: 'Inspection and meter change', time: '1 to 4 weeks' },
    ],
  }
}
