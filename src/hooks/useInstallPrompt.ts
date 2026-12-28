import { useCallback, useEffect, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import {
  getDeferredInstallPrompt,
  getIsAppInstalled,
  getInstallResult,
  type InstallResult,
  subscribeInstallState,
  requestInstallPrompt,
  triggerNativeInstall
} from '../lib/installPrompt'

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false
  if (Capacitor.isNativePlatform() || window.location.protocol === 'katta:') return true
  const iosStandalone = (window.navigator as unknown as { standalone?: boolean }).standalone
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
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

/** Detect Safari for browser-specific Home Screen instructions. */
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
  promptInstall: () => Promise<InstallResult>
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
    const modes = ['standalone', 'fullscreen', 'minimal-ui'].map((mode) => window.matchMedia(`(display-mode: ${mode})`))
    modes.forEach((mode) => mode.addEventListener('change', sync))
    window.addEventListener('pageshow', sync)
    sync()
    const unsubscribe = subscribeInstallState(sync)
    return () => {
      unsubscribe()
      modes.forEach((mode) => mode.removeEventListener('change', sync))
      window.removeEventListener('pageshow', sync)
    }
  }, [])

  const promptInstall = useCallback(async () => {
    if (detectStandalone() || getIsAppInstalled()) return 'installed' as const
    if (getDeferredInstallPrompt() && !detectInApp() && !detectIOSDevice()) {
      await triggerNativeInstall()
      const result = getInstallResult()
      if (result === 'dismissed' || result === 'error' || result === 'unavailable') {
        requestInstallPrompt(detectAndroid() ? 'android' : 'desktop')
      }
      return result
    }
    requestInstallPrompt(detectIOSDevice() ? 'ios' : detectAndroid() ? 'android' : 'desktop')
    return 'unavailable' as const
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
