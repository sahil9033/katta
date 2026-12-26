import { useCallback, useEffect, useState } from 'react'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false
  const iosStandalone = (window.navigator as unknown as { standalone?: boolean }).standalone
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    window.matchMedia('(display-mode: minimal-ui)').matches ||
    iosStandalone === true
  )
}

function ua(): string {
  return typeof navigator === 'undefined' ? '' : navigator.userAgent
}

function detectIOSDevice(): boolean {
  if (typeof navigator === 'undefined') return false
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent)
  const iPadOS = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1
  return isIOS || iPadOS
}

function detectAndroid(): boolean {
  return /Android/i.test(ua())
}

/** In-app browsers (Instagram, Facebook, LinkedIn…) cannot add to Home Screen. */
function detectInApp(): boolean {
  const t = ua()
  return /(FBAN|FBAV|FB_IAB|Instagram|Line\/|Twitter|MicroMessenger|LinkedInApp|Pinterest|SnapChat|; wv\))/i.test(
    t
  )
}

/** Only Safari on iPhone/iPad can add to the Home Screen. */
function detectIOSSafari(): boolean {
  if (!detectIOSDevice()) return false
  return /^((?!chrome|android|crios|fxios|edgios|opios).)*safari/i.test(ua())
}

export interface InstallState {
  installed: boolean
  isIOS: boolean
  isIOSDevice: boolean
  isAndroid: boolean
  isInApp: boolean
  canInstall: boolean
  promptInstall: () => Promise<void>
}

/** Handles the PWA install box on Android and the Add-to-Home-Screen steps on iPhone. */
export function useInstallPrompt(): InstallState {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState(detectStandalone())

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setDeferred(e as BeforeInstallPromptEvent)
    }
    const onInstalled = () => setInstalled(true)
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  const promptInstall = useCallback(async () => {
    if (!deferred) return
    await deferred.prompt()
    await deferred.userChoice
    setDeferred(null)
  }, [deferred])

  return {
    installed,
    isIOS: detectIOSSafari(),
    isIOSDevice: detectIOSDevice(),
    isAndroid: detectAndroid(),
    isInApp: detectInApp(),
    canInstall: Boolean(deferred),
    promptInstall
  }
}
