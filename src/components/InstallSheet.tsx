import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Download, Monitor, PlusSquare, Share, Smartphone } from 'lucide-react'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import { INSTALL_PROMPT_EVENT, type InstallPlatform } from '../lib/installPrompt'
import { Sheet } from './Sheet'
import { Button } from './ui/button-clean'
import { Card, CardContent } from './ui/card-clean'

/**
 * Special install popup:
 * - Opens only on an explicit install request, with device-specific instructions.
 * - Never interrupts login or an installed-app launch.
 * - "Continue in browser" focuses login but keeps the landing Install option visible.
 */
export function InstallSheet() {
  const { installed, isIOS, isIOSDevice, isAndroid, isInApp, canInstall, promptInstall } =
    useInstallPrompt()
  const [open, setOpen] = useState(false)
  const [forcedPlatform, setForcedPlatform] = useState<InstallPlatform | null>(null)
  const { pathname } = useLocation()
  const [feedback, setFeedback] = useState<string | null>(null)
  const [installing, setInstalling] = useState(false)

  // Installation instructions are opt-in; never interrupt login or an app launch.
  useEffect(() => {
    setOpen(false)
  }, [pathname])

  // All devices use browser installation; iOS requires Home Screen instructions.
  useEffect(() => {
    const onRequest = (e: Event) => {
      const detail = (e as CustomEvent<{ platform?: InstallPlatform }>).detail
      const platform = detail?.platform ?? null
      if (installed) return
      setFeedback(null)
      setForcedPlatform(platform ?? (isIOSDevice ? 'ios' : isAndroid ? 'android' : 'desktop'))
      setOpen(true)
    }
    window.addEventListener(INSTALL_PROMPT_EVENT, onRequest)
    return () => window.removeEventListener(INSTALL_PROMPT_EVENT, onRequest)
  }, [installed, isIOSDevice, isAndroid])

  // A native install prompt must be opened by a fresh button click, never an effect.
  useEffect(() => {
    if (installed) setOpen(false)
  }, [installed])

  useEffect(() => {
    const close = () => setOpen(false)
    window.addEventListener('katta:continue-browser', close)
    return () => window.removeEventListener('katta:continue-browser', close)
  }, [])

  const dismiss = () => {
    setOpen(false)
  }
  const continueInBrowser = () => {
    dismiss()
    window.dispatchEvent(new CustomEvent('katta:continue-browser'))
  }
  const installFromClick = async () => {
    if (installing) return
    setInstalling(true)
    try {
      const result = await promptInstall()
      setFeedback(result === 'accepted'
        ? 'Installation requested. Wait for your browser to finish, then open Katta from your Home Screen or app drawer.'
        : result === 'dismissed' ? 'Installation cancelled. You can continue in your browser.'
        : result === 'error' ? 'The browser could not start installation. Try its Install app menu.'
        : result === 'unavailable' ? 'Use your browser’s Install app or Add to Home Screen menu.' : null)
    } finally {
      setInstalling(false)
    }
  }

  if (!open || installed) return null

  const showIOS = forcedPlatform === 'ios' || (!forcedPlatform && isIOSDevice)
  const showDesktop = forcedPlatform === 'desktop'

  return (
    <Sheet open={open} onClose={dismiss} title="Install Katta to Home Screen">
      <Card>
        <CardContent>
          <div className="stack">
            {feedback ? <p role="status" aria-live="polite">{feedback}</p> : null}
            {isInApp ? (
              <>
                <p>
                  You opened Katta inside an in-app browser. Open this link in{' '}
                  <strong>{isIOSDevice ? 'Safari' : 'Chrome'}</strong> to install Katta directly to
                  your Home Screen.
                </p>
                <Button variant="secondary" onClick={continueInBrowser}>
                  Continue in browser
                </Button>
              </>
            ) : showIOS ? (
              <>
                <p>
                  {isIOSDevice && !isIOS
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
                    If shown, keep <strong>Open as Web App</strong> switched on.
                  </li>
                  <li>
                    Tap <strong>Add</strong>.
                  </li>
                </ol>
                <Button variant="secondary" onClick={continueInBrowser}>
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
                      disabled={installing}
                      onClick={() => void installFromClick()}
                    >
                      Install Desktop App
                    </Button>
                  </>
                ) : (
                  <p>
                    In Chrome or Edge, choose <strong>Install Katta</strong> from the address bar or menu. On supported macOS Safari, choose <strong>File → Add to Dock</strong>. If your browser has no installation option, open this site in Chrome or Edge, or continue in the browser.
                  </p>
                )}
                <Button variant="secondary" onClick={continueInBrowser}>
                  Continue in browser
                </Button>
              </>
            ) : (
              <>
                {canInstall ? (
                  <>
                    <p>Tap below, then tap <strong>Install</strong> in your browser’s confirmation dialog. Android will add Katta to your Home Screen or app drawer. Installation may take a moment.</p>
                    <Button
                      icon={<Download size={18} strokeWidth={2} aria-hidden="true" />}
                      disabled={installing}
                      onClick={() => void installFromClick()}
                    >
                      Install to Home Screen
                    </Button>
                  </>
                ) : (
                  <p>
                    Tap your browser&apos;s menu and choose <strong>Install app</strong> or{' '}
                    <strong>Add to Home screen</strong>.
                  </p>
                )}
                <Button variant="secondary" onClick={continueInBrowser}>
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
