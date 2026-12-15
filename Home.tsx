import type { ReactNode } from 'react'

import { Link } from './router'

import './Home.css'

const solutions = [
  { icon: '⌂', title: 'Home rooftops', desc: 'Fit panels on your terrace or sloped roof and see the size of system you can host.', tag: 'For homeowners', to: '/studio?site=rooftop' },
  { icon: '▦', title: 'Commercial roofs', desc: 'Plan shops, sheds, schools and factories with safe walkways around the array.', tag: 'For businesses', to: '/studio?site=commercial' },
  { icon: '☘', title: 'Farms and land', desc: 'Lay out ground-mount rows with tractor lanes so the land stays workable.', tag: 'For farmers', to: '/studio?site=farm' },
  { icon: '⚡', title: 'Solar professionals', desc: 'Browse installers, EPCs and technicians and send them your project.', tag: 'Find experts', to: '/installers' },
]

const steps = [
  { number: '01', title: 'Find', desc: 'Search your address on the satellite map. You can also upload a photo or type the size.' },
  { number: '02', title: 'Mark', desc: 'Tap the corners of the space that can hold panels.' },
  { number: '03', title: 'Preview', desc: 'See panels and structures placed for you, with the system size.' },
  { number: '04', title: 'Connect', desc: 'Share your plan with a solar professional and compare options.' },
]

function RoofIllustration({ compact = false }: { compact?: boolean }) {
  // Roof face is a trapezoid; panels are clipped to it so they always sit "on" the roof.
  const cells: ReactNode[] = []
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 8; c++) {
      cells.push(
        <rect key={`${r}-${c}`} x={118 + c * 38} y={132 + r * 26} width={35} height={22} rx={2} fill="#143b63" stroke="#cfe9ff" strokeOpacity={0.75} />,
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
          <stop offset="0" stopColor="#fff4d6" />
          <stop offset="1" stopColor="#e8f6ef" />
        </linearGradient>
        <radialGradient id="sunfill" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffd76a" />
          <stop offset="1" stopColor="#f5a524" />
        </radialGradient>
        <clipPath id="roofclip">
          <polygon points="136,206 168,128 352,128 384,206" />
        </clipPath>
      </defs>
      <rect width="520" height="380" rx="28" fill="url(#sky)" />
      <circle cx="424" cy="84" r="64" fill="#ffd76a" opacity="0.3" />
      <circle cx="424" cy="84" r="38" fill="url(#sunfill)" />
      <path d="M0 296 Q130 248 260 286 T520 266 V380 H0Z" fill="#cfe9dc" />
      <path d="M0 334 Q150 292 300 328 T520 312 V380 H0Z" fill="#b6dcc7" />
      <polygon points="116,214 150,120 370,120 404,214" fill="#dfe7ee" />
      <polygon points="136,206 168,128 352,128 384,206" fill="#e9eff5" />
      <g clipPath="url(#roofclip)">{cells}</g>
      <rect x="136" y="214" width="248" height="106" fill="#ffffff" stroke="#d5dee7" />
      <rect x="160" y="238" width="52" height="46" rx="3" fill="#cfe3f2" />
      <rect x="308" y="238" width="52" height="46" rx="3" fill="#cfe3f2" />
      <rect x="234" y="256" width="52" height="64" rx="3" fill="#16a36a" />
      <rect x="0" y="320" width="520" height="60" fill="#a9d4bd" opacity="0.55" />
    </svg>
  )
}

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow"><i className="live-dot" aria-hidden="true" /> India&apos;s solar connection platform</span>
          <h1>
            Plan your solar. <span>See it on your own roof.</span>
          </h1>
          <p className="lead">
            Find your rooftop, farm or commercial space on the satellite map and watch panels and
            structures fit into it. Then connect with trusted solar professionals.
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

        <div className="hero-visual">
          <RoofIllustration />
          <div className="floating-card" aria-hidden="true">
            <span className="floating-icon">☀</span>
            <div>
              <strong>Your roof, planned</strong>
              <small>Panels fitted for you</small>
            </div>
          </div>
        </div>
      </section>

      <section className="trust-strip" aria-label="SolarPilot community">
        <div>Built for India&apos;s solar ecosystem</div>
        <div><span>●</span> Customers</div>
        <div><span>●</span> Installers</div>
        <div><span>●</span> Technicians</div>
        <div><span>●</span> Suppliers</div>
      </section>

      <section className="section">
        <div className="section-heading">
          <span className="eyebrow">Solutions</span>
          <h2>One platform for every solar space.</h2>
          <p>Choose what you want to power and start planning in minutes.</p>
        </div>
        <div className="service-grid">
          {solutions.map((s) => (
            <article className="service-card" key={s.title}>
              <div className="service-icon" aria-hidden="true">{s.icon}</div>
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
          <span className="eyebrow eyebrow-light">Grow with SolarPilot</span>
          <h2>Are you a solar professional?</h2>
          <p>Meet customers who already have a plan, with a profile that shows your services and service area.</p>
        </div>
        <Link to="/partners" className="btn btn-light btn-lg">Join the solar network ↗</Link>
      </section>
    </>
  )
}
