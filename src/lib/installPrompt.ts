export type InstallPlatform = 'android' | 'ios' | 'desktop'

/** Event fired when a tap/click should surface the app install popup. */
export const INSTALL_PROMPT_EVENT = 'katta:install-prompt'

/**
 * Ask the install popup to open. When `platform` is passed, forces the sheet
 * open for that platform (used by the Landing page's Android / iOS / Desktop buttons).
 */
export function requestInstallPrompt(platform?: InstallPlatform): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(INSTALL_PROMPT_EVENT, { detail: { platform } }))
}
