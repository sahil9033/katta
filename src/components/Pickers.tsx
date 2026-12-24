import { DEPARTMENTS, YEARS } from '../data/constants'
import type { Audience } from '../data/types'

export function DepartmentPicker({
  value,
  onChange,
  includeAll
}: {
  value: string
  onChange: (id: string) => void
  includeAll?: boolean
}) {
  return (
    <div className="stack" role="radiogroup" aria-label="Department">
      {(includeAll ? [{ id: '', code: 'All', name: 'All departments', color: 'var(--muted)' }, ...DEPARTMENTS] : DEPARTMENTS).map(
        (d) => (
          <button
            key={d.id || 'all'}
            role="radio"
            aria-checked={value === d.id}
            className="list-row"
            style={{
              borderRadius: 'var(--radius-field)',
              minHeight: '3.25rem',
              border: value === d.id ? '2px solid var(--accent)' : '1px solid var(--line)'
            }}
            onClick={() => onChange(d.id)}
          >
            <span
              style={{
                width: '0.75rem',
                height: '0.75rem',
                borderRadius: 999,
                background: d.color,
                flex: 'none'
              }}
            />
            <span className="grow">
              <span className="body" style={{ fontWeight: 600, display: 'block' }}>
                {d.name}
              </span>
              {'nameMr' in d ? <span className="small">{d.nameMr}</span> : null}
            </span>
            <span className="small">{d.code}</span>
          </button>
        )
      )}
    </div>
  )
}

export function YearPicker({
  value,
  onChange
}: {
  value: string
  onChange: (id: string) => void
}) {
  return (
    <div className="stack" role="radiogroup" aria-label="Year">
      {YEARS.map((y) => (
        <button
          key={y.id}
          role="radio"
          aria-checked={value === y.id}
          className="list-row"
          style={{
            borderRadius: 'var(--radius-field)',
            minHeight: '3.25rem',
            border: value === y.id ? '2px solid var(--accent)' : '1px solid var(--line)'
          }}
          onClick={() => onChange(y.id)}
        >
          <span className="grow">
            <span className="body" style={{ fontWeight: 600, display: 'block' }}>
              {y.id} · {y.name}
            </span>
            <span className="small">{y.nameMr}</span>
          </span>
          <span className="small">Sem {y.semesters.join(', ')}</span>
        </button>
      ))}
    </div>
  )
}

export function AudiencePicker({
  value,
  onChange
}: {
  value: Audience
  onChange: (a: Audience) => void
}) {
  const toggleDept = (id: string) => {
    const has = value.departments.includes(id)
    onChange({
      ...value,
      all: false,
      departments: has ? value.departments.filter((d) => d !== id) : [...value.departments, id]
    })
  }
  const toggleYear = (id: string) => {
    const has = value.years.includes(id)
    onChange({
      ...value,
      all: false,
      years: has ? value.years.filter((y) => y !== id) : [...value.years, id]
    })
  }

  return (
    <div className="stack">
      <button
        className="list-row"
        style={{
          borderRadius: 'var(--radius-field)',
          border: value.all ? '2px solid var(--accent)' : '1px solid var(--line)'
        }}
        aria-pressed={value.all}
        onClick={() => onChange({ all: true, departments: [], years: [] })}
      >
        <span className="grow body" style={{ fontWeight: 600 }}>
          All college
        </span>
        <span className="small">{value.all ? 'Selected' : ''}</span>
      </button>

      <p className="label" style={{ marginTop: 'var(--sp-1)' }}>
        Or pick departments
      </p>
      <div className="chip-row">
        {DEPARTMENTS.map((d) => (
          <button
            key={d.id}
            className="chip"
            aria-pressed={!value.all && value.departments.includes(d.id)}
            onClick={() => toggleDept(d.id)}
          >
            {d.code}
          </button>
        ))}
      </div>

      <p className="label">And years</p>
      <div className="chip-row">
        {YEARS.map((y) => (
          <button
            key={y.id}
            className="chip"
            aria-pressed={!value.all && value.years.includes(y.id)}
            onClick={() => toggleYear(y.id)}
          >
            {y.id}
          </button>
        ))}
      </div>
    </div>
  )
}
