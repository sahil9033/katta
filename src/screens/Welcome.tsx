import { Link } from 'react-router-dom'
import { InstallButtons } from '../components/InstallButtons'

export function Welcome() {
  return (
    <div
      className="welcome-gradient"
      style={{
        minHeight: '100%',
        display: 'flex',
        flexDirection: 'column',
        padding: 'var(--sp-5) var(--sp-3)',
        maxWidth: 640,
        margin: '0 auto'
      }}
    >
      {/* Hero */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 'var(--sp-3)',
          textAlign: 'center',
          paddingTop: 'var(--sp-5)'
        }}
      >
        <div className="app-icon" aria-hidden="true">K</div>

        <div className="stack" style={{ gap: '0.5rem' }}>
          <h1 className="large-title">Katta</h1>
          <p
            className="section-title"
            style={{ fontWeight: 500, color: 'var(--muted)' }}
          >
            Never miss what matters at college.
          </p>
        </div>

        <div
          style={{
            display: 'flex',
            gap: '0.5rem',
            flexWrap: 'wrap',
            justifyContent: 'center'
          }}
        >
          {['Today', 'Events', 'Notes'].map((tag) => (
            <span
              key={tag}
              style={{
                padding: '0.25rem 0.75rem',
                background: 'var(--surface)',
                borderRadius: 'var(--radius-pill)',
                fontSize: 'var(--t-small)',
                fontWeight: 600,
                color: 'var(--muted)',
                border: '1px solid var(--line)'
              }}
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      {/* Actions */}
      <div className="stack" style={{ gap: 'var(--sp-2)', marginTop: 'var(--sp-5)' }}>
        <Link to="/signup" className="btn">
          Sign up with college email
        </Link>
        <Link
          to="/login"
          className="body center"
          style={{ color: 'var(--accent)', padding: 'var(--sp-1)' }}
        >
          Log in
        </Link>
      </div>

      {/* Install + disclaimer */}
      <div style={{ marginTop: 'var(--sp-4)' }}>
        <InstallButtons />
        <p
          className="small center"
          style={{ marginTop: 'var(--sp-2)', color: 'var(--muted)' }}
        >
          Unofficial student app · not run by PVPPCOE
        </p>
      </div>
    </div>
  )
}
