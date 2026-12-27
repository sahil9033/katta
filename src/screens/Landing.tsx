import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CheckCircle2, Download, Laptop, Smartphone } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { EMAIL_DOMAIN } from '../data/constants'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import { requestInstallPrompt, triggerNativeInstall, waitForInstallPrompt } from '../lib/installPrompt'
import { Button } from '../components/ui/button-clean'
import { TextField } from '../components/ui/text-field-clean'
import '../styles/landing.css'

export function Landing() {
  const { signIn, signInWithGoogle } = useAuth()
  const navigate = useNavigate()

  const { installed, isIOSDevice, isAndroid, canInstall, promptInstall } = useInstallPrompt()
  const [installing, setInstalling] = useState(false)
  const detectedPlatform: 'android' | 'ios' | 'desktop' = isIOSDevice
    ? 'ios'
    : isAndroid
      ? 'android'
      : 'desktop'
  const detectedLabel = isIOSDevice ? 'iPhone' : isAndroid ? 'Android' : 'Desktop'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [googleBusy, setGoogleBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleAutoInstall = async () => {
    if (installed || installing) return
    if (canInstall) {
      await promptInstall()
      return
    }
    if (!isIOSDevice) {
      setInstalling(true)
      const ready = await waitForInstallPrompt(1500)
      setInstalling(false)
      if (ready) {
        await triggerNativeInstall()
        return
      }
    }
    requestInstallPrompt(detectedPlatform)
  }

  const handleGoogleLogin = async () => {
    setError(null)
    setGoogleBusy(true)
    try {
      await signInWithGoogle()
      navigate('/', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.')
    } finally {
      setGoogleBusy(false)
    }
  }

  const handleEmailLogin = async () => {
    setError(null)
    setBusy(true)
    try {
      await signIn(email, password)
      navigate('/', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="vpp-split">
      {/* Left hero brand panel (matches split-screen reference, adapted to VPP Katta) */}
      <section className="vpp-split__hero" aria-label="VPP Katta overview">
        <div className="vpp-split__hero-inner">
          <div className="vpp-brand">
            <span className="dl-brand__mark" aria-hidden="true">
              K
            </span>
            <span className="vpp-brand__name">VPP Katta</span>
          </div>

          <div className="vpp-hero-copy">
            <h1 className="vpp-hero-title">
              Your campus.
              <br />
              Only your campus.
            </h1>
            <div className="vpp-verified-pill">
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>Verified VPP student · @{EMAIL_DOMAIN}</span>
            </div>
            <p className="vpp-hero-sub">
              Campus photo feed, Talk channels, Doubts, Notes, Events, and Teams for VPP students.
            </p>
          </div>

          {/* 1-click auto-detect download for all platforms */}
          <div className="vpp-download-box">
            <div className="vpp-download-box__head">
              <strong>Download Katta App</strong>
              <span className="small">Android · iPhone · Windows / Desktop</span>
            </div>
            <div className="vpp-download-actions">
              <button
                type="button"
                className="dl-btn dl-btn--primary"
                style={{ minHeight: 44, width: '100%', justifyContent: 'center' }}
                onClick={() => void handleAutoInstall()}
                disabled={installing || installed}
              >
                <Download size={16} aria-hidden="true" />
                <span>
                  {installed
                    ? `Installed on ${detectedLabel}`
                    : installing
                      ? `Downloading for ${detectedLabel}…`
                      : `Download for ${detectedLabel}`}
                </span>
              </button>
              <div className="vpp-platform-row" aria-label="Supported platforms">
                <button
                  type="button"
                  className="vpp-platform-chip"
                  onClick={() => void handleAutoInstall()}
                >
                  <Smartphone size={14} aria-hidden="true" /> Android
                </button>
                <button
                  type="button"
                  className="vpp-platform-chip"
                  onClick={() => requestInstallPrompt('ios')}
                >
                  <Smartphone size={14} aria-hidden="true" /> iPhone
                </button>
                <button
                  type="button"
                  className="vpp-platform-chip"
                  onClick={() => void handleAutoInstall()}
                >
                  <Laptop size={14} aria-hidden="true" /> Windows / Mac
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Right auth panel — Gmail / @pvppcoe.ac.in login only */}
      <section className="vpp-split__auth" aria-label="Sign in">
        <div className="vpp-auth-card">
          <div className="vpp-auth-brand">
            <span className="dl-brand__mark" aria-hidden="true">
              K
            </span>
            <span>VPP Katta</span>
          </div>

          <div className="stack--1">
            <h2 className="heading" style={{ fontSize: 28 }}>
              Welcome back
            </h2>
            <p className="small">
              Sign in with your VPP college Gmail (<code>@{EMAIL_DOMAIN}</code>).
            </p>
          </div>

          <button
            type="button"
            className="vpp-google-btn"
            onClick={() => void handleGoogleLogin()}
            disabled={googleBusy}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>{googleBusy ? 'Signing in…' : `Sign in with Google (@${EMAIL_DOMAIN})`}</span>
          </button>

          <div className="vpp-divider" role="separator">
            <span>Or continue with college email</span>
          </div>

          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              void handleEmailLogin()
            }}
          >
            <TextField
              id="landing-email"
              label="VPP College Email"
              type="email"
              autoComplete="email"
              placeholder={`you@${EMAIL_DOMAIN}`}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <TextField
              id="landing-password"
              label="Password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />

            {error ? (
              <p className="error-text" role="alert">
                {error}
              </p>
            ) : null}

            <Button type="submit" loading={busy} style={{ width: '100%', minHeight: 46 }}>
              Sign in with Email
            </Button>
          </form>

          <div className="row between wrap" style={{ gap: 8 }}>
            <Link to="/signup" className="small" style={{ fontWeight: 600 }}>
              New to VPP Katta? Create account
            </Link>
            <Link to="/login" className="small">
              Forgot password?
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}
