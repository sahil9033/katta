import { useEffect, useRef, useState } from 'react'
import { Download, Monitor, PlusSquare, Share, Smartphone } from 'lucide-react'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import { INSTALL_PROMPT_EVENT, type InstallPlatform } from '../lib/installPrompt'
import { Sheet } from './Sheet'
import { Button } from './ui/button-clean'
import { Card, CardContent } from './ui/card-clean'

const SNOOZE_KEY = 'katta_install_snooze_until'
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000

/**
 * Special install popup:
 * - Automatically pops up on phone devices (iOS & Android) when not installed.
 * - Also opens for Android, iOS, or Desktop when triggered from the Landing page.
 * - Never shown automatically when already installed; snoozes 7 days after "Continue in browser".
 */
export function InstallSheet() {
  const { installed, isIOS, isIOSDevice, isAndroid, isInApp, canInstall, promptInstall } =
    useInstallPrompt()
  const [open, setOpen] = useState(false)
  const [forcedPlatform, setForcedPlatform] = useState<InstallPlatform | null>(null)
  const openedByTap = useRef(false)

  const isPhone = isIOSDevice || isAndroid || isInApp
  const snoozed = () => Date.now() < Number(localStorage.getItem(SNOOZE_KEY) ?? '0')

  // Automatically pop up when a phone device is detected (iOS or Android).
  useEffect(() => {
    if (installed || !isPhone) return
    if (snoozed()) return
    openedByTap.current = false
    setForcedPlatform(null)
    setOpen(true)
  }, [installed, isPhone])

  // Open on explicit tap (e.g. Landing page download button).
  useEffect(() => {
    const onRequest = (e: Event) => {
      const detail = (e as CustomEvent<{ platform?: InstallPlatform }>).detail
      const platform = detail?.platform ?? null
      if (!platform && (installed || !isPhone)) return
      if (canInstall) {
        void promptInstall()
        return
      }
      openedByTap.current = true
      setForcedPlatform(platform)
      setOpen(true)
    }
    window.addEventListener(INSTALL_PROMPT_EVENT, onRequest)
    return () => window.removeEventListener(INSTALL_PROMPT_EVENT, onRequest)
  }, [installed, isPhone, canInstall, promptInstall])

  // If native install prompt becomes ready while sheet is open from a tap, trigger it automatically.
  useEffect(() => {
    if (!open || !openedByTap.current || !canInstall) return
    setOpen(false)
    void promptInstall()
  }, [open, canInstall, promptInstall])

  const dismiss = () => {
    if (!openedByTap.current) {
      localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_MS))
    }
    setOpen(false)
  }

  if (!open || (installed && !forcedPlatform)) return null

  const showIOS = forcedPlatform === 'ios' || (!forcedPlatform && isIOSDevice)
  const showDesktop = forcedPlatform === 'desktop'

  return (
    <Sheet open={open} onClose={dismiss} title="Install Katta to Home Screen">
      <Card>
        <CardContent>
          <div className="stack">
            {!forcedPlatform && isInApp ? (
              <>
                <p>
                  You opened Katta inside an in-app browser. Open this link in{' '}
                  <strong>{isIOSDevice ? 'Safari' : 'Chrome'}</strong> to install Katta directly to
                  your Home Screen.
                </p>
                <Button variant="secondary" onClick={dismiss}>
                  Continue in browser
                </Button>
              </>
            ) : showIOS ? (
              <>
                <p>
                  {isIOSDevice && !isIOS && !forcedPlatform
                    ? 'Open Katta in Safari on your iPhone, then add it to your Home Screen:'
                    : 'Install Katta directly to your iPhone Home Screen:'}
                </p>
                <ol style={{ margin: 0, paddingLeft: 20 }} className="stack--1">
                  <li>
                    Tap{' '}
                    <Share
                      size={15}
                      strokeWidth={2}
                      style={{ display: 'inline', verticalAlign: 'middle' }}
                    />{' '}
                    <strong>Share</strong> in Safari.
                  </li>
                  <li>
                    Tap{' '}
                    <PlusSquare
                      size={15}
                      strokeWidth={2}
                      style={{ display: 'inline', verticalAlign: 'middle' }}
                    />{' '}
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
            ) : showDesktop ? (
              <>
                {canInstall ? (
                  <>
                    <p>Install Katta as a desktop app for quick launch and offline access.</p>
                    <Button
                      icon={<Monitor size={18} strokeWidth={2} aria-hidden="true" />}
                      onClick={async () => {
                        await promptInstall()
                        setOpen(false)
                      }}
                    >
                      Install Desktop App
                    </Button>
                  </>
                ) : (
                  <>
                    <p>Install Katta on your computer:</p>
                    <ol style={{ margin: 0, paddingLeft: 20 }} className="stack--1">
                      <li>Open this page in Chrome or Microsoft Edge.</li>
                      <li>
                        Click the <strong>Install</strong> icon in the right side of the address
                        bar (or Menu → <strong>Cast, save, and share → Install Katta</strong>).
                      </li>
                    </ol>
                  </>
                )}
                <Button variant="secondary" onClick={dismiss}>
                  Continue in browser
                </Button>
              </>
            ) : (
              <>
                {canInstall ? (
                  <>
                    <p>Install Katta directly to your Android Home Screen for one-tap access.</p>
                    <Button
                      icon={<Download size={18} strokeWidth={2} aria-hidden="true" />}
                      onClick={async () => {
                        await promptInstall()
                        setOpen(false)
                      }}
                    >
                      Install to Home Screen
                    </Button>
                  </>
                ) : (
                  <>
                    <p>Install Katta directly to your Android Home Screen:</p>
                    <ol style={{ margin: 0, paddingLeft: 20 }} className="stack--1">
                      <li>
                        Tap the <Smartphone size={14} style={{ display: 'inline', verticalAlign: 'middle' }} />{' '}
                        Chrome menu (three dots) at the top right.
                      </li>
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
