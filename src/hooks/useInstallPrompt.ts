import { useCallback, useEffect, useState } from 'react'
import {
  getDeferredInstallPrompt,
  getIsAppInstalled,
  subscribeInstallState,
  triggerNativeInstall
} from '../lib/installPrompt'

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

/** Handles the PWA install box on Android/Desktop and the Add-to-Home-Screen steps on iPhone. */
export function useInstallPrompt(): InstallState {
  const [canInstall, setCanInstall] = useState(() => Boolean(getDeferredInstallPrompt()))
  const [installed, setInstalled] = useState(() => detectStandalone() || getIsAppInstalled())

  useEffect(() => {
    const sync = () => {
      setCanInstall(Boolean(getDeferredInstallPrompt()))
      setInstalled(detectStandalone() || getIsAppInstalled())
    }
    sync()
    return subscribeInstallState(sync)
  }, [])

  const promptInstall = useCallback(async () => {
    await triggerNativeInstall()
  }, [])

  return {
    installed,
    isIOS: detectIOSSafari(),
    isIOSDevice: detectIOSDevice(),
    isAndroid: detectAndroid(),
    isInApp: detectInApp(),
    canInstall,
    promptInstall
  }
}
