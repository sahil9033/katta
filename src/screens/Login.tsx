import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { EMAIL_DOMAIN } from '../data/constants'
import { Button } from '../components/ui/button'
import { IconButton } from '../components/ui/icon-button'
import { TextField } from '../components/ui/text-field'
import { Card, CardContent } from '../components/ui/card'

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
          <div style={{ alignSelf: 'flex-start' }}>
            <IconButton
              icon={<ArrowLeft size={20} strokeWidth={2} aria-hidden="true" />}
              label="Back"
              onClick={() => navigate('/')}
            />
          </div>

          <h1 className="heading" style={{ fontSize: 26 }}>
            Log in
          </h1>

          <Card>
            <CardContent>
              <div className="stack">
                <TextField
                  id="login-email"
                  label="College email"
                  type="email"
                  autoComplete="email"
                  placeholder={`you@${EMAIL_DOMAIN}`}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />

                <TextField
                  id="login-password"
                  label="Password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && submit()}
                />

                {error ? (
                  <p className="error-text" role="alert">
                    {error}
                  </p>
                ) : null}
                {notice ? <p className="small">{notice}</p> : null}

                <Button loading={busy} onClick={submit}>
                  {busy ? 'Logging in…' : 'Log in'}
                </Button>

                <Button variant="ghost" onClick={reset} disabled={busy}>
                  Forgot password?
                </Button>
              </div>
            </CardContent>
          </Card>

          <p className="small" style={{ textAlign: 'center' }}>
            New here? <Link to="/signup" style={{ fontWeight: 700 }}>Create account</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
