import Photo from './art/Photo'
import { Link } from './router'

const benefits = [
  { icon: '◎', title: 'Be found', text: 'Get listed where customers are already searching for installers in their city.' },
  { icon: '▤', title: 'Meet ready customers', text: 'Customers arrive with a roof or farm layout, so the first conversation is about real numbers.' },
  { icon: '✓', title: 'Build trust', text: 'Show your services, service area and experience in a clear professional profile.' },
]

export default function Partners() {
  return (
    <div className="page">
      <div className="head-with-art">
        <header className="page-head">
          <span className="eyebrow">For partners</span>
          <h1>Grow your solar business with SolarPilot.</h1>
          <p>Installers, EPCs, technicians and suppliers: join a network built around customers who have a plan.</p>
        </header>
        <Photo name="partners" art="network" alt="Solar installers working together on a project" />
      </div>

      <div className="benefit-grid">
        {benefits.map((b) => (
          <article className="card benefit" key={b.title}>
            <div className="service-icon" aria-hidden="true">{b.icon}</div>
            <h3>{b.title}</h3>
            <p>{b.text}</p>
          </article>
        ))}
      </div>

      <section className="cta-band">
        <div>
          <h2>Ready to join?</h2>
          <p>Create a free account, add your business details and we verify your profile before customers can see it. Prefer email? Write to us.</p>
        </div>
        <Link className="btn btn-primary btn-lg" to="/vendor">Join as a partner ↗</Link>
        <a
          className="btn btn-light btn-lg"
          href="mailto:hello@solarpilot.in?subject=SolarPilot%20Partner%20Enquiry"
        >
          Email hello@solarpilot.in ↗
        </a>
      </section>
    </div>
  )
}
