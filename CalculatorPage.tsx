import { useState } from 'react'

import Art, { type ArtKind } from './art/Art'
import BillEstimate from './calculators/BillEstimate'
import CostTool from './calculators/CostTool'
import PowerTool from './calculators/PowerTool'
import SizeTool from './calculators/SizeTool'
import './calculators/calculators.css'
import { Link, useRoute } from './router'
import SchemeUpdates from './SchemeUpdates'

const tools = [
  { id: 'bill', label: 'Bill estimate', title: 'Discover your solar potential.', text: 'Start with your monthly electricity bill and get an illustrative planning estimate.' },
  { id: 'size', label: 'System size', title: 'How big a system do you need?', text: 'Use your units or bill, and your roof space, to find a system size and panel count.' },
  { id: 'power', label: 'System power', title: 'How much power will it make?', text: 'See daily, monthly and yearly units for a system, with shade and panel fade included.' },
  { id: 'cost', label: 'EPC cost', title: 'What will the project cost?', text: 'Build up the cost, add your margin and GST, and see the price, payback and a timeline.' },
] as const

const PICTURES: Partial<Record<(typeof tools)[number]['id'], { file: string; alt: string }>> = {
  bill: { file: 'calc-bill', alt: 'Example result card: monthly savings, current bill and new solar bill' },
  size: { file: 'calc-size', alt: 'Example result card: recommended system size, panel count and roof area' },
  cost: { file: 'calc-cost', alt: 'Example result card: project cost, PM Surya Ghar subsidy, net cost and payback' },
  power: { file: 'calc-power', alt: 'Example result card: daily power output with a sunlight curve' },
}

// Example result card beside the heading. If the file is missing, the drawn illustration shows instead.
function ToolPicture({ id, art }: { id: (typeof tools)[number]['id']; art: ArtKind }) {
  const [failed, setFailed] = useState<string[]>([])
  const pic = PICTURES[id]
  if (!pic || failed.includes(id)) return <Art kind={art} />
  return <img className="photo calc-photo" src={`${import.meta.env.BASE_URL}images/${pic.file}.jpg`} alt={pic.alt} width={1000} height={750} decoding="async" onError={() => setFailed((f) => [...f, id])} />
}

export default function CalculatorPage() {
  const { params } = useRoute()
  const current = tools.find((t) => t.id === params.get('tool')) ?? tools[0]

  return (
    <div className="page">
      <div className="head-with-art">
        <header className="page-head">
          <span className="eyebrow">Solar calculators</span>
          <h1>{current.title}</h1>
          <p>{current.text}</p>
        </header>
        <ToolPicture id={current.id} art={({ bill: 'bill', size: 'size', power: 'power', cost: 'cost' } as const)[current.id]} />
      </div>

      <nav className="calc-tabs" aria-label="Calculators">
        {tools.map((t) => (
          <Link key={t.id} to={t.id === 'bill' ? '/calculator' : `/calculator?tool=${t.id}`} aria-current={t.id === current.id ? 'page' : undefined}>
            {t.label}
          </Link>
        ))}
      </nav>

      {current.id === 'bill' && <BillEstimate />}
      {current.id === 'size' && <SizeTool />}
      {current.id === 'power' && <PowerTool />}
      {current.id === 'cost' && <CostTool />}

      <p className="calc-disclaimer">
        These calculators give planning estimates from simple assumptions. They are not a quotation, a design or a promise of savings.
        A qualified installer should check your roof, wiring and local rules.
      </p>

      <SchemeUpdates />
    </div>
  )
}
