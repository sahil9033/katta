import { useEffect, useState } from 'react'
import { InstallSheet } from './InstallSheet'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import { isInstallSnoozed, snoozeInstall } from '../lib/install'

/**
 * Offers the install sheet a few seconds after the app loads on a phone.
 * It never blocks content, and once dismissed it stays quiet for seven days.
 */
export function InstallPopup() {
  const { installed, isIOS, isAndroid, isInApp } = useInstallPrompt()
  const [visible, setVisible] = useState(false)

  const eligible = !installed && (isIOS || isAndroid || isInApp)

  useEffect(() => {
    if (!eligible || isInstallSnoozed()) return
    const timer = setTimeout(() => setVisible(true), 3500)
    return () => clearTimeout(timer)
  }, [eligible])

  const close = () => {
    snoozeInstall()
    setVisible(false)
  }

  return <InstallSheet open={visible} onClose={close} />
}
