import { CalendarDays, FileText, House, MessageSquare, Search } from 'lucide-react'
import type { PostType } from '../data/types'

type FeedFilter = PostType | 'all'

export function BottomBar({
  value,
  pathname,
  onChange,
  onNavigate
}: {
  value: FeedFilter
  pathname: string
  onChange: (value: FeedFilter) => void
  onNavigate: (path: '/find' | '/chats') => void
}) {
  const onHome = pathname === '/'
  const onFind =
    pathname === '/find' ||
    pathname === '/search' ||
    pathname === '/teams' ||
    pathname.startsWith('/teams/')
  const onChats = pathname === '/chats' || pathname.startsWith('/chats/')

  return (
    <nav className="bottombar" aria-label="Main navigation">
      <button
        type="button"
        className="bottombar__tab"
        aria-current={onHome && value !== 'event' && value !== 'notes' ? 'page' : undefined}
        onClick={() => onChange('all')}
      >
        <House size={18} aria-hidden="true" />
        <span>Today</span>
      </button>
      <button
        type="button"
        className="bottombar__tab"
        aria-current={onHome && value === 'event' ? 'page' : undefined}
        onClick={() => onChange('event')}
      >
        <CalendarDays size={18} aria-hidden="true" />
        <span>Events</span>
      </button>
      <button
        type="button"
        className="bottombar__tab"
        aria-current={onHome && value === 'notes' ? 'page' : undefined}
        onClick={() => onChange('notes')}
      >
        <FileText size={18} aria-hidden="true" />
        <span>Notes</span>
      </button>
      <button
        type="button"
        className="bottombar__tab"
        aria-current={onFind ? 'page' : undefined}
        onClick={() => onNavigate('/find')}
      >
        <Search size={18} aria-hidden="true" />
        <span>Find</span>
      </button>
      <button
        type="button"
        className="bottombar__tab"
        aria-current={onChats ? 'page' : undefined}
        onClick={() => onNavigate('/chats')}
      >
        <MessageSquare size={18} aria-hidden="true" />
        <span>Chat</span>
      </button>
    </nav>
  )
}
