import { useState } from 'react'
import { Download, Share } from 'lucide-react'
import { Sheet } from './Sheet'
import { useInstallPrompt } from '../hooks/useInstallPrompt'

/**
 * Install buttons. Hidden once the app is already installed.
 * iPhone has no one-tap install, so we show the steps instead.
 */
export function InstallButtons() {
  const { installed, isIOS, canInstall, promptInstall } = useInstallPrompt()
  const [showSteps, setShowSteps] = useState(false)

  if (installed) return null

  return (
    <div className="stack">
      {isIOS ? (
        <button className="btn" onClick={() => setShowSteps(true)}>
          <Share size={18} aria-hidden="true" /> Add to iPhone
        </button>
      ) : (
        <button
          className="btn"
          onClick={() => (canInstall ? promptInstall() : setShowSteps(true))}
        >
          <Download size={18} aria-hidden="true" /> Install on Android
        </button>
      )}

      <Sheet open={showSteps} onClose={() => setShowSteps(false)} title="Add Katta to your Home Screen">
        {isIOS ? (
          <ol className="stack" style={{ paddingLeft: '1.25rem' }}>
            <li>Open this page in Safari.</li>
            <li>Tap the Share button.</li>
            <li>Tap “Add to Home Screen”.</li>
          </ol>
        ) : (
          <ol className="stack" style={{ paddingLeft: '1.25rem' }}>
            <li>Open the browser menu (⋮).</li>
            <li>Tap “Install app” or “Add to Home screen”.</li>
          </ol>
        )}
      </Sheet>
    </div>
  )
}
