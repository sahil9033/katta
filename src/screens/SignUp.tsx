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
  const [agreed, setAgreed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    setError(null)
    const validation = validateCollegeEmail(email)
    if (validation) return setError(validation)
    if (!agreed) return setError('Please accept the community rules to continue.')

    setBusy(true)
    try {
      await signUp(email, password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create account.')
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
            Create your account
          </h1>
          <p className="small">Only verified @{EMAIL_DOMAIN} students can join.</p>

          <div>
            <label className="label" htmlFor="signup-email">
              College email
            </label>
            <input
              id="signup-email"
              className="field"
              type="email"
              autoComplete="email"
              placeholder={`you@${EMAIL_DOMAIN}`}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="signup-password">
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
          </div>

          <div
            style={{
              padding: 12,
              border: '1px solid var(--line)',
              borderRadius: 'var(--radius-btn)'
            }}
            className="stack--1"
          >
            <p style={{ fontWeight: 700, fontSize: 14 }}>Community rules</p>
            <ul style={{ margin: 0, paddingLeft: 18 }} className="small">
              <li>Be respectful to classmates, seniors, and faculty.</li>
              <li>No spam, harassment, or fake event links.</li>
              <li>Your email is private; chats are not end-to-end encrypted.</li>
            </ul>
            <label className="row" style={{ marginTop: 6, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
              />
              <span style={{ fontSize: 14 }}>I agree to the community rules</span>
            </label>
          </div>

          {error ? (
            <p className="error-text" role="alert">
              {error}
            </p>
          ) : null}

          <button className="btn" onClick={submit} disabled={busy}>
            {busy ? 'Creating account…' : 'Create account'}
          </button>

          <p className="small" style={{ textAlign: 'center' }}>
            Already have an account? <Link to="/login" style={{ fontWeight: 700 }}>Log in</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
