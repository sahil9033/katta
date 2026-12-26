import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { CalendarDays, Download, FileText, House, MessageSquare, Plus, Search, ShieldCheck, UserRound } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import { Avatar } from './Avatar'
import { Button } from './ui/button-clean'
import type { PostType } from '../data/types'

type FeedFilter = PostType | 'all'

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

export function Sidebar({
  feedFilter,
  onFeedFilterChange
}: {
  feedFilter: FeedFilter
  onFeedFilterChange: (value: FeedFilter) => void
}) {
  const { isModerator, profile } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { installed, canInstall, promptInstall } = useInstallPrompt()

  return (
    <aside className="rail" aria-label="Navigation">
      <Link to="/" className="rail__brand" onClick={scrollToTop}>
        <span className="rail__mark" aria-hidden="true">K</span>
        <span className="rail__brand-text">Katta <small>Campus community</small></span>
      </Link>

      <Button
        className="rail__cta"
        icon={<Plus size={17} aria-hidden="true" />}
        onClick={() => navigate('/create')}
        title="Create post (N)"
      >
        Create post
      </Button>

      <span className="rail__section-label">Workspace</span>

      {([
        { value: 'all', label: 'Today', icon: <House size={19} aria-hidden="true" /> },
        { value: 'event', label: 'Events', icon: <CalendarDays size={19} aria-hidden="true" /> },
        { value: 'notes', label: 'Notes', icon: <FileText size={19} aria-hidden="true" /> }
      ] as const).map((item) => {
        const active =
          pathname === '/' &&
          (item.value === 'all'
            ? feedFilter !== 'event' && feedFilter !== 'notes'
            : feedFilter === item.value)
        return (
          <button
            key={item.value}
            type="button"
            className={`rail__item${active ? ' is-active' : ''}`}
            aria-current={active ? 'page' : undefined}
            onClick={() => {
              if (active) scrollToTop()
              onFeedFilterChange(item.value)
              navigate('/')
            }}
          >
            {item.icon}
            <span className="rail__label">{item.label}</span>
          </button>
        )
      })}

      <span className="rail__section-label">Discover</span>
      <NavLink
        to="/find"
        className="rail__item"
        onClick={() => {
          if (pathname === '/find') scrollToTop()
        }}
      >
        <Search size={19} strokeWidth={1.9} aria-hidden="true" />
        <span className="rail__label">Find &amp; Teams</span>
      </NavLink>
      <NavLink
        to="/chats"
        className="rail__item"
        onClick={() => {
          if (pathname.startsWith('/chats')) scrollToTop()
        }}
      >
        <MessageSquare size={19} strokeWidth={1.9} aria-hidden="true" />
        <span className="rail__label">Chat</span>
      </NavLink>

      {isModerator ? (
        <NavLink
          to="/moderation"
          className="rail__item"
          onClick={() => {
            if (pathname === '/moderation') scrollToTop()
          }}
        >
          <ShieldCheck size={19} strokeWidth={1.9} aria-hidden="true" />
          <span className="rail__label">Moderation</span>
        </NavLink>
      ) : null}

      {!installed && canInstall ? (
        <button
          className="rail__item"
          style={{ marginTop: 'auto' }}
          onClick={() => void promptInstall()}
        >
          <Download size={19} strokeWidth={1.9} aria-hidden="true" />
          <span className="rail__label">Install app</span>
        </button>
      ) : null}
      {profile ? (
        <Link
          to="/me"
          className="rail__account"
          onClick={() => {
            if (pathname === '/me') scrollToTop()
          }}
        >
          <Avatar name={profile.name} src={profile.photoUrl} dept={profile.dept} />
          <span className="rail__account-copy">
            <strong>{profile.name}</strong>
            <small>Account settings</small>
          </span>
          <UserRound size={16} aria-hidden="true" />
        </Link>
      ) : null}
    </aside>
  )
}
