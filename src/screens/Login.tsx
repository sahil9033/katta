import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { EMAIL_DOMAIN } from '../data/constants'

export function Login() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    setError(null)
    setBusy(true)
    try {
      await signIn(email, password)
      navigate('/today', { replace: true })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="screen stack stack--3">
      <Link to="/" className="iconbtn" aria-label="Back" style={{ marginLeft: '-0.5rem' }}>
        <ArrowLeft size={22} aria-hidden="true" />
      </Link>

      <h1 className="large-title">Log in</h1>

      <div className="stack">
        <label className="label" htmlFor="login-email">
          College email
        </label>
        <input
          id="login-email"
          className="field"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder={`you@${EMAIL_DOMAIN}`}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <label className="label" htmlFor="login-password" style={{ marginTop: 'var(--sp-1)' }}>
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
        {error ? <p className="error-text" role="alert">{error}</p> : null}
      </div>

      <button className="btn" onClick={submit} disabled={busy}>
        {busy ? 'Logging in…' : 'Log in'}
      </button>
    </div>
  )
}
