import { useState, type ReactNode } from 'react'

import { type ArtKind } from './art/Art'
import Photo from './art/Photo'
import { Link } from './router'

import './Home.css'

const solutions: { icon: string; title: string; desc: string; tag: string; to: string; art: ArtKind }[] = [
  { icon: '⌂', title: 'Home rooftops', desc: 'Fit panels on your terrace or sloped roof and see the size of system you can host.', tag: 'For homeowners', to: '/studio?site=rooftop', art: 'rooftop' },
  { icon: '▦', title: 'Commercial roofs', desc: 'Plan shops, sheds, schools and factories with safe walkways around the array.', tag: 'For businesses', to: '/studio?site=commercial', art: 'commercial' },
  { icon: '☘', title: 'Farms and land', desc: 'Lay out ground-mount rows with tractor lanes so the land stays workable.', tag: 'For farmers', to: '/studio?site=farm', art: 'farm' },
  { icon: '⚡', title: 'Solar professionals', desc: 'Browse installers, EPCs and technicians and send them your project.', tag: 'Find experts', to: '/installers', art: 'installer' },
]

const steps = [
  { number: '01', title: 'Find', desc: 'Search your address on the satellite map. You can also upload a photo of your roof.' },
  { number: '02', title: 'Mark', desc: 'Tap the corners of the space that can hold panels.' },
  { number: '03', title: 'Preview', desc: 'See panels and structures placed for you, with the system size.' },
  { number: '04', title: 'Connect', desc: 'Share your plan with a solar professional and compare options.' },
]

const studioFlow = [
  {
    number: '01',
    title: 'Find your roof on the map',
    desc: 'Search your address and zoom in on the satellite image. No ladder, no site visit. If your area looks blurry, upload your own top-down photo instead.',
    art: 'map',
  },
  {
    number: '02',
    title: 'Trace the roof outline',
    desc: 'Tap each corner of the roof. Drag a dot to fix it. Then pick how many storeys the building has, so the 3D model gets the right height.',
    art: 'outline',
  },
  {
    number: '03',
    title: 'Mark what is in the way',
    desc: 'Draw a shape around the water tank, the stair room or any spot that must stay free. Panels keep a gap from it, and you set the gap.',
    art: 'obstacle',
  },
  {
    number: '04',
    title: 'Fine-tune panels, then walk around it in 3D',
    desc: 'Tap a panel to remove it, tap an empty spot to add one, drag the ones you added. Switch to 3D to see your building with the panels on top, and slide the sun from morning to evening.',
    art: 'panels',
  },
  {
    number: '05',
    title: 'Take the numbers with you',
    desc: 'See panel count, system size and yearly units, plus an indicative quote with a parts list. Download the plan, print it, save it to your profile or share it with an installer.',
    art: 'quote',
  },
] as const

type Art = (typeof studioFlow)[number]['art']

const FLOW_IMAGES: Partial<Record<Art, { file: string; alt: string }>> = {
  map: { file: 'flow1', alt: 'Example: searching an address on the satellite map and finding the roof' },
  outline: { file: 'flow2', alt: 'Example: tracing the roof outline with numbered corner dots' },
  obstacle: { file: 'flow3', alt: 'Example: a chimney marked as an obstacle with a keep-out gap around it' },
  panels: { file: 'flow4', alt: 'Example: solar panels on a sloped roof in the 3D view with a sun slider' },
  quote: { file: 'flow5', alt: 'Example: an indicative quote with system size, yearly units and a parts list' },
}

// Example picture for a step. If the file is missing, the drawn illustration shows instead.
function StepPicture({ kind }: { kind: Art }) {
  const [failed, setFailed] = useState(false)
  const img = FLOW_IMAGES[kind]
  if (!img || failed) return <StepArt kind={kind} />
  return <img className="flow-art flow-photo" src={`${import.meta.env.BASE_URL}images/${img.file}.jpg`} alt={img.alt} width={1200} height={750} loading="lazy" decoding="async" onError={() => setFailed(true)} />
}

function HeroVisual() {
  const [failed, setFailed] = useState(false)
  if (!failed)
    return (
      <div className="hero-visual">
        <img className="illus hero-photo" src={`${import.meta.env.BASE_URL}images/hero.jpg`} alt="Example: a home with solar panels fitted on a sloped roof, with the system size shown" width={1200} height={675} decoding="async" onError={() => setFailed(true)} />
      </div>
    )
  return (
    <div className="hero-visual">
      <RoofIllustration />
      <div className="floating-card" aria-hidden="true">
        <div>
          <strong>Your roof, planned</strong>
          <small>Panels fitted for you</small>
        </div>
      </div>
    </div>
  )
}

function StepArt({ kind }: { kind: Art }) {
  const panels: ReactNode[] = []
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 5; c++) {
      const skip = kind === 'obstacle' && r === 1 && c >= 2 && c <= 3
      if (!skip) panels.push(<rect key={`${r}${c}`} x={62 + c * 34} y={62 + r * 24} width={30} height={20} rx={2} fill="#0b3c6f" stroke="#cfe9ff" strokeOpacity={0.7} />)
    }
  }
  return (
    <svg className="flow-art" viewBox="0 0 280 180" role="img" aria-label={`Illustration for step: ${kind}`}>
      <rect width="280" height="180" rx="18" fill={kind === 'map' || kind === 'outline' ? '#9db98a' : '#eaf0f8'} />
      {kind === 'map' && (
        <>
          <path d="M0 120 Q70 90 140 112 T280 96" stroke="#c9d8b8" strokeWidth="14" fill="none" />
          <rect x="96" y="66" width="62" height="44" fill="#d9d4c8" />
          <rect x="20" y="16" width="170" height="30" rx="8" fill="#fff" />
          <rect x="30" y="26" width="90" height="10" rx="5" fill="#d5dee7" />
          <rect x="196" y="16" width="64" height="30" rx="8" fill="#0b3c6f" />
        </>
      )}
      {kind === 'outline' && (
        <>
          <rect x="96" y="66" width="86" height="54" fill="#d9d4c8" />
          <polygon points="60,50 220,50 220,130 60,130" fill="#0b3c6f" fillOpacity="0.15" stroke="#0b3c6f" strokeWidth="3" strokeDasharray="8 6" />
          {[[60, 50], [220, 50], [220, 130], [60, 130]].map(([x, y], i) => (
            <g key={i}>
              <circle cx={x} cy={y} r="12" fill="#0b3c6f" stroke="#fff" strokeWidth="2" />
              <text x={x} y={y + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff">{i + 1}</text>
            </g>
          ))}
        </>
      )}
      {(kind === 'obstacle' || kind === 'panels') && (
        <>
          <polygon points="46,44 234,44 234,142 46,142" fill="#f3f6f9" stroke="#0b3c6f" strokeWidth="2" strokeDasharray="8 6" />
          {panels}
          {kind === 'obstacle' && (
            <polygon points="126,84 198,84 198,108 126,108" fill="#d92d20" fillOpacity="0.35" stroke="#d92d20" strokeWidth="2" />
          )}
          {kind === 'panels' && (
            <>
              <rect x="62" y="134" width="30" height="20" rx="2" fill="#2a6fbd" stroke="#ffd166" strokeWidth="2" />
              <rect x="164" y="86" width="30" height="20" rx="2" fill="none" stroke="#fff" strokeDasharray="3 3" />
              <circle cx="232" cy="26" r="14" fill="#ffd76a" />
            </>
          )}
        </>
      )}
      {kind === 'quote' && (
        <>
          <rect x="52" y="20" width="176" height="140" rx="12" fill="#fff" stroke="#d5dee7" />
          <text x="68" y="46" fontSize="12" fontWeight="700" fill="#0f2438">Indicative quote</text>
          <text x="68" y="78" fontSize="22" fontWeight="700" fill="#0b3c6f">10.5 kWp</text>
          {[96, 112, 128].map((y) => (
            <g key={y}>
              <rect x="68" y={y} width="86" height="7" rx="3" fill="#d5dee7" />
              <rect x="174" y={y} width="40" height="7" rx="3" fill="#e3e9ef" />
            </g>
          ))}
        </>
      )}
    </svg>
  )
}

function RoofIllustration({ compact = false }: { compact?: boolean }) {
  // Roof face is a trapezoid; panels are clipped to it so they always sit "on" the roof.
  const cells: ReactNode[] = []
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 8; c++) {
      cells.push(
        <rect key={`${r}-${c}`} x={118 + c * 38} y={132 + r * 26} width={35} height={22} rx={2} fill="#0b3c6f" stroke="#cfe9ff" strokeOpacity={0.75} />,
      )
    }
  }
  return (
    <svg
      className={compact ? 'illus illus-compact' : 'illus'}
      viewBox="0 0 520 380"
      role="img"
      aria-label="Illustration of solar panels fitted on a rooftop"
    >
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff1e2" />
          <stop offset="1" stopColor="#eaf0f8" />
        </linearGradient>
        <radialGradient id="sunfill" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffd76a" />
          <stop offset="1" stopColor="#f58220" />
        </radialGradient>
        <clipPath id="roofclip">
          <polygon points="136,206 168,128 352,128 384,206" />
        </clipPath>
      </defs>
      <rect width="520" height="380" rx="28" fill="url(#sky)" />
      <circle cx="424" cy="84" r="64" fill="#ffd76a" opacity="0.3" />
      <circle cx="424" cy="84" r="38" fill="url(#sunfill)" />
      <path d="M0 296 Q130 248 260 286 T520 266 V380 H0Z" fill="#dbe5f2" />
      <path d="M0 334 Q150 292 300 328 T520 312 V380 H0Z" fill="#c3d3e8" />
      <polygon points="116,214 150,120 370,120 404,214" fill="#dfe7ee" />
      <polygon points="136,206 168,128 352,128 384,206" fill="#e9eff5" />
      <g clipPath="url(#roofclip)">{cells}</g>
      <rect x="136" y="214" width="248" height="106" fill="#ffffff" stroke="#d5dee7" />
      <rect x="160" y="238" width="52" height="46" rx="3" fill="#cfe3f2" />
      <rect x="308" y="238" width="52" height="46" rx="3" fill="#cfe3f2" />
      <rect x="234" y="256" width="52" height="64" rx="3" fill="#0b3c6f" />
      <rect x="0" y="320" width="520" height="60" fill="#b9cbe3" opacity="0.55" />
    </svg>
  )
}

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">SolarPilot AI · Made for India</span>
          <h1>
            The Intelligence <span>Behind Solar.</span>
          </h1>
          <p className="hero-motto">Discover. Compare. Connect. Grow.</p>
          <p className="lead">
            Find your rooftop, farm or commercial space on the satellite map, see panels fitted
            into it, then take your plan to a solar professional.
          </p>
          <div className="hero-actions">
            <Link to="/studio" className="btn btn-primary btn-lg">Try the Design Studio ↗</Link>
            <Link to="/installers" className="btn btn-outline btn-lg">Find installers</Link>
          </div>
          <ul className="hero-points">
            <li>Free to use</li>
            <li>Your layout stays on your device</li>
            <li>No sign-up needed</li>
          </ul>
        </div>

        <HeroVisual />
      </section>

      <nav className="journeys" aria-label="Choose your journey">
        <div className="journey">
          <h2>I want solar</h2>
          <p>For homes, businesses and farms.</p>
          <Link to="/calculator">Estimate your savings</Link>
          <Link to="/studio">Design your layout</Link>
          <Link to="/installers">Find installers</Link>
        </div>
        <div className="journey journey-partner">
          <h2>I work in solar</h2>
          <p>For installers, contractors, technicians and suppliers.</p>
          <Link to="/partners">See how partnering works</Link>
          <Link to="/vendor">Sign up your business</Link>
        </div>
      </nav>

      <section className="section">
        <div className="section-heading">
          <span className="eyebrow">Solutions</span>
          <h2>One platform for every solar space.</h2>
          <p>Choose what you want to power and start planning in minutes.</p>
        </div>
        <div className="service-grid">
          {solutions.map((s) => (
            <article className="service-card" key={s.title}>
              <Photo name={s.art as 'rooftop' | 'commercial' | 'farm' | 'installer'} art={s.art} alt={`${s.title}: solar panels installed`} className="service-art" />
              <span className="service-tag">{s.tag}</span>
              <h3>{s.title}</h3>
              <p>{s.desc}</p>
              <Link to={s.to}>Start planning ↗</Link>
            </article>
          ))}
        </div>
      </section>

      <section className="section studio-teaser">
        <div className="teaser-visual">
          <RoofIllustration compact />
        </div>
        <div className="teaser-copy">
          <span className="eyebrow">Design Studio</span>
          <h2>From map to panel layout in a minute.</h2>
          <p>
            Mark your roof or field and SolarPilot places panels, spaces the rows so they do not
            shade each other, and lists the structure you would need.
          </p>
          <ul className="tick-list">
            <li>Works for rooftops, commercial roofs and farm land</li>
            <li>Flush rails, tilted frames or ground-mount layouts</li>
            <li>Tractor lanes for farms, safe walkways for roofs</li>
            <li>Download the plan and share it with installers</li>
          </ul>
          <Link to="/studio" className="btn btn-primary">Open Design Studio ↗</Link>
        </div>
      </section>

      <section className="section flow-section" aria-labelledby="flow-title">
        <div className="section-heading">
          <span className="eyebrow">Inside the Design Studio</span>
          <h2 id="flow-title">How a solar layout gets made, step by step.</h2>
          <p>Everything happens on your phone or computer. Your drawing stays on your device until you choose to save or share it.</p>
        </div>
        <ol className="flow-list">
          {studioFlow.map((step) => (
            <li className="flow-item" key={step.number}>
              <StepPicture kind={step.art} />
              <div className="flow-copy">
                <span className="flow-num">{step.number}</span>
                <h3>{step.title}</h3>
                <p>{step.desc}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="flow-note">The 3D view shows a flat terrace or a two-sided sloped roof. Output figures are indicative. An installer checks the real roof before any work.</p>
        <Link to="/studio" className="btn btn-primary">Try it on your roof ↗</Link>
      </section>

      <section className="section how-section">
        <div className="section-heading">
          <span className="eyebrow">How it works</span>
          <h2>Four steps from roof to installer.</h2>
        </div>
        <div className="steps-grid">
          {steps.map((step) => (
            <div className="step-card" key={step.number}>
              <span>{step.number}</span>
              <h3>{step.title}</h3>
              <p>{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="cta-band">
        <div>
          <span className="eyebrow eyebrow-light">Grow with SolarPilot AI</span>
          <h2>Are you a solar professional?</h2>
          <p>Meet customers who already have a plan, with a profile that shows your services and service area.</p>
        </div>
        <Link to="/partners" className="btn btn-light btn-lg">Join the solar network ↗</Link>
      </section>
    </>
  )
}
