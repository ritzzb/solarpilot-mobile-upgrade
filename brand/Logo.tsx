// The one place the SolarPilot AI logo is drawn. Colours come from CSS (see .logo in App.css);
// add the "on-navy" class on dark backgrounds.
import { MARK_A, MARK_B, WORD_AI, WORD_SOLARPILOT, WORD_WIDTH } from './paths'

export default function Logo({ className = '' }: { className?: string }) {
  return (
    <svg className={`logo ${className}`} viewBox={`0 0 ${60 + WORD_WIDTH} 48`} role="img" aria-label="SolarPilot AI" focusable="false">
      <g fill="none" strokeWidth="6" strokeLinejoin="miter">
        <path className="logo-navy-line" d={MARK_A} />
        <path className="logo-orange-line" d={MARK_B} />
      </g>
      <g transform="translate(58 7)">
        <path className="logo-navy" d={WORD_SOLARPILOT} />
        <path className="logo-orange" d={WORD_AI} />
      </g>
    </svg>
  )
}
