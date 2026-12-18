import type { ReactNode } from 'react'

export const toNum = (s: string) => {
  const n = Number(s)
  return Number.isFinite(n) ? n : 0
}

export function NumField(props: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  unit?: string
  hint?: string
  min?: number
  max?: number
  step?: number
}) {
  const n = toNum(props.value)
  const bad = props.value !== '' && ((props.min !== undefined && n < props.min) || (props.max !== undefined && n > props.max))
  return (
    <div className="field">
      <label htmlFor={props.id}>{props.label}</label>
      <div className="field-input">
        <input
          id={props.id}
          type="number"
          inputMode="decimal"
          value={props.value}
          min={props.min}
          max={props.max}
          step={props.step ?? 'any'}
          aria-invalid={bad || undefined}
          aria-describedby={props.hint || bad ? `${props.id}-note` : undefined}
          onChange={(e) => props.onChange(e.target.value)}
        />
        {props.unit && <span>{props.unit}</span>}
      </div>
      {(props.hint || bad) && (
        <small id={`${props.id}-note`} className={bad ? 'field-error' : 'muted'}>
          {bad ? `Enter a value from ${props.min ?? 0} to ${props.max ?? 'any'}.` : props.hint}
        </small>
      )}
    </div>
  )
}

export function SelectField(props: { id: string; label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; hint?: string }) {
  return (
    <div className="field">
      <label htmlFor={props.id}>{props.label}</label>
      <select id={props.id} value={props.value} onChange={(e) => props.onChange(e.target.value)}>
        {props.options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      {props.hint && <small className="muted">{props.hint}</small>}
    </div>
  )
}

export function Row({ label, value, big }: { label: string; value: ReactNode; big?: boolean }) {
  return (
    <div className="estimate-row">
      <span>{label}</span>
      <strong className={big ? 'est-big' : undefined}>{value}</strong>
    </div>
  )
}

export function Empty({ text }: { text: string }) {
  return (
    <div className="empty-state">
      <div className="empty-icon" aria-hidden="true">☀</div>
      <h3>Your result appears here</h3>
      <p>{text}</p>
    </div>
  )
}

export const units = (n: number) => Math.round(n).toLocaleString('en-IN')
