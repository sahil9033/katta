import { CalendarDays, House, MessageSquare, Search } from 'lucide-react'
import type { PostType } from '../data/types'

type FeedFilter = PostType | 'all'

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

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
  const isHomeActive = onHome && value !== 'event'
  const isEventActive = onHome && value === 'event'

  return (
    <nav className="bottombar" aria-label="Main navigation">
      <button
        type="button"
        className="bottombar__tab"
        aria-current={isHomeActive ? 'page' : undefined}
        onClick={() => {
          if (isHomeActive) scrollToTop()
          onChange('all')
        }}
      >
        <House size={18} aria-hidden="true" />
        <span>Home</span>
      </button>
      <button
        type="button"
        className="bottombar__tab"
        aria-current={onFind ? 'page' : undefined}
        onClick={() => {
          if (onFind) scrollToTop()
          onNavigate('/find')
        }}
      >
        <Search size={18} aria-hidden="true" />
        <span>Find</span>
      </button>
      <button
        type="button"
        className="bottombar__tab"
        aria-current={onChats ? 'page' : undefined}
        onClick={() => {
          if (onChats) scrollToTop()
          onNavigate('/chats')
        }}
      >
        <MessageSquare size={18} aria-hidden="true" />
        <span>Chat</span>
      </button>
      <button
        type="button"
        className="bottombar__tab"
        aria-current={isEventActive ? 'page' : undefined}
        onClick={() => {
          if (isEventActive) scrollToTop()
          onChange('event')
        }}
      >
        <CalendarDays size={18} aria-hidden="true" />
        <span>Events</span>
      </button>
    </nav>
  )
}
