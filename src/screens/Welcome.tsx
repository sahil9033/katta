import { Link } from 'react-router-dom'
import { InstallButtons } from '../components/InstallButtons'

export function Welcome() {
  return (
    <div className="screen stack stack--3" style={{ paddingTop: 'var(--sp-5)' }}>
      <div className="stack">
        <p className="small" style={{ letterSpacing: '0.12em', textTransform: 'uppercase' }}>
          PVPPCOE
        </p>
        <h1 className="large-title">Katta</h1>
        <p className="section-title" style={{ fontWeight: 500, color: 'var(--muted)' }}>
          Never miss what matters at college.
        </p>
      </div>

      <div className="stack" style={{ marginTop: 'var(--sp-4)' }}>
        <Link to="/signup" className="btn">
          Sign up
        </Link>
        <Link to="/login" className="body center" style={{ color: 'var(--accent)', padding: 'var(--sp-1)' }}>
          Log in
        </Link>
      </div>

      <div style={{ marginTop: 'auto' }}>
        <InstallButtons />
        <p className="small center" style={{ marginTop: 'var(--sp-2)' }}>
          Unofficial student app · not run by PVPPCOE
        </p>
      </div>
    </div>
  )
}
