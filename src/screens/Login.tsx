import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Mail } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { EMAIL_DOMAIN } from '../data/constants'

/**
 * Password-first sign-in (plan §5.3). The one-tap email link stays available
 * as a fallback, and is the only path shown when arriving from a sign-in link.
 */
export function Login() {
  const { signIn, sendEmailLink, completeEmailLink, sendPasswordReset, pendingEmailLink } =
    useAuth()
  const navigate = useNavigate()
  const [mode, setMode] = useState<'password' | 'link'>('password')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const usingLink = pendingEmailLink || mode === 'link'

  const submitLink = async () => {
    setError(null)
    setNotice(null)
    setBusy(true)
    try {
      if (pendingEmailLink) {
        await completeEmailLink(email)
        navigate('/today', { replace: true })
      } else {
        await sendEmailLink(email)
        setNotice(
          `Sign-in link sent to ${email.trim().toLowerCase()}. Check your inbox (and spam) and open the link to log in.`
        )
      }
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const submitPassword = async () => {
    setError(null)
    setNotice(null)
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

  const handleResetPassword = async () => {
    setError(null)
    setNotice(null)
    setBusy(true)
    try {
      await sendPasswordReset(email)
      setNotice(`Password reset link sent to ${email.trim().toLowerCase()}.`)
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
        <h1 className="large-title">{pendingEmailLink ? 'Confirm your email' : 'Log in'}</h1>
        <p className="small">
          {pendingEmailLink
            ? 'Enter your college email to finish signing in with your link.'
            : 'Use your college email and password. No password? We can email you a one-tap link.'}
        </p>
      </div>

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
          onKeyDown={(e) => {
            if (e.key === 'Enter' && usingLink) void submitLink()
          }}
        />

        {!usingLink ? (
          <>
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
              onKeyDown={(e) => {
                if (e.key === 'Enter') void submitPassword()
              }}
            />
          </>
        ) : null}

        {error ? (
          <p className="error-text" role="alert">
            {error}
          </p>
        ) : null}
        {notice ? (
          <p className="notice" role="status">
            {notice}
          </p>
        ) : null}
      </div>

      {usingLink ? (
        <button className="btn" onClick={() => void submitLink()} disabled={busy}>
          <Mail size={18} aria-hidden="true" style={{ marginRight: '0.4rem' }} />
          {busy
            ? pendingEmailLink
              ? 'Signing in…'
              : 'Sending link…'
            : pendingEmailLink
              ? 'Complete sign in'
              : 'Email me a sign-in link'}
        </button>
      ) : (
        <button className="btn" onClick={() => void submitPassword()} disabled={busy}>
          {busy ? 'Logging in…' : 'Log in'}
        </button>
      )}

      {!pendingEmailLink ? (
        <div className="stack stack--1">
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => void handleResetPassword()}
            disabled={busy || !email}
          >
            Forgot password? Send reset link
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => {
              setMode(usingLink ? 'password' : 'link')
              setError(null)
              setNotice(null)
            }}
            disabled={busy}
          >
            {mode === 'link' ? 'Use a password instead' : 'Email me a one-tap sign-in link'}
          </button>
        </div>
      ) : null}

      <p className="small center">
        New here? <Link to="/signup">Create an account</Link>
      </p>
    </div>
  )
}
