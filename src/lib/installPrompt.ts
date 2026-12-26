/** Event fired when a tap/click should surface the app install popup. */
export const INSTALL_PROMPT_EVENT = 'katta:install-prompt'

/**
 * Ask the install popup to open. Safe to call anywhere — the popup itself
 * ignores the request on desktop or when the app is already installed.
 */
export function requestInstallPrompt(): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(INSTALL_PROMPT_EVENT))
}
