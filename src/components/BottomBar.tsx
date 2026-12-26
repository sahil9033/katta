import { CalendarDays, FileText, House } from 'lucide-react'
import type { PostType } from '../data/types'

type FeedFilter = PostType | 'all'

export function BottomBar({
  value,
  onChange
}: {
  value: FeedFilter
  onChange: (value: FeedFilter) => void
}) {
  return (
    <nav className="bottombar" aria-label="Main navigation">
      <button
        type="button"
        className="bottombar__tab"
        aria-current={value !== 'event' && value !== 'notes' ? 'page' : undefined}
        onClick={() => onChange('all')}
      >
        <House size={18} aria-hidden="true" />
        <span>Today</span>
      </button>
      <button
        type="button"
        className="bottombar__tab"
        aria-current={value === 'event' ? 'page' : undefined}
        onClick={() => onChange('event')}
      >
        <CalendarDays size={18} aria-hidden="true" />
        <span>Events</span>
      </button>
      <button
        type="button"
        className="bottombar__tab"
        aria-current={value === 'notes' ? 'page' : undefined}
        onClick={() => onChange('notes')}
      >
        <FileText size={18} aria-hidden="true" />
        <span>Notes</span>
      </button>
    </nav>
  )
}
