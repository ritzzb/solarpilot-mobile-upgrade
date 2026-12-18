import { useId, type ReactNode } from 'react'

import './art.css'

// Original flat illustrations in one style: warm sky, green ground, navy panels.
// They are decorative. Put the meaning in the text next to them.

export type ArtKind = 'rooftop' | 'commercial' | 'farm' | 'installer' | 'network' | 'bill' | 'size' | 'power' | 'cost'

const NAVY = '#143b63'
const GLASS = '#cfe9ff'

function Panels({ x, y, cols, rows, w = 30, h = 20, gap = 4, skew = 0 }: { x: number; y: number; cols: number; rows: number; w?: number; h?: number; gap?: number; skew?: number }) {
  const out: ReactNode[] = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      out.push(<rect key={`${r}-${c}`} x={x + c * (w + gap) + r * skew} y={y + r * (h + gap)} width={w} height={h} rx={2} fill={NAVY} stroke={GLASS} strokeOpacity={0.7} />)
    }
  }
  return <g>{out}</g>
}

function Sun({ cx = 440, cy = 70 }: { cx?: number; cy?: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r="58" fill="#ffd76a" opacity="0.28" />
      <circle cx={cx} cy={cy} r="34" fill="#f5a524" />
      <circle cx={cx} cy={cy} r="34" fill="#ffd76a" opacity="0.65" />
    </g>
  )
}

function Ground({ y = 230 }: { y?: number }) {
  return (
    <g>
      <path d={`M0 ${y} Q130 ${y - 40} 260 ${y - 6} T520 ${y - 22} V300 H0Z`} fill="#cfe9dc" />
      <path d={`M0 ${y + 36} Q150 ${y + 4} 300 ${y + 32} T520 ${y + 16} V300 H0Z`} fill="#b6dcc7" />
    </g>
  )
}

function Person({ x, y, scale = 1, shirt = '#16a36a' }: { x: number; y: number; scale?: number; shirt?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <rect x="-9" y="-6" width="18" height="34" rx="7" fill={shirt} />
      <rect x="-8" y="28" width="7" height="26" rx="3" fill="#25384d" />
      <rect x="1" y="28" width="7" height="26" rx="3" fill="#25384d" />
      <circle cx="0" cy="-16" r="9" fill="#e0a77c" />
      <path d="M-11 -18 a11 10 0 0 1 22 0 z" fill="#f5a524" />
      <rect x="-13" y="-19" width="26" height="4" rx="2" fill="#e08e0b" />
    </g>
  )
}

export default function Art({ kind, className = '' }: { kind: ArtKind; className?: string }) {
  const uid = useId().replace(/:/g, '')
  const sky = `sky${uid}`
  return (
    <svg className={`art ${className}`} viewBox="0 0 520 300" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={sky} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff4d6" />
          <stop offset="1" stopColor="#e8f6ef" />
        </linearGradient>
      </defs>
      <rect width="520" height="300" rx="26" fill={`url(#${sky})`} />
      {kind !== 'cost' && kind !== 'power' && kind !== 'size' && kind !== 'bill' && kind !== 'network' && <Sun />}

      {kind === 'rooftop' && (
        <>
          <Ground />
          <polygon points="130,170 170,100 350,100 390,170" fill="#dfe7ee" />
          <polygon points="148,164 178,108 342,108 372,164" fill="#e9eff5" />
          <Panels x={172} y={114} cols={5} rows={2} w={30} h={20} gap={4} skew={-6} />
          <rect x="140" y="170" width="240" height="90" fill="#fff" stroke="#d5dee7" />
          <rect x="160" y="190" width="44" height="38" rx="3" fill="#cfe3f2" />
          <rect x="316" y="190" width="44" height="38" rx="3" fill="#cfe3f2" />
          <rect x="236" y="200" width="48" height="60" rx="3" fill="#16a36a" />
          <path d="M385 262 q20 -30 30 -30 q10 0 12 30z" fill="#7cc79d" />
        </>
      )}

      {kind === 'commercial' && (
        <>
          <Ground y={240} />
          <rect x="70" y="120" width="330" height="120" fill="#fff" stroke="#d5dee7" />
          <polygon points="60,122 90,92 380,92 410,122" fill="#dfe7ee" />
          <Panels x={98} y={98} cols={9} rows={1} w={28} h={16} gap={3} />
          <rect x="90" y="150" width="60" height="90" rx="3" fill="#cfe3f2" />
          <rect x="170" y="150" width="60" height="90" rx="3" fill="#cfe3f2" />
          <rect x="260" y="170" width="110" height="70" rx="3" fill="#7a8da0" />
          {[0, 1, 2, 3].map((i) => <line key={i} x1="260" x2="370" y1={184 + i * 15} y2={184 + i * 15} stroke="#9fb0c0" strokeWidth="2" />)}
          <rect x="410" y="140" width="46" height="100" fill="#e3e9ef" />
          <rect x="420" y="124" width="8" height="18" fill="#9fb0c0" />
        </>
      )}

      {kind === 'farm' && (
        <>
          <rect y="150" width="520" height="150" fill="#bfe3a8" />
          <path d="M0 150 Q130 128 260 148 T520 138 V160 H0Z" fill="#d6efc4" />
          {[0, 1, 2].map((r) => (
            <g key={r}>
              {Array.from({ length: 6 }).map((_, c) => (
                <polygon key={c} points={`${60 + c * 64},${196 + r * 34} ${100 + c * 64},${196 + r * 34} ${106 + c * 64},${214 + r * 34} ${54 + c * 64},${214 + r * 34}`} fill={NAVY} stroke={GLASS} strokeOpacity="0.7" />
              ))}
            </g>
          ))}
          <rect x="0" y="228" width="520" height="8" fill="#e6dcbf" opacity="0.8" />
          <rect x="396" y="212" width="56" height="26" rx="5" fill="#16a36a" />
          <rect x="430" y="196" width="22" height="20" rx="3" fill="#0f7f52" />
          <circle cx="408" cy="242" r="12" fill="#25384d" />
          <circle cx="444" cy="240" r="8" fill="#25384d" />
        </>
      )}

      {kind === 'installer' && (
        <>
          <Ground />
          <polygon points="60,220 120,120 460,120 520,220" fill="#dfe7ee" />
          <Panels x={140} y={130} cols={8} rows={3} w={36} h={22} gap={4} skew={-9} />
          <Person x={110} y={158} scale={1.5} />
          <rect x="132" y="196" width="40" height="5" rx="2" fill="#16a36a" />
        </>
      )}

      {kind === 'network' && (
        <>
          <Ground y={246} />
          {[[110, 120, '#16a36a'], [260, 80, '#f5a524'], [410, 120, '#143b63']].map(([x, y, c], i) => (
            <g key={i}>
              <circle cx={x as number} cy={y as number} r="34" fill={c as string} />
              <circle cx={x as number} cy={(y as number) - 8} r="10" fill="#fff" opacity="0.9" />
              <path d={`M${(x as number) - 18} ${(y as number) + 18} q18 -22 36 0`} fill="#fff" opacity="0.9" />
            </g>
          ))}
          <path d="M140 124 Q200 160 230 98 M290 98 Q330 160 380 124" stroke="#9fb0c0" strokeWidth="3" fill="none" strokeDasharray="6 6" />
          <rect x="170" y="190" width="180" height="56" rx="14" fill="#fff" stroke="#d5dee7" />
          <rect x="190" y="206" width="90" height="8" rx="4" fill="#d5dee7" />
          <rect x="190" y="224" width="60" height="8" rx="4" fill="#e3e9ef" />
          <circle cx="318" cy="218" r="14" fill="#16a36a" />
          <path d="M311 218 l5 5 9 -10" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}

      {kind === 'bill' && (
        <>
          <Ground y={250} />
          <rect x="150" y="34" width="150" height="206" rx="12" fill="#fff" stroke="#d5dee7" />
          <rect x="170" y="56" width="70" height="10" rx="5" fill="#143b63" />
          {[88, 108, 128, 148].map((y) => (
            <g key={y}><rect x="170" y={y} width="76" height="7" rx="3" fill="#e3e9ef" /><rect x="256" y={y} width="30" height="7" rx="3" fill="#d5dee7" /></g>
          ))}
          <rect x="170" y="176" width="116" height="36" rx="8" fill="#e7f6ee" />
          <text x="228" y="200" textAnchor="middle" fontSize="18" fontWeight="700" fill="#0f7f52">₹ 3,200</text>
          <path d="M330 160 L390 160" stroke="#16a36a" strokeWidth="4" strokeLinecap="round" markerEnd="" />
          <polygon points="392,150 412,160 392,170" fill="#16a36a" />
          <polygon points="420,200 440,150 500,150 520,200" fill="#dfe7ee" transform="translate(-20 0)" />
          <Panels x={420} y={158} cols={3} rows={1} w={24} h={16} gap={3} />
        </>
      )}

      {kind === 'size' && (
        <>
          <Ground y={250} />
          <polygon points="100,170 150,90 370,90 420,170" fill="#dfe7ee" />
          <Panels x={156} y={98} cols={6} rows={2} w={32} h={21} gap={4} skew={-5} />
          <rect x="100" y="188" width="320" height="6" fill="#16a36a" />
          <rect x="100" y="180" width="3" height="22" fill="#16a36a" />
          <rect x="417" y="180" width="3" height="22" fill="#16a36a" />
          <rect x="210" y="208" width="100" height="26" rx="13" fill="#fff" stroke="#d5dee7" />
          <text x="260" y="226" textAnchor="middle" fontSize="14" fontWeight="700" fill="#0f7f52">roof space</text>
        </>
      )}

      {kind === 'power' && (
        <>
          <Ground y={254} />
          <Sun cx={110} cy={90} />
          {[40, 62, 78, 90, 84, 66, 46, 32, 54, 72, 60, 44].map((h, i) => (
            <rect key={i} x={170 + i * 26} y={236 - h * 1.8} width="18" height={h * 1.8} rx="4" fill={i % 2 ? '#16a36a' : '#0f7f52'} />
          ))}
          <path d="M162 236 H486" stroke="#9fb0c0" strokeWidth="2" />
        </>
      )}

      {kind === 'cost' && (
        <>
          <Ground y={254} />
          <polygon points="60,170 100,110 240,110 280,170" fill="#dfe7ee" />
          <Panels x={106} y={116} cols={4} rows={2} w={28} h={18} gap={4} skew={-4} />
          <circle cx="380" cy="130" r="62" fill="#ffd76a" stroke="#f5a524" strokeWidth="6" />
          <text x="380" y="152" textAnchor="middle" fontSize="60" fontWeight="700" fill="#b86e00">₹</text>
          <rect x="320" y="210" width="120" height="26" rx="13" fill="#fff" stroke="#d5dee7" />
          <rect x="332" y="219" width="70" height="8" rx="4" fill="#d5dee7" />
        </>
      )}
    </svg>
  )
}
