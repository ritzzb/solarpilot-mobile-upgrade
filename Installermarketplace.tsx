
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'

import Photo from './art/Photo'
import { useAuth } from './auth'
import { loadDesigns } from './designs'
import { installers as demoInstallers, type Installer } from "./Installers"
import { Link } from './router'
import { loadVerifiedVendors, sendRequest } from './vendors'

import './Installermarketplace.css'

const categories = [
  'All',
  'Residential',
  'Commercial',
  'Agricultural',
]

export default function InstallerMarketplace() {
  const [search, setSearch] = useState('')
  const [location, setLocation] = useState('')
  const [category, setCategory] = useState('All')
  const [selected, setSelected] = useState<Installer | null>(null)
  const [enquiryOpen, setEnquiryOpen] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [customerCity, setCustomerCity] = useState('')
  const [projectType, setProjectType] = useState('Residential')
  const [customerMessage, setCustomerMessage] = useState('')
  const [real, setReal] = useState<Installer[]>([])
  const [loaded, setLoaded] = useState(false)
  const [designId, setDesignId] = useState('')
  const [trap, setTrap] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')
  const opened = useRef(0)
  const { user } = useAuth()

  // Verified partners from the database. The sample (demo) listings are shown only
  // while there is no verified partner yet, so customers never see fake cards next to real ones.
  useEffect(() => {
    let live = true
    void loadVerifiedVendors()
      .then((list) => live && setReal(list))
      .catch(() => undefined)
      .finally(() => live && setLoaded(true))
    return () => {
      live = false
    }
  }, [])
  const installers = useMemo(
    () => (!loaded ? [] : real.length > 0 ? real : demoInstallers),
    [loaded, real],
  )
  const showingDemo = loaded && real.length === 0
  const myDesigns = useMemo(() => (user && !user.demo ? loadDesigns(user.id) : []), [user])

  const filteredInstallers = useMemo(() => {
    return installers.filter((installer) => {
      const term = search.toLowerCase().trim()
      const place = location.toLowerCase().trim()

      const matchesSearch =
        !term ||
        installer.name.toLowerCase().includes(term) ||
        installer.services.some((service) =>
          service.toLowerCase().includes(term)
        ) ||
        installer.city.toLowerCase().includes(term)

      const matchesLocation =
        !place ||
        installer.city.toLowerCase().includes(place) ||
        installer.pincode.includes(place) ||
        installer.state.toLowerCase().includes(place)

      const matchesCategory =
        category === 'All' ||
        installer.category.includes(category)

      return matchesSearch && matchesLocation && matchesCategory
    })
  }, [installers, search, location, category])

  function openEnquiry(installer: Installer) {
    setSelected(installer)
    setEnquiryOpen(true)
    setSubmitted(false)
    setSendError('')
    opened.current = Date.now()
    if (user && !customerName) {
      setCustomerName(user.profile.fullName)
      setCustomerPhone(user.profile.phone)
      setCustomerCity(user.profile.city)
    }
  }

  function closeDialogs() {
    setSelected(null)
    setEnquiryOpen(false)
    setSubmitted(false)
    setCustomerName('')
    setCustomerPhone('')
    setCustomerCity('')
    setProjectType('Residential')
    setCustomerMessage('')
    setDesignId('')
    setTrap('')
    setSendError('')
  }

  const dialogOpen = selected !== null
  const closeRef = useRef<HTMLButtonElement | null>(null)
  const closeDialogsRef = useRef(closeDialogs)
  closeDialogsRef.current = closeDialogs

  // Focus goes back to the button that opened the dialog.
  useEffect(() => {
    if (!dialogOpen) return
    const opener = document.activeElement as HTMLElement | null
    return () => opener?.focus()
  }, [dialogOpen])

  // Escape closes, Tab stays inside, page behind does not scroll, focus moves into the dialog.
  useEffect(() => {
    if (!dialogOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeDialogsRef.current()
      if (e.key !== 'Tab') return
      const dialog = document.querySelector('.marketplace-modal')
      const items = dialog?.querySelectorAll<HTMLElement>(
        'a[href], button:not(:disabled), input:not([tabindex="-1"]), select, textarea',
      )
      if (!dialog || !items?.length) return
      const first = items[0]
      const last = items[items.length - 1]
      const inside = dialog.contains(document.activeElement)
      if (e.shiftKey && (!inside || document.activeElement === first)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && (!inside || document.activeElement === last)) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [dialogOpen, enquiryOpen])

  async function submitEnquiry(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!selected) return

    // sample listings: nothing is sent
    if (selected.demo || typeof selected.id !== 'string') {
      setSubmitted(true)
      return
    }
    // bots fill the hidden field
    if (trap) {
      setSubmitted(true)
      return
    }
    // bots also submit at once; a real person is asked to press again
    if (Date.now() - opened.current < 3000) {
      setSendError('That was quick. Please check your details and press send again.')
      return
    }
    const design = myDesigns.find((d) => d.id === designId)
    setSending(true)
    setSendError('')
    const err = await sendRequest({
      vendorId: selected.id.replace(/^v:/, ''),
      name: customerName,
      phone: customerPhone,
      city: customerCity,
      projectType,
      message: customerMessage,
      kwp: design ? design.kWp : null,
      panels: design ? design.panels : null,
    })
    setSending(false)
    if (err) return setSendError(err)
    setSubmitted(true)
  }

  return (
    <section className="marketplace-section" id="installers">
      <div className="marketplace-container">

        <div className="marketplace-heading">
          <span className="marketplace-eyebrow">
            SOLARPILOT PROFESSIONAL NETWORK
          </span>
          <h1>Find your solar installer.</h1>
          <p>
            Discover solar professionals and explore solutions
            for your home, business or farm.
          </p>
          <Photo name="installers" art="installer" alt="A solar technician installing panels on a roof" className="art-banner" />
          <p className="partner-prompt">
            Are you an installer? <Link to="/vendor">Join as a partner</Link>
          </p>
        </div>

        <form
          className="marketplace-search"
          onSubmit={(e) => {
            e.preventDefault()
            document.getElementById('installer-results')?.scrollIntoView({ behavior: 'smooth' })
          }}
        >
          <div className="search-field">
            <label htmlFor="installer-search">What are you looking for?</label>
            <input
              id="installer-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Solar installer, rooftop solar..."
            />
          </div>

          <div className="search-field">
            <label htmlFor="installer-location">City or PIN code</label>
            <input
              id="installer-location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Pune or 431001"
            />
          </div>

          <button type="submit" className="marketplace-search-button">
            Search Professionals ↗
          </button>
        </form>

        <div className="marketplace-toolbar">
          <div>
            <h3>Explore professionals</h3>
            <p>
              {filteredInstallers.length} {showingDemo ? 'demonstration profiles' : filteredInstallers.length === 1 ? 'verified professional' : 'verified professionals'} found
            </p>
          </div>

          <button
            type="button"
            className="clear-filters"
            onClick={() => {
              setSearch('')
              setLocation('')
              setCategory('All')
            }}
          >
            Reset filters
          </button>
        </div>

        <div className="category-filters" aria-label="Filter by category">
          {categories.map((item) => (
            <button
              type="button"
              key={item}
              className={
                category === item
                  ? 'category-filter active'
                  : 'category-filter'
              }
              onClick={() => setCategory(item)}
              aria-pressed={category === item}
            >
              {item === 'All' ? '✦ ' : ''}
              {item}
            </button>
          ))}
        </div>

        <p className="installer-swipe-hint">Swipe to explore professionals</p>

        <div className="installer-grid" id="installer-results">
          {filteredInstallers.map((installer) => (
            <article className="installer-card" key={installer.id}>
              <div className="installer-card-top">
                <div className="installer-avatar">
                  {installer.name.charAt(0)}
                </div>
                <span className="demo-badge">{installer.demo ? 'Demo listing' : 'Verified'}</span>
              </div>

              <div className="installer-card-content">
                <h3>{installer.name}</h3>

                <p className="installer-location">
                  <span>⌖</span> {installer.city}, {installer.state}
                </p>

                <p className="installer-description">
                  {installer.description}
                </p>

                <div className="installer-tags">
                  {installer.category.map((item) => (
                    <span key={item}>{item}</span>
                  ))}
                </div>

                <div className="installer-services">
                  {installer.services.slice(0, 3).map((service) => (
                    <span key={service}>✓ {service}</span>
                  ))}
                </div>

                <div className="installer-card-footer">
                  <button
                    type="button"
                    className="view-profile-button"
                    onClick={() => setSelected(installer)}
                  >
                    View Profile ↗
                  </button>
                  <button
                    type="button"
                    className="enquiry-button"
                    onClick={() => openEnquiry(installer)}
                  >
                    Enquire
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>

        {loaded && filteredInstallers.length === 0 && (
          <div className="no-results">
            <div>⌕</div>
            <h3>No matching professionals found</h3>
            <p>Try another city, PIN code or service category.</p>
            <button
              className="view-profile-button"
              onClick={() => {
                setSearch('')
                setLocation('')
                setCategory('All')
              }}
            >
              Clear all filters
            </button>
          </div>
        )}

      </div>

      {selected && !enquiryOpen && (
        <div className="marketplace-overlay" onClick={closeDialogs}>
          <div
            className="marketplace-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button className="modal-close" ref={closeRef} type="button" aria-label="Close" onClick={closeDialogs}>
              ✕
            </button>

            <div className="profile-avatar">
              {selected.name.charAt(0)}
            </div>

            <span className="demo-badge">{selected.demo ? 'Demo listing · Not verified' : 'Verified partner'}</span>
            <h2 id="profile-title">{selected.name}</h2>
            <p className="installer-location">
              {selected.city}, {selected.state} · {selected.pincode}
            </p>

            <p>{selected.description}</p>

            <h4>Categories</h4>
            <div className="installer-tags">
              {selected.category.map((item) => (
                <span key={item}>{item}</span>
              ))}
            </div>

            <h4>Services offered</h4>
            <div className="profile-services">
              {selected.services.map((service) => (
                <span key={service}>✓ {service}</span>
              ))}
            </div>

            {selected.demo && (
              <p className="demo-notice">
                This is sample profile information. Real contact details
                and verification will be available after onboarding.
              </p>
            )}

            <button
              className="marketplace-search-button full-button"
              onClick={() => openEnquiry(selected)}
            >
              Send Project Enquiry ↗
            </button>
          </div>
        </div>
      )}

      {enquiryOpen && selected && (
        <div className="marketplace-overlay" onClick={closeDialogs}>
          <div
            className="marketplace-modal enquiry-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="enquiry-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button className="modal-close" ref={closeRef} type="button" aria-label="Close" onClick={closeDialogs}>
              ✕
            </button>

            {!submitted ? (
              <>
                <span className="marketplace-eyebrow">
                  CUSTOMER ENQUIRY
                </span>
                <h2 id="enquiry-title">Tell us about your project.</h2>
                <p>Selected professional: {selected.name}</p>

                {!selected.demo && !user ? (
                  <p className="demo-notice">
                    Please <Link to="/login?next=/installers">sign in</Link> to send your project to this installer. It keeps the installers free of spam.
                  </p>
                ) : (
                <form onSubmit={submitEnquiry}>
                  <label htmlFor="customer-name">Your name</label>
                  <input
                    id="customer-name"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Enter your name"
                  />

                  <label htmlFor="customer-phone">Mobile number</label>
                  <input
                    id="customer-phone"
                    type="tel"
                    required
                    pattern="[6-9][0-9]{9}"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="10-digit Indian mobile number"
                  />

                  <label htmlFor="customer-city">Your city / PIN code</label>
                  <input
                    id="customer-city"
                    required
                    value={customerCity}
                    onChange={(e) => setCustomerCity(e.target.value)}
                    placeholder="Your location"
                  />

                  <label htmlFor="project-type">Project category</label>
                  <select
                    id="project-type"
                    value={projectType}
                    onChange={(e) => setProjectType(e.target.value)}
                  >
                    <option>Residential</option>
                    <option>Commercial</option>
                    <option>Agricultural</option>
                  </select>

                  <label htmlFor="customer-message">
                    Project requirements
                  </label>
                  <textarea
                    id="customer-message"
                    value={customerMessage}
                    onChange={(e) => setCustomerMessage(e.target.value)}
                    placeholder="Describe your solar requirements..."
                    rows={3}
                  />
                  {!selected.demo && (
                    <small>Please do not type your phone number here. The installer gets it when you choose them.</small>
                  )}

                  {!selected.demo && myDesigns.length > 0 && (
                    <>
                      <label htmlFor="attach-design">Attach a saved design (optional)</label>
                      <select id="attach-design" value={designId} onChange={(e) => setDesignId(e.target.value)}>
                        <option value="">No design</option>
                        {myDesigns.map((d) => (
                          <option key={d.id} value={d.id}>{d.name}: {d.panels} panels, {d.kWp} kWp</option>
                        ))}
                      </select>
                    </>
                  )}

                  <div className="trap" aria-hidden="true">
                    <label htmlFor="enq-site">Website</label>
                    <input id="enq-site" tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} />
                  </div>

                  {sendError && <p className="demo-notice" role="alert">{sendError}</p>}
                  <button type="submit" className="marketplace-search-button full-button" disabled={sending}>
                    {selected.demo ? 'Submit Demo Enquiry ↗' : sending ? 'Sending…' : 'Send my project ↗'}
                  </button>
                </form>
                )}
                <p className="demo-notice">
                  {selected.demo
                    ? 'Demonstration only. This form does not send or store your information on a server.'
                    : 'Your name and number are hidden from the installer until you choose them.'}
                </p>
              </>
            ) : (
              <div className="success-message">
                <div className="success-icon">✓</div>
                <h2>{selected.demo ? 'Enquiry demo completed!' : 'Request sent!'}</h2>
                <p>
                  {selected.demo
                    ? 'Your form interaction worked. No real installer has received this enquiry yet.'
                    : 'The installer can now see your project. Track it in your profile and choose them when you are ready.'}
                </p>
                <button
                  className="marketplace-search-button full-button"
                  onClick={closeDialogs}
                >
                  Back to Marketplace
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
