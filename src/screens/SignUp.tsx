import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { validateCollegeEmail } from '../lib/authErrors'
import { EMAIL_DOMAIN } from '../data/constants'
import { Button } from '../components/ui/button-clean'
import { IconButton } from '../components/ui/icon-button-clean'
import { TextField } from '../components/ui/text-field-clean'
import { Checkbox } from '../components/ui/checkbox-clean'
import { Card, CardContent, CardHeader } from '../components/ui/card-clean'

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
    <div className="shell auth-shell">
      <div className="shell__center auth-center">
        <div className="pad stack">
          <div style={{ alignSelf: 'flex-start' }}>
            <IconButton
              icon={<ArrowLeft size={20} strokeWidth={2} aria-hidden="true" />}
              label="Back"
              onClick={() => navigate('/')}
            />
          </div>

          <Card>
            <CardHeader
              title="Create your account"
              titleAs="h2"
              description={`Only verified @${EMAIL_DOMAIN} students can join.`}
            />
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
                <div className="auth-rule-list">
                  <p className="label">Community rules</p>
                <ul style={{ margin: 0, paddingLeft: 18 }} className="small">
                  <li>Be respectful to classmates, seniors, and faculty.</li>
                  <li>No spam, harassment, or fake event links.</li>
                  <li>Your email is private; chats are not end-to-end encrypted.</li>
                </ul>
                </div>
                <Checkbox
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  label="I agree to the community rules"
                />
                {error ? (
                  <p className="error-text" role="alert">
                    {error}
                  </p>
                ) : null}
                <Button loading={busy} onClick={submit}>
                  {busy ? 'Creating account…' : 'Create account'}
                </Button>
              </div>
            </CardContent>
          </Card>

          <p className="small" style={{ textAlign: 'center' }}>
            Already have an account? <Link to="/login" style={{ fontWeight: 700 }}>Log in</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
