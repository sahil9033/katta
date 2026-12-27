export type ThemeChoice = 'system' | 'light' | 'dark'

const KEY = 'katta-theme'

export function getTheme(): ThemeChoice {
  const saved = localStorage.getItem(KEY)
  return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'light'
}

function resolvedTheme(choice: ThemeChoice): 'light' | 'dark' {
  if (choice !== 'system') return choice
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function applyTheme(choice: ThemeChoice): void {
  const root = document.documentElement
  const theme = resolvedTheme(choice)
  root.setAttribute('data-theme', theme)
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
    meta.content = theme === 'dark' ? '#20231F' : '#F6F2E9'
  })
  localStorage.setItem(KEY, choice)
}

export function initTheme(): void {
  const media = window.matchMedia('(prefers-color-scheme: dark)')
  applyTheme(getTheme())
  media.addEventListener('change', () => {
    if (getTheme() === 'system') applyTheme('system')
  })
}
