import type { DbTime } from '../data/types'

export function toDate(ts: DbTime | null | undefined): Date | null {
  if (typeof ts !== 'number') return null
  const date = new Date(ts)
  return Number.isNaN(date.getTime()) ? null : date
}

/** "24 Dec 2026" */
export function formatDate(ts: DbTime | null | undefined): string {
  const d = toDate(ts)
  if (!d) return ''
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

/** "Fri, 24 Dec" */
export function formatShort(ts: DbTime | null | undefined): string {
  const d = toDate(ts)
  if (!d) return ''
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
}

/** Whole days from today (can be negative). */
export function daysUntil(ts: DbTime | null | undefined): number | null {
  const d = toDate(ts)
  if (!d) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const target = new Date(d)
  target.setHours(0, 0, 0, 0)
  return Math.round((target.getTime() - today.getTime()) / 86_400_000)
}

/** Last date within 3 days (and not past) is shown in the urgent colour. */
export function isUrgent(ts: DbTime | null | undefined): boolean {
  const n = daysUntil(ts)
  return n !== null && n >= 0 && n <= 3
}

export function daysLeftLabel(ts: DbTime | null | undefined): string {
  const n = daysUntil(ts)
  if (n === null) return ''
  if (n === 0) return 'Due today'
  if (n === 1) return '1 day left'
  if (n > 1) return `${n} days left`
  return 'Past'
}

/** "just now", "2h ago", "3d ago" */
export function timeAgo(ts: DbTime | null | undefined): string {
  const d = toDate(ts)
  if (!d) return ''
  const secs = Math.floor((Date.now() - d.getTime()) / 1000)
  if (secs < 60) return 'just now'
  const mins = Math.floor(secs / 60)
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return formatDate(ts)
}

function startOfWeek(d: Date): Date {
  const copy = new Date(d)
  copy.setHours(0, 0, 0, 0)
  const day = (copy.getDay() + 6) % 7 // Monday = 0
  copy.setDate(copy.getDate() - day)
  return copy
}

/** Groups events into "This week" / "Next week" / "Later" / "Earlier". */
export function weekBucket(ts: DbTime | null | undefined): string {
  const d = toDate(ts)
  if (!d) return 'Later'
  const thisWeek = startOfWeek(new Date())
  const nextWeek = new Date(thisWeek)
  nextWeek.setDate(nextWeek.getDate() + 7)
  const weekAfter = new Date(nextWeek)
  weekAfter.setDate(weekAfter.getDate() + 7)

  if (d < thisWeek) return 'Earlier'
  if (d < nextWeek) return 'This week'
  if (d < weekAfter) return 'Next week'
  return 'Later'
}

export function todayLong(): string {
  return new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  })
}

/** Timestamp-like input for <input type="date"> */
export function toDateInputValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
