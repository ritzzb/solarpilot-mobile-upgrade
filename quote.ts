// Indicative quote and parts list for a Studio layout. Pure maths, no UI.
//
// IMPORTANT: every rate below is an ASSUMPTION used to give a rough budget. It is not a
// market price list. Replace the numbers with your own supplier or installer prices.
// Amounts are in rupees and exclude GST, subsidies and site-specific civil work.

import type { StructureEstimate } from './layout'

export const RATES = {
  panelPerWp: 22, // rupees per watt-peak of panel
  inverterPerKw: 8000, // rupees per kW of inverter
  railPerM: 650, // rupees per metre of mounting rail
  supportEach: 600, // rupees per roof hook, frame leg or pile
  clampEach: 60, // rupees per panel clamp
  cablesProtectionPerKwp: 6000, // DC/AC cables, earthing, lightning and surge protection
  installPerKwp: 5000, // labour, testing and commissioning
  marginPct: 15, // installer margin, paperwork and contingency
  rangePct: 15, // shown as total minus/plus this much
}

export type QuoteInput = {
  kWp: number
  panelCount: number
  panelWatts: number
  structure: StructureEstimate
}

export type QuoteLine = { item: string; detail: string; qty: number; unit: string; amount: number }
export type Quote = { lines: QuoteLine[]; subtotal: number; total: number; low: number; high: number; inverterKw: number }

const ok = (n: number) => Number.isFinite(n) && n > 0

export function buildQuote(input: QuoteInput): Quote | null {
  const { kWp, panelCount, panelWatts, structure } = input
  if (!ok(kWp) || !ok(panelCount) || !ok(panelWatts)) return null

  const inverterKw = Math.max(1, Math.ceil(kWp / 1.15))
  const r = (n: number) => Math.round(n)

  const lines: QuoteLine[] = [
    { item: 'Solar panels', detail: `${panelWatts} W each`, qty: panelCount, unit: 'panels', amount: r(panelCount * panelWatts * RATES.panelPerWp) },
    { item: 'Inverter', detail: 'Sized to about 85% of the panel total', qty: inverterKw, unit: 'kW', amount: r(inverterKw * RATES.inverterPerKw) },
    { item: 'Mounting rail', detail: structure.kind, qty: structure.railMetres, unit: 'm', amount: r(structure.railMetres * RATES.railPerM) },
    { item: structure.supportLabel, detail: 'Holds the rails or frames', qty: structure.supports, unit: 'pcs', amount: r(structure.supports * RATES.supportEach) },
    { item: 'Panel clamps', detail: 'End and mid clamps', qty: structure.clamps, unit: 'pcs', amount: r(structure.clamps * RATES.clampEach) },
    { item: 'Cables, earthing and protection', detail: 'DC and AC wiring, surge and lightning protection', qty: r(kWp * 100) / 100, unit: 'kWp', amount: r(kWp * RATES.cablesProtectionPerKwp) },
    { item: 'Installation and commissioning', detail: 'Labour, testing, handover', qty: r(kWp * 100) / 100, unit: 'kWp', amount: r(kWp * RATES.installPerKwp) },
  ]

  const subtotal = lines.reduce((sum, l) => sum + l.amount, 0)
  const margin = r((subtotal * RATES.marginPct) / 100)
  lines.push({ item: 'Margin, paperwork and contingency', detail: `${RATES.marginPct}% of the lines above`, qty: 1, unit: 'lot', amount: margin })

  const total = subtotal + margin
  const spread = (total * RATES.rangePct) / 100
  return { lines, subtotal, total, low: r(total - spread), high: r(total + spread), inverterKw }
}

/** Rupees in Indian digit grouping, e.g. 12,34,567. */
export function rupees(n: number) {
  return '₹' + Math.round(n).toLocaleString('en-IN')
}
