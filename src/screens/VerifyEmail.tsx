import { useEffect, useState } from 'react'
import { MailCheck } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { Button } from '../components/ui/button-clean'
import { Card, CardContent } from '../components/ui/card-clean'

export function VerifyEmail() {
  const { firebaseUser, resendVerification, reloadUser, logOut } = useAuth()
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const checkNow = () => {
      void reloadUser().catch(() => {})
    }
    const timer = window.setInterval(checkNow, 3000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') checkNow()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [reloadUser])

  const check = async () => {
    setBusy(true)
    setMessage(null)
    try {
      const ok = await reloadUser()
      if (!ok) {
        setMessage('Still not verified. Open the link in your inbox, then tap again.')
      }
    } catch {
      setMessage('Could not check status. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const resend = async () => {
    setBusy(true)
    try {
      await resendVerification()
      setMessage('Verification link sent again.')
    } catch {
      setMessage('Could not send the link. Wait a minute and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="shell auth-shell">
      <div className="shell__center auth-center">
        <Card>
          <CardContent>
            <div className="stack">
              <MailCheck size={36} strokeWidth={2} aria-hidden="true" />
              <h1 className="heading" style={{ fontSize: 24 }}>
                Check your email
              </h1>
              <p>
                We sent a verification link to <strong>{firebaseUser?.email}</strong>. Open the link in
                your inbox and you will enter Katta automatically.
              </p>
              {message ? <p className="small">{message}</p> : null}

              <Button loading={busy} onClick={check}>
                {busy ? 'Checking…' : 'I have verified'}
              </Button>
              <Button variant="secondary" onClick={resend} disabled={busy}>
                Resend link
              </Button>
              <Button variant="ghost" onClick={logOut}>
                Log out
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
