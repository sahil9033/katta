import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { validateCollegeEmail } from '../lib/authErrors'
import { EMAIL_DOMAIN } from '../data/constants'
import { Button } from '../components/ui/button'
import { IconButton } from '../components/ui/icon-button'
import { TextField } from '../components/ui/text-field'
import { Switch } from '../components/ui/switch'
import { Card, CardContent, CardHeader } from '../components/ui/card'

export function SignUp() {
  const { signUp } = useAuth()
  const navigate = useNavigate()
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
          <div style={{ alignSelf: 'flex-start' }}>
            <IconButton
              icon={<ArrowLeft size={20} strokeWidth={2} aria-hidden="true" />}
              label="Back"
              onClick={() => navigate('/')}
            />
          </div>

          <h1 className="heading" style={{ fontSize: 26 }}>
            Create your account
          </h1>
          <p className="small">Only verified @{EMAIL_DOMAIN} students can join.</p>

          <Card>
            <CardContent>
              <div className="stack">
                <TextField
                  id="signup-email"
                  label="College email"
                  type="email"
                  autoComplete="email"
                  placeholder={`you@${EMAIL_DOMAIN}`}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />

                <TextField
                  id="signup-password"
                  label="Password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="At least 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && submit()}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader title="Community rules" titleAs="p" />
            <CardContent>
              <div className="stack--1">
                <ul style={{ margin: 0, paddingLeft: 18 }} className="small">
                  <li>Be respectful to classmates, seniors, and faculty.</li>
                  <li>No spam, harassment, or fake event links.</li>
                  <li>Your email is private; chats are not end-to-end encrypted.</li>
                </ul>
                <Switch
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  label="I agree to the community rules"
                />
              </div>
            </CardContent>
          </Card>

          {error ? (
            <p className="error-text" role="alert">
              {error}
            </p>
          ) : null}

          <Button loading={busy} onClick={submit}>
            {busy ? 'Creating account…' : 'Create account'}
          </Button>

          <p className="small" style={{ textAlign: 'center' }}>
            Already have an account? <Link to="/login" style={{ fontWeight: 700 }}>Log in</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
