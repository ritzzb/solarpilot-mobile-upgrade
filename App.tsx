import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'

import './App.css'

import { AuthProvider, useAuth } from './auth'
import CalculatorPage from './CalculatorPage'
import Home from './Home'
import InstallerMarketplace from './Installermarketplace'
import Login from './Login'
import Partners from './Partners'
import Profile from './Profile'
import VendorPage from './VendorPage'
import { Link, navigate, useRoute } from './router'
import StudioPage from './studio/StudioPage'
import { fromBadLink } from './supabase'

type Page = { title: string; element: ReactNode }

const pages: Record<string, Page> = {
  '/': { title: 'SolarPilot | Plan solar on your roof or farm', element: <Home /> },
  '/installers': { title: 'Find solar installers | SolarPilot', element: <InstallerMarketplace /> },
  '/studio': { title: 'Design Studio | SolarPilot', element: <StudioPage /> },
  '/calculator': { title: 'Solar calculator | SolarPilot', element: <CalculatorPage /> },
  '/partners': { title: 'For partners | SolarPilot', element: <Partners /> },
  '/vendor': { title: 'Partner profile | SolarPilot', element: <VendorPage /> },
  '/login': { title: 'Sign in | SolarPilot', element: <Login /> },
  '/profile': { title: 'Your profile | SolarPilot', element: <Profile /> },
}

const navItems = [
  { to: '/installers', label: 'Find Installers' },
  { to: '/studio', label: 'Design Studio' },
  { to: '/calculator', label: 'Calculator' },
  { to: '/partners', label: 'For Partners' },
]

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
  const { user, recovery } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const mainRef = useRef<HTMLElement | null>(null)

  const page = pages[route.path]

  useEffect(() => {
    setMenuOpen(false)
    window.scrollTo(0, 0)
    document.title = page ? page.title : 'Page not found | SolarPilot'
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

  // password reset links and expired links land on the sign-in page
  const needsPassword = recovery && !!user
  useEffect(() => {
    if (needsPassword || fromBadLink) navigate('/login')
  }, [needsPassword])

  const here = (to: string) => (route.path === to ? 'page' : undefined)
  const initial = (user?.profile.fullName || user?.email || 'U').charAt(0).toUpperCase()

  return (
    <div className="app">
      <a className="skip-link" href="#main" onClick={(e) => { e.preventDefault(); mainRef.current?.focus() }}>
        Skip to content
      </a>

      <header className="navbar">
        <Link className="brand" to="/" aria-label="SolarPilot home">
          <span className="brand-icon" aria-hidden="true">☀</span>
          <span>Solar<span className="brand-green">Pilot</span></span>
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
              <span className="brand-icon" aria-hidden="true">☀</span>
              <span>Solar<span className="brand-green">Pilot</span></span>
            </Link>
            <p>Powering India&apos;s solar connections.</p>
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
          <span>© {new Date().getFullYear()} SolarPilot. All rights reserved.</span>
          <span>Layouts and estimates are indicative, not a quotation.</span>
        </div>
      </footer>

      <nav className="mobile-bottom-nav" aria-label="Quick navigation">
        <Link to="/" aria-current={here('/')}><span aria-hidden="true">⌂</span><small>Home</small></Link>
        <Link to="/installers" aria-current={here('/installers')}><span aria-hidden="true">⌕</span><small>Installers</small></Link>
        <Link to="/studio" className="bottom-primary" aria-current={here('/studio')}><span aria-hidden="true">▦</span><small>Studio</small></Link>
        <Link to="/calculator" aria-current={here('/calculator')}><span aria-hidden="true">∑</span><small>Calculator</small></Link>
        <Link to={user ? '/profile' : '/login'} aria-current={here(user ? '/profile' : '/login')}><span aria-hidden="true">☺</span><small>{user ? 'Profile' : 'Sign in'}</small></Link>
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
