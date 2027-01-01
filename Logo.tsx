// The SolarPilot mark: a sun rising over a solar panel. Keep in step with favicon.svg and index.html.
export function LogoMark() {
  return (
    <svg className="brand-icon" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <rect x="0.75" y="0.75" width="46.5" height="46.5" rx="13" fill="#0B3C6F" stroke="#fff" strokeOpacity="0.18" strokeWidth="1.5" />
      <path d="M14 23a10 10 0 0 1 20 0z" fill="#F58220" />
      <path d="M14.5 27h19L39 39H9z" fill="#fff" />
      <path d="M11.8 33h24.4M21 27l-2.5 12M27 27l2.5 12" stroke="#0B3C6F" strokeWidth="1.5" />
    </svg>
  )
}

export default function Logo() {
  return (
    <>
      <LogoMark />
      <span>Solar<span className="brand-accent">Pilot</span></span>
    </>
  )
}
