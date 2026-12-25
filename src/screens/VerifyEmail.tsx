import { useEffect, useState } from 'react'
import { MailCheck } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

/** Shown while the account is locked until the email link is clicked. */
export function VerifyEmail() {
  const { firebaseUser, resendVerification, reloadUser, logOut } = useAuth()
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // Automatically log the user in as soon as they click the verification link in their mail.
  useEffect(() => {
    let active = true
    const checkNow = async () => {
      if (!active) return
      try {
        await reloadUser()
      } catch {
        // Ignore transient network errors while polling.
      }
    }

    const timer = window.setInterval(checkNow, 3000)
    const onFocus = () => {
      void checkNow()
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void checkNow()
    }

    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      active = false
      window.clearInterval(timer)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [reloadUser])

  const check = async () => {
    setBusy(true)
    setMessage(null)
    try {
      const verified = await reloadUser()
      if (!verified) {
        setMessage('Still not verified. Open the link in your inbox, then try again.')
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
    <div className="app">
      <div className="screen stack stack--3" style={{ paddingTop: 'var(--sp-5)' }}>
        <MailCheck size={40} aria-hidden="true" style={{ color: 'var(--accent)' }} />
        <h1 className="large-title">Check your email</h1>
        <p className="body">
          We sent a verification link to <strong>{firebaseUser?.email}</strong>. Open the link in
          your inbox and you will be logged in automatically.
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
