import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'

import './App.css'

import Logo from './brand/Logo'

import { AuthProvider, useAuth } from './auth'
import CalculatorPage from './CalculatorPage'
import Home from './Home'
import InstallerMarketplace from './Installermarketplace'
import Login from './Login'
import Partners from './Partners'
import Profile from './Profile'
import VendorPage from './VendorPage'
import { Link, useRoute } from './router'
import StudioPage from './studio/StudioPage'

type Page = { title: string; element: ReactNode }

const pages: Record<string, Page> = {
  '/': { title: 'SolarPilot AI | The Intelligence Behind Solar', element: <Home /> },
  '/installers': { title: 'Find solar installers | SolarPilot AI', element: <InstallerMarketplace /> },
  '/studio': { title: 'Design Studio | SolarPilot AI', element: <StudioPage /> },
  '/calculator': { title: 'Solar calculator | SolarPilot AI', element: <CalculatorPage /> },
  '/partners': { title: 'For partners | SolarPilot AI', element: <Partners /> },
  '/vendor': { title: 'Partner profile | SolarPilot AI', element: <VendorPage /> },
  '/login': { title: 'Sign in | SolarPilot AI', element: <Login /> },
  '/profile': { title: 'Your profile | SolarPilot AI', element: <Profile /> },
}

const navItems = [
  { to: '/installers', label: 'Find Installers' },
  { to: '/studio', label: 'Design Studio' },
  { to: '/calculator', label: 'Calculator' },
  { to: '/partners', label: 'For Partners' },
]

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  )
}

function NotFound() {
  return (
    <div className="page">
      <div className="card empty-state">
        <div className="empty-icon" aria-hidden="true">?</div>
        <h1>Page not found</h1>
        <p>That page does not exist. Let&apos;s get you back to the sun.</p>
        <Link to="/" className="btn btn-primary">Go home</Link>
      </div>
    </div>
  )
}

function Shell() {
  const route = useRoute()
  const { user } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const mainRef = useRef<HTMLElement | null>(null)

  const page = pages[route.path]

  useEffect(() => {
    setMenuOpen(false)
    window.scrollTo(0, 0)
    document.title = page ? page.title : 'Page not found | SolarPilot AI'
    mainRef.current?.focus({ preventScroll: true })
  }, [route.path, page])

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

  const here = (to: string) => (route.path === to ? 'page' : undefined)
  const initial = (user?.profile.fullName || user?.email || 'U').charAt(0).toUpperCase()

  return (
    <div className="app">
      <a className="skip-link" href="#main" onClick={(e) => { e.preventDefault(); mainRef.current?.focus() }}>
        Skip to content
      </a>

      <header className="navbar">
        <Link className="brand" to="/" aria-label="SolarPilot AI home">
          <Logo />
        </Link>

        <nav className={menuOpen ? 'nav-links open' : 'nav-links'} aria-label="Main">
          {navItems.map((n) => (
            <Link key={n.to} to={n.to} aria-current={here(n.to)}>{n.label}</Link>
          ))}
          <div className="nav-account">
            {user ? (
              <Link to="/profile" className="nav-profile" aria-current={here('/profile')}>
                <span className="avatar avatar-sm" aria-hidden="true">{initial}</span> My profile
              </Link>
            ) : (
              <Link to="/login" aria-current={here('/login')}>Sign in</Link>
            )}
            <Link to="/studio" className="nav-cta">Try Studio ↗</Link>
          </div>
        </nav>

        <button
          className="menu-toggle"
          type="button"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? '✕' : '☰'}
        </button>
      </header>

      <main id="main" ref={mainRef} tabIndex={-1}>
        {/* key on path + query so a new link (e.g. /studio?site=farm) starts a fresh page */}
        <Fragment key={`${route.path}?${route.params.toString()}`}>
          {page ? page.element : <NotFound />}
        </Fragment>
      </main>

      <footer className="footer">
        <div className="footer-main">
          <div className="footer-brand">
            <Link className="brand footer-logo" to="/">
              <Logo className="on-navy" />
            </Link>
            <p className="footer-tagline">The Intelligence Behind Solar.</p>
            <p>Discover. Compare. Connect. Grow.</p>
          </div>
          <div>
            <strong>Platform</strong>
            <Link to="/studio">Design Studio</Link>
            <Link to="/installers">Find Installers</Link>
            <Link to="/calculator">Solar Calculator</Link>
          </div>
          <div>
            <strong>Partners</strong>
            <Link to="/vendor">Partner sign-up</Link>
            <Link to="/partners">Become a Partner</Link>
          </div>
          <div>
            <strong>Account</strong>
            <Link to={user ? '/profile' : '/login'}>{user ? 'My profile' : 'Sign in'}</Link>
            <a href="mailto:hello@solarpilot.in">Email us</a>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} SolarPilot AI. All rights reserved.</span>
          <span>Layouts and estimates are indicative, not a quotation.</span>
        </div>
      </footer>

      <nav className="mobile-bottom-nav" aria-label="Quick navigation">
        <Link to="/" aria-current={here('/')}><Icon d="M3 11l9-8 9 8M5 10v10h14V10" /><small>Home</small></Link>
        <Link to="/installers" aria-current={here('/installers')}><Icon d="M10.5 4a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM15.5 15.5L21 21" /><small>Installers</small></Link>
        <Link to="/studio" aria-current={here('/studio')}><Icon d="M4 4h16v16H4zM4 12h16M12 4v16" /><small>Studio</small></Link>
        <Link to="/calculator" aria-current={here('/calculator')}><Icon d="M6 3h12v18H6zM9 7h6M9 12h.01M15 12h.01M9 16h.01M15 16h.01" /><small>Calculator</small></Link>
        <Link to={user ? '/profile' : '/login'} aria-current={here(user ? '/profile' : '/login')}><Icon d="M12 4a4 4 0 100 8 4 4 0 000-8zM4 21c1-4 4-6 8-6s7 2 8 6" /><small>{user ? 'Profile' : 'Sign in'}</small></Link>
      </nav>
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <Shell />
    </AuthProvider>
  )
}
