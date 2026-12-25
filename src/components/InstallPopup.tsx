import { useEffect, useState } from 'react'
import { Download, Share, X } from 'lucide-react'
import { Sheet } from './Sheet'
import { useInstallPrompt } from '../hooks/useInstallPrompt'

const DISMISSED_KEY = 'katta-install-dismissed'

/**
 * Auto-shows a bottom-sheet install prompt 3 seconds after the app first loads.
 * Respects the dismissed flag in localStorage so it never re-appears after the
 * user taps "Not now" or completes the install.
 */
export function InstallPopup() {
  const { installed, isIOS, canInstall, promptInstall } = useInstallPrompt()
  const [visible, setVisible] = useState(false)
  const [iosSteps, setIosSteps] = useState(false)

  const shouldShow = !installed && (canInstall || isIOS)

  useEffect(() => {
    if (!shouldShow) return
    if (localStorage.getItem(DISMISSED_KEY)) return

    const timer = setTimeout(() => setVisible(true), 3000)
    return () => clearTimeout(timer)
  }, [shouldShow])

  const dismiss = () => {
    localStorage.setItem(DISMISSED_KEY, '1')
    setVisible(false)
  }

  const handleInstall = async () => {
    if (isIOS) {
      setIosSteps(true)
      return
    }
    await promptInstall()
    localStorage.setItem(DISMISSED_KEY, '1')
    setVisible(false)
  }

  return (
    <>
      <Sheet open={visible} onClose={dismiss} title="">
        <div className="stack" style={{ paddingBottom: 'var(--sp-1)' }}>
          {/* App icon + header */}
          <div className="row" style={{ gap: 'var(--sp-2)', alignItems: 'flex-start' }}>
            <div className="app-icon" aria-hidden="true">K</div>
            <div className="stack" style={{ gap: '0.25rem', flex: 1 }}>
              <p className="card-title">Add Katta to your phone</p>
              <p className="small" style={{ color: 'var(--muted)' }}>
                Install for the full experience — works offline, opens instantly.
              </p>
            </div>
            <button className="iconbtn" onClick={dismiss} aria-label="Dismiss install prompt">
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <div className="stack" style={{ marginTop: 'var(--sp-1)' }}>
            <button className="btn" onClick={handleInstall}>
              {isIOS ? (
                <><Share size={18} aria-hidden="true" /> Add to iPhone</>
              ) : (
                <><Download size={18} aria-hidden="true" /> Install on Android</>
              )}
            </button>
            <button className="btn btn--ghost" onClick={dismiss}>
              Not now
            </button>
          </div>
        </div>
      </Sheet>

      {/* iOS step-by-step sub-sheet */}
      <Sheet open={iosSteps} onClose={() => setIosSteps(false)} title="Add Katta to Home Screen">
        <div className="stack">
          <ol className="stack" style={{ paddingLeft: '1.25rem', listStyleType: 'decimal' }}>
            <li className="body">Open this page in <strong>Safari</strong>.</li>
            <li className="body">Tap the <strong>Share</strong> button at the bottom.</li>
            <li className="body">Tap <strong>"Add to Home Screen"</strong>.</li>
            <li className="body">Tap <strong>Add</strong> in the top right.</li>
          </ol>
          <p className="small" style={{ color: 'var(--muted)' }}>
            Requires iOS 16.4 or later for notification support.
          </p>
          <button className="btn" onClick={() => { setIosSteps(false); dismiss() }}>
            Got it
          </button>
        </div>
      </Sheet>
    </>
  )
}
