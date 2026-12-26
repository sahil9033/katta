const SNOOZE_KEY = 'katta-install-snooze'
const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000

/** Quiet the install offer for seven days. */
export function snoozeInstall(): void {
  try {
    localStorage.setItem(SNOOZE_KEY, String(Date.now()))
  } catch {
    /* ignore private-mode failures */
  }
}

export function isInstallSnoozed(): boolean {
  try {
    const at = Number(localStorage.getItem(SNOOZE_KEY) ?? 0)
    return at > 0 && Date.now() - at < SEVEN_DAYS
  } catch {
    return false
  }
}

/** Called after the user's first post or reply, so we may offer install once more. */
export function clearInstallSnooze(): void {
  try {
    localStorage.removeItem(SNOOZE_KEY)
  } catch {
    /* ignore */
  }
}
