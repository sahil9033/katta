export type ThemeChoice = 'system' | 'light' | 'dark'

const KEY = 'katta-theme'

export function getTheme(): ThemeChoice {
  const saved = localStorage.getItem(KEY)
  return saved === 'light' || saved === 'dark' ? saved : 'system'
}

export function applyTheme(choice: ThemeChoice): void {
  const root = document.documentElement
  if (choice === 'system') root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', choice)
  localStorage.setItem(KEY, choice)
}

export function initTheme(): void {
  applyTheme(getTheme())
}
