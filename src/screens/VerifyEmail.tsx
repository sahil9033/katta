import { useState } from 'react'
import { MailCheck } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

/** Shown while the account is locked until the email link is clicked. */
export function VerifyEmail() {
  const { firebaseUser, resendVerification, reloadUser, logOut } = useAuth()
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const check = async () => {
    setBusy(true)
    setMessage(null)
    await reloadUser()
    setBusy(false)
    setMessage('Still not verified. Open the link in your inbox, then try again.')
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
    <div className="app">
      <div className="screen stack stack--3" style={{ paddingTop: 'var(--sp-5)' }}>
        <MailCheck size={40} aria-hidden="true" style={{ color: 'var(--accent)' }} />
        <h1 className="large-title">Check your email</h1>
        <p className="body">
          We sent a verification link to <strong>{firebaseUser?.email}</strong>. Your account stays
          locked until you open it.
        </p>
        {message ? <p className="notice">{message}</p> : null}

        <button className="btn" onClick={check} disabled={busy}>
          {busy ? 'Checking…' : 'I have verified'}
        </button>
        <button className="btn btn--ghost" onClick={resend} disabled={busy}>
          Resend link
        </button>
        <button className="btn btn--ghost" onClick={logOut}>
          Log out
        </button>
      </div>
    </div>
  )
}
