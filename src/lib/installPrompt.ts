export type InstallPlatform = 'android' | 'ios' | 'desktop'

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/** Event fired when a tap/click should surface the app install popup. */
export const INSTALL_PROMPT_EVENT = 'katta:install-prompt'

let deferredPrompt: BeforeInstallPromptEvent | null = null
export type InstallResult = 'accepted' | 'dismissed' | 'unavailable' | 'installed' | 'error'
let lastInstallResult: InstallResult = 'unavailable'
export function getInstallResult(): InstallResult { return lastInstallResult }
let isAppInstalled = false
const listeners = new Set<() => void>()

function notifyListeners(): void {
  listeners.forEach((fn) => fn())
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferredPrompt = e as BeforeInstallPromptEvent
    notifyListeners()
  })
  window.addEventListener('appinstalled', () => {
    isAppInstalled = true
    lastInstallResult = 'installed'
    deferredPrompt = null
    window.dispatchEvent(new Event('katta:continue-browser'))
    notifyListeners()
  })
}

export function getDeferredInstallPrompt(): BeforeInstallPromptEvent | null {
  return deferredPrompt
}

export function getIsAppInstalled(): boolean {
  return isAppInstalled
}

export async function triggerNativeInstall(): Promise<boolean> {
  if (!deferredPrompt) {
    lastInstallResult = isAppInstalled ? 'installed' : 'unavailable'
    return false
  }
  const promptEvent = deferredPrompt
  deferredPrompt = null
  notifyListeners()
  try {
    await promptEvent.prompt()
    const choice = await promptEvent.userChoice
    if (!isAppInstalled) lastInstallResult = choice.outcome
    notifyListeners()
    return choice.outcome === 'accepted'
  } catch {
    lastInstallResult = 'error'
    notifyListeners()
    requestInstallPrompt(/Android/i.test(navigator.userAgent) ? 'android' : 'desktop')
    return false
  }
}

export function waitForInstallPrompt(timeoutMs = 1500): Promise<boolean> {
  if (deferredPrompt) return Promise.resolve(true)
  return new Promise((resolve) => {
    let settled = false
    const timer = window.setTimeout(() => {
      if (settled) return
      settled = true
      unsub()
      resolve(Boolean(deferredPrompt))
    }, timeoutMs)
    const unsub = subscribeInstallState(() => {
      if (settled || !deferredPrompt) return
      settled = true
      window.clearTimeout(timer)
      unsub()
      resolve(true)
    })
  })
}

export function subscribeInstallState(fn: () => void): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

/**
 * Ask the install popup to open. When `platform` is passed, forces the sheet
 * open for that platform (used when native beforeinstallprompt is unavailable).
 */
export function requestInstallPrompt(platform?: InstallPlatform): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(INSTALL_PROMPT_EVENT, { detail: { platform } }))
}
