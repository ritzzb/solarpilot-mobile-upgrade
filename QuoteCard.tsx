import './QuoteCard.css'
import { rupees, type Quote } from './quote'

type Props = {
  quote: Quote
  summary: string
  image: string
  onPrint: () => void
}

export default function QuoteCard({ quote, summary, image, onPrint }: Props) {
  return (
    <section className="card quote-card quote-print" aria-label="Indicative quote">
      <h2>Quote and parts list</h2>
      <p className="print-only">
        SolarPilot indicative quote · {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
        <br />
        {summary}
      </p>
      {image && <img className="print-only quote-image" src={image} alt="Panel layout" />}

      <div className="quote-total">
        <span>Indicative budget</span>
        <strong>{rupees(quote.low)} to {rupees(quote.high)}</strong>
        <small>Middle estimate {rupees(quote.total)}</small>
      </div>

      <table className="quote-table">
        <thead>
          <tr><th scope="col">Item</th><th scope="col" className="num">Qty</th><th scope="col" className="num">Amount</th></tr>
        </thead>
        <tbody>
          {quote.lines.map((l) => (
            <tr key={l.item}>
              <td>
                <strong>{l.item}</strong>
                <small>{l.detail}</small>
              </td>
              <td className="num">{l.qty.toLocaleString('en-IN')} {l.unit}</td>
              <td className="num">{rupees(l.amount)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr><th scope="row" colSpan={2}>Total (middle estimate)</th><td className="num">{rupees(quote.total)}</td></tr>
        </tfoot>
      </table>

      <small className="muted">
        Rough budget from assumed rates. It excludes GST, subsidies, civil work and site-specific costs. Ask an
        installer for a firm quotation.
      </small>
      <button type="button" className="btn btn-outline btn-block no-print" onClick={onPrint}>
        Print or save as PDF
      </button>
    </section>
  )
}
