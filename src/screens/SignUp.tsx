import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { validateCollegeEmail } from '../lib/authErrors'
import { EMAIL_DOMAIN } from '../data/constants'

export function SignUp() {
  const { signUp } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [emailError, setEmailError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    setError(null)
    const validation = validateCollegeEmail(email)
    setEmailError(validation)
    if (validation) return

    setBusy(true)
    try {
      await signUp(email, password)
      // Auth state flips to "unverified" and the app shows the verification screen.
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

      <div className="stack">
        <h1 className="large-title">Create your account</h1>
        <p className="small">Only a verified @{EMAIL_DOMAIN} email can create an account.</p>
      </div>

      <div className="stack">
        <label className="label" htmlFor="signup-email">
          College email
        </label>
        <input
          id="signup-email"
          className="field"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder={`you@${EMAIL_DOMAIN}`}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value)
            if (emailError) setEmailError(validateCollegeEmail(e.target.value))
          }}
          aria-invalid={Boolean(emailError)}
          aria-describedby={emailError ? 'signup-email-error' : undefined}
        />
        {emailError ? (
          <p id="signup-email-error" className="error-text" role="alert">
            {emailError}
          </p>
        ) : null}

        <label className="label" htmlFor="signup-password" style={{ marginTop: 'var(--sp-1)' }}>
          Password
        </label>
        <input
          id="signup-password"
          className="field"
          type="password"
          autoComplete="new-password"
          placeholder="At least 6 characters"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
        />
        {error ? <p className="error-text" role="alert">{error}</p> : null}
      </div>

      <button className="btn" onClick={submit} disabled={busy}>
        {busy ? 'Creating account…' : 'Create account'}
      </button>

      <p className="small center">
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </div>
  )
}
