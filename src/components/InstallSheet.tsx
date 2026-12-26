import { useEffect, useRef, useState } from 'react'
import { Download, PlusSquare, Share } from 'lucide-react'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import { INSTALL_PROMPT_EVENT } from '../lib/installPrompt'
import { Sheet } from './Sheet'
import { Button } from './ui/button-clean'
import { Card, CardContent } from './ui/card-clean'

const SNOOZE_KEY = 'katta_install_snooze_until'
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000

// Captured before the router can redirect a deep link, so we still know the
// visitor arrived from a shared/app link and not the landing page.
const INITIAL_PATH = typeof window === 'undefined' ? '/' : window.location.pathname

/**
 * Install flow:
 * - Desktop: no popup (left rail shows "Install app" when supported).
 * - Android: bottom sheet with Install (beforeinstallprompt) or menu steps.
 * - iPhone: bottom sheet with Share -> Add to Home Screen -> Open as Web App -> Add.
 * - In-app browsers: ask to open in Chrome or Safari first.
 * - Opens on mobile when a link is tapped, or straight away for shared deep links.
 * - Never shown when already installed; snoozes 7 days after "Continue in browser".
 */
export function InstallSheet() {
  const { installed, isIOS, isAndroid, isInApp, canInstall, promptInstall } = useInstallPrompt()
  const [open, setOpen] = useState(false)
  const openedByLink = useRef(false)

  const isMobile = isIOS || isAndroid || isInApp
  const snoozed = () => Date.now() < Number(localStorage.getItem(SNOOZE_KEY) ?? '0')

  // A mobile visitor who lands on a shared/deep link (not the landing page)
  // gets the install popup right away.
  useEffect(() => {
    if (installed || !isMobile) return
    if (INITIAL_PATH === '/') return
    if (snoozed()) return
    openedByLink.current = false
    setOpen(true)
  }, [installed, isMobile])

  // A tap on a link asks the popup to open (see requestInstallPrompt).
  useEffect(() => {
    const onRequest = () => {
      if (installed || !isMobile) return
      openedByLink.current = true
      setOpen(true)
    }
    window.addEventListener(INSTALL_PROMPT_EVENT, onRequest)
    return () => window.removeEventListener(INSTALL_PROMPT_EVENT, onRequest)
  }, [installed, isMobile])

  const dismiss = () => {
    // Only quiet the automatic popup; a tap is a clear signal, so don't snooze it.
    if (!openedByLink.current) {
      localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_MS))
    }
    setOpen(false)
  }

  if (installed || !open) return null

  return (
    <Sheet open={open} onClose={dismiss} title="Install Katta">
      <Card>
        <CardContent>
          <div className="stack">
            {isInApp ? (
              <>
                <p>
                  You opened Katta inside an in-app browser. Open this link in{' '}
                  <strong>{isIOS ? 'Safari' : 'Chrome'}</strong> first to install it cleanly.
                </p>
                <Button variant="secondary" onClick={dismiss}>
                  Continue in browser
                </Button>
              </>
            ) : isIOS ? (
              <>
                <p>Install Katta on your iPhone in four steps:</p>
                <ol style={{ margin: 0, paddingLeft: 20 }} className="stack--1">
                  <li>
                    Tap <Share size={15} strokeWidth={2} style={{ display: 'inline', verticalAlign: 'middle' }} />{' '}
                    <strong>Share</strong> in Safari.
                  </li>
                  <li>
                    Tap <PlusSquare size={15} strokeWidth={2} style={{ display: 'inline', verticalAlign: 'middle' }} />{' '}
                    <strong>Add to Home Screen</strong>.
                  </li>
                  <li>
                    Keep <strong>Open as Web App</strong> switched on.
                  </li>
                  <li>
                    Tap <strong>Add</strong>.
                  </li>
                </ol>
                <Button variant="secondary" onClick={dismiss}>
                  Continue in browser
                </Button>
              </>
            ) : (
              <>
                {canInstall ? (
                  <>
                    <p>Install Katta on your phone for one-tap access and offline reading.</p>
                    <Button
                      icon={<Download size={18} strokeWidth={2} aria-hidden="true" />}
                      onClick={async () => {
                        await promptInstall()
                        setOpen(false)
                      }}
                    >
                      Install
                    </Button>
                  </>
                ) : (
                  <>
                    <p>To install Katta on Android:</p>
                    <ol style={{ margin: 0, paddingLeft: 20 }} className="stack--1">
                      <li>Tap the browser menu (three dots) at the top right.</li>
                      <li>
                        Tap <strong>Add to Home screen</strong> or <strong>Install app</strong>.
                      </li>
                    </ol>
                  </>
                )}
                <Button variant="secondary" onClick={dismiss}>
                  Continue in browser
                </Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>
    </Sheet>
  )
}
