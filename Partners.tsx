import Photo from './art/Photo'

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
          <p>Email us your business name, city and the services you offer. We will reply with the next steps.</p>
        </div>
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
