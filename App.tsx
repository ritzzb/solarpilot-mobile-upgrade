import { useState } from 'react'

import InstallerMarketplace from './Components/Installermarketplace'

import './App.css'

function App() {
  const [bill, setBill] = useState('3000')
  const [location, setLocation] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [calculated, setCalculated] = useState(false)

  const monthlyBill = Math.max(0, Number(bill) || 0)
  const estimatedCapacity = Math.max(1, Math.round(monthlyBill / 1000))
  const estimatedCost = estimatedCapacity * 55000
  const annualSavings = Math.round(monthlyBill * 12 * 0.75)

  const services = [
    { icon: '⌂', title: 'Residential Solar', desc: 'Power your home with clean, affordable solar energy.', tag: 'For homeowners' },
    { icon: '▦', title: 'Commercial Solar', desc: 'Reduce electricity costs for your business.', tag: 'For businesses' },
    { icon: '☀', title: 'Agricultural Solar', desc: 'Explore solar solutions for farms and irrigation.', tag: 'For farmers' },
    { icon: '⚡', title: 'Solar Professionals', desc: 'Find installers, EPCs and solar technicians.', tag: 'Find experts' },
  ]

  const steps = [
    { number: '01', title: 'Explore', desc: 'Discover solar solutions and trusted professionals.' },
    { number: '02', title: 'Connect', desc: 'Submit your requirement and connect with installers.' },
    { number: '03', title: 'Compare', desc: 'Review quotations and understand your options.' },
    { number: '04', title: 'Go Solar', desc: 'Choose your professional and move forward.' },
  ]

  return (
    <div className="app">
      <header className="navbar">
        <a className="brand" href="#home" aria-label="SolarPilot home">
          <span className="brand-icon">☀</span>
          <span>Solar<span className="brand-green">Pilot</span></span>
        </a>

        <button
          className="menu-toggle"
          type="button"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? '✕' : '☰'}
        </button>

        <nav className={menuOpen ? 'nav-links open' : 'nav-links'}>
          <a href="#solutions" onClick={() => setMenuOpen(false)}>Solutions</a>
          <a href="#installers" onClick={() => setMenuOpen(false)}>Find Installers</a>
          <a href="#calculator" onClick={() => setMenuOpen(false)}>Calculator</a>
          <a href="#partners" onClick={() => setMenuOpen(false)}>For Partners</a>
          <a
            href="mailto:hello@solarpilot.in"
            className="login-link"
            onClick={() => setMenuOpen(false)}
          >
            Contact
          </a>
          <a href="#calculator" className="nav-cta" onClick={() => setMenuOpen(false)}>Get Started ↗</a>
        </nav>
      </header>

      <main>
        <section className="hero" id="home">
          <div className="hero-content">
            <div className="eyebrow">
              <span className="live-dot"></span>
              INDIA'S SOLAR CONNECTION PLATFORM
            </div>

            <h1>
              Your Solar Journey
              <span> Starts Here.</span>
            </h1>

            <p className="hero-description">
              Discover trusted solar professionals, explore energy solutions
              and make smarter solar decisions with SolarPilot.
            </p>

            <div className="hero-actions">
              <a href="#solutions" className="btn btn-primary">
                Explore Solar Solutions ↗
              </a>
              <a href="#partners" className="btn btn-outline">
                Become a Partner
              </a>
            </div>

            <div className="hero-note">
              <span>✓</span> Discover professionals
              <span>✓</span> Compare options
              <span>✓</span> Make informed decisions
            </div>
          </div>


          <div className="hero-visual">
            <div className="solar-art">
              <div className="sun"></div>
              <div className="sun-glow"></div>
              <div className="house">
                <div className="roof"></div>
                <div className="house-body">
                  <div className="solar-panel">
                    <i></i><i></i><i></i>
                    <i></i><i></i><i></i>
                  </div>
                  <div className="window"></div>
                  <div className="door"></div>
                </div>
              </div>
              <div className="hill hill-one"></div>
              <div className="hill hill-two"></div>
              <div className="floating-card">
                <span className="floating-icon">↗</span>
                <div>
                  <strong>Go Solar</strong>
                  <small>A smarter energy future</small>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="trust-strip" aria-label="SolarPilot community">
          <div>Built for India's solar ecosystem</div>
          <div><span>●</span> Customers</div>
          <div><span>●</span> Installers</div>
          <div><span>●</span> Technicians</div>
          <div><span>●</span> Suppliers</div>
        </section>

        <InstallerMarketplace />

        <section className="section solutions-section" id="solutions">
          <div className="section-heading">
            <span className="eyebrow">EXPLORE THE POSSIBILITIES</span>
            <h2>One platform. Every solar solution.</h2>
            <p>Find the right solar connection for your needs.</p>
          </div>

          <div className="service-grid">
            {services.map((service) => (
              <article className="service-card" key={service.title}>
                <div className="service-icon">{service.icon}</div>
                <span className="service-tag">{service.tag}</span>
                <h3>{service.title}</h3>
                <p>{service.desc}</p>
                <a href="#calculator">Explore more ↗</a>
              </article>
            ))}
          </div>
        </section>

        <section className="calculator-section" id="calculator">
          <div className="calculator-info">
            <span className="eyebrow">SMART SOLAR PLANNING</span>
            <h2>Discover your solar potential.</h2>
            <p>
              Start with your monthly electricity bill and get an
              illustrative solar planning estimate.
            </p>
            <div className="calculator-benefit">✓ Simple planning experience</div>
            <div className="calculator-benefit">✓ Understand potential savings</div>
            <div className="calculator-benefit">✓ Connect with solar professionals</div>
          </div>

          <div className="calculator-card">
            <h3>Solar Savings Calculator</h3>
            <p className="calculator-subtitle">Enter your basic details</p>

            <label htmlFor="bill">Monthly electricity bill (₹)</label>
            <input
              id="bill"
              type="number"
              min="0"
              value={bill}
              onChange={(e) => {
                setBill(e.target.value)
                setCalculated(false)
              }}
              placeholder="e.g. 3000"
            />

            <label htmlFor="location">Your city or location</label>
            <input
              id="location"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Chhatrapati Sambhajinagar"
            />

            <button
              className="btn btn-primary calculate-button"
              onClick={() => setCalculated(true)}
            >
              Calculate My Solar Potential ↗
            </button>

            {calculated && (
              <div className="estimate-result">
                <span className="estimate-label">Illustrative planning estimate</span>
                <div className="estimate-row">
                  <span>Possible system size</span>
                  <strong>{estimatedCapacity} kW</strong>
                </div>
                <div className="estimate-row">
                  <span>Indicative installation budget</span>
                  <strong>₹{estimatedCost.toLocaleString('en-IN')}</strong>
                </div>
                <div className="estimate-row">
                  <span>Potential annual savings</span>
                  <strong>₹{annualSavings.toLocaleString('en-IN')}</strong>
                </div>
                <small>
                  {location ? `Location: ${location}. ` : ''}
                  Simplified demonstration only. Actual system size, price
                  and savings require a proper site and tariff assessment.
                </small>
              </div>
            )}

            <small className="calculator-disclaimer">
              Estimates are illustrative, not a quotation or guaranteed savings.
            </small>
          </div>
        </section>

        <section className="how-section">
          <div className="section-heading">
            <span className="eyebrow">HOW SOLARPILOT WORKS</span>
            <h2>Your journey, made simpler.</h2>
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

        <section className="partner-section" id="partners">
          <div>
            <span className="eyebrow">GROW WITH SOLARPILOT</span>
            <h2>Are you a solar professional?</h2>
            <p>
              Build your visibility, connect with potential customers and
              grow your solar business through one platform.
            </p>
          </div>
          <a href="mailto:hello@solarpilot.in?subject=SolarPilot%20Partner%20Enquiry" className="btn partner-btn">
            Join the Solar Network ↗
          </a>
        </section>
      </main>

      <footer className="footer">
        <div className="footer-main">
          <div className="footer-brand">
            <a className="brand footer-logo" href="#home">
              <span className="brand-icon">☀</span>
              <span>Solar<span className="brand-green">Pilot</span></span>
            </a>
            <p>Powering India's Solar Connections.</p>
          </div>
          <div>
            <strong>Platform</strong>
            <a href="#solutions">Solutions</a>
            <a href="#installers">Find Installers</a>
            <a href="#calculator">Solar Calculator</a>
          </div>
          <div>
            <strong>Partners</strong>
            <a href="#partners">Become a Partner</a>
            <a href="#partners">For Professionals</a>
          </div>
          <div>
            <strong>Contact</strong>
            <a href="mailto:hello@solarpilot.in">Email Us</a>
            <a href="#home">Back to Top ↑</a>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} SolarPilot. All rights reserved.</span>
          <span>Built for a brighter energy future.</span>
        </div>
      </footer>

      <nav className="mobile-bottom-nav" aria-label="Quick navigation">
        <a href="#home">
          <span aria-hidden="true">⌂</span>
          <small>Home</small>
        </a>
        <a href="#installers">
          <span aria-hidden="true">⌕</span>
          <small>Explore</small>
        </a>
        <a href="#calculator">
          <span aria-hidden="true">▦</span>
          <small>Calculator</small>
        </a>
        <a href="#partners">
          <span aria-hidden="true">＋</span>
          <small>Partner</small>
        </a>
      </nav>
    </div>
  )
}

export default App
