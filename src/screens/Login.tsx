import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { EMAIL_DOMAIN } from '../data/constants'

export function Login() {
  const { signIn, sendPasswordReset } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    setError(null)
    setNotice(null)
    setBusy(true)
    try {
      await signIn(email, password)
      navigate('/', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not log in.')
    } finally {
      setBusy(false)
    }
  }

  const reset = async () => {
    setError(null)
    setNotice(null)
    setBusy(true)
    try {
      await sendPasswordReset(email)
      setNotice('Password reset link sent to your college email.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send reset link.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="shell">
      <div className="shell__center" style={{ margin: '0 auto', borderLeft: '1px solid var(--line)' }}>
        <div className="pad stack">
          <Link to="/" className="iconbtn" style={{ alignSelf: 'flex-start' }} aria-label="Back">
            <ArrowLeft size={20} strokeWidth={2} aria-hidden="true" />
          </Link>

          <h1 className="heading" style={{ fontSize: 26 }}>
            Log in
          </h1>

          <div>
            <label className="label" htmlFor="login-email">
              College email
            </label>
            <input
              id="login-email"
              className="field"
              type="email"
              autoComplete="email"
              placeholder={`you@${EMAIL_DOMAIN}`}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="login-password">
              Password
            </label>
            <input
              id="login-password"
              className="field"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && submit()}
            />
          </div>

          {error ? (
            <p className="error-text" role="alert">
              {error}
            </p>
          ) : null}
          {notice ? <p className="small">{notice}</p> : null}

          <button className="btn" onClick={submit} disabled={busy}>
            {busy ? 'Logging in…' : 'Log in'}
          </button>

          <button className="btn btn--ghost" onClick={reset} disabled={busy}>
            Forgot password?
          </button>

          <p className="small" style={{ textAlign: 'center' }}>
            New here? <Link to="/signup" style={{ fontWeight: 700 }}>Create account</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
