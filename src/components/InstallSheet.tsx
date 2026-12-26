import { useState, type ReactNode } from 'react'
import { Check, Copy, Download, MoreVertical, Plus, Share, Smartphone } from 'lucide-react'
import { Sheet } from './Sheet'
import { useInstallPrompt } from '../hooks/useInstallPrompt'

function Step({ n, icon, children }: { n: number; icon: ReactNode; children: ReactNode }) {
  return (
    <div className="install-step">
      <span className="install-step__num" aria-hidden="true">{n}</span>
      <span className="grow">
        <span className="body" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
          {icon}
          {children}
        </span>
      </span>
    </div>
  )
}

function CopyLinkButton() {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* clipboard may be blocked; the URL is visible below anyway */
    }
  }
  return (
    <button className="btn btn--outline" onClick={copy}>
      {copied ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
      {copied ? 'Link copied' : 'Copy link'}
    </button>
  )
}

interface InstallSheetProps {
  open: boolean
  onClose: () => void
}

/**
 * One install sheet used everywhere. It never blocks content: the parent decides
 * when to show it. Android gets the real install box, iPhone gets picture steps,
 * and in-app browsers are told to open in Safari or Chrome.
 */
export function InstallSheet({ open, onClose }: InstallSheetProps) {
  const { isIOS, isAndroid, isInApp, canInstall, promptInstall } = useInstallPrompt()

  let title = 'Install Katta'
  let body: ReactNode

  if (isInApp) {
    title = 'Open in Safari or Chrome'
    body = (
      <div className="stack">
        <p className="body">
          You are in an in-app browser. Tap the menu and choose “Open in browser”, then add Katta to
          your home screen.
        </p>
        <CopyLinkButton />
        <p className="caption">{window.location.origin}</p>
      </div>
    )
  } else if (isIOS) {
    body = (
      <div className="install-steps">
        <Step n={1} icon={<Share size={18} aria-hidden="true" />}>
          Tap the Share button in Safari.
        </Step>
        <Step n={2} icon={<Plus size={18} aria-hidden="true" />}>
          Choose “Add to Home Screen”.
        </Step>
        <Step n={3} icon={<Smartphone size={18} aria-hidden="true" />}>
          Open Katta from your home screen.
        </Step>
        <p className="caption">Notifications need iOS 16.4 or later, and only work once installed.</p>
      </div>
    )
  } else if (isAndroid && canInstall) {
    body = (
      <div className="stack">
        <button
          className="btn"
          onClick={async () => {
            await promptInstall()
            onClose()
          }}
        >
          <Download size={18} aria-hidden="true" /> Install Katta
        </button>
        <button className="btn btn--ghost" onClick={onClose}>
          Continue in browser
        </button>
      </div>
    )
  } else {
    body = (
      <div className="stack">
        <p className="body">Open Katta in your phone's browser to install it.</p>
        <div className="install-steps">
          <Step n={1} icon={<Smartphone size={18} aria-hidden="true" />}>
            Open this page on your phone.
          </Step>
          <Step n={2} icon={<MoreVertical size={18} aria-hidden="true" />}>
            Open the browser menu.
          </Step>
          <Step n={3} icon={<Plus size={18} aria-hidden="true" />}>
            Tap “Install app” or “Add to Home screen”.
          </Step>
        </div>
      </div>
    )
  }

  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {body}
    </Sheet>
  )
}
