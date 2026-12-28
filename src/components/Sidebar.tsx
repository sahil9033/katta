import { Link, useLocation, useNavigate } from 'react-router-dom'
import type { ReactNode } from 'react'
import { Download, House, MessageSquare, Plus, ShieldCheck, UserRound, UsersRound } from 'lucide-react'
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
  const { installed, isIOSDevice, isAndroid, promptInstall } = useInstallPrompt()

  const onHome = pathname === '/'
  const onTalk = pathname === '/talk' || pathname.startsWith('/talk/') || pathname === '/chats' || pathname.startsWith('/chats/')
  const onTeams =
    pathname === '/teams' ||
    pathname.startsWith('/teams/') ||
    pathname === '/find' ||
    pathname === '/search'
  const onMe =
    pathname === '/me' || pathname === '/profile' || pathname.startsWith('/user/') || pathname === '/settings'

  const nav = (path: string, active: boolean, filter?: FeedFilter) => {
    if (active) scrollToTop()
    else {
      if (filter) onFeedFilterChange(filter)
      navigate(path)
    }
  }

  const item = (
    active: boolean,
    path: string,
    icon: ReactNode,
    label: string,
    filter?: FeedFilter
  ) => (
    <button
      key={label}
      type="button"
      className={`rail__item${active ? ' is-active' : ''}`}
      aria-current={active ? 'page' : undefined}
      onClick={() => nav(path, active, filter)}
    >
      {icon}
      <span className="rail__label">{label}</span>
    </button>
  )

  return (
    <aside className="rail" aria-label="Navigation">
      <Link to="/" className="rail__brand" onClick={scrollToTop}>
        <img className="rail__mark vpp-site-logo" src="/vpp-logo.svg?v=3" alt="" width="44" height="44" />
        <span className="rail__brand-text">Katta <small>Campus community</small></span>
      </Link>

      <Button
        className="rail__cta"
        icon={<Plus size={17} aria-hidden="true" />}
        onClick={() => {
          if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) navigator.vibrate?.(8)
          navigate('/create')
        }}
        title="Create post"
      >
        Create post
      </Button>

      <span className="rail__section-label">Menu</span>
      {item(onHome, '/', <House size={19} aria-hidden="true" />, 'Home', 'all')}
      {item(onTalk, '/chats', <MessageSquare size={19} aria-hidden="true" />, 'Talk')}
      {item(onTeams, '/teams', <UsersRound size={19} aria-hidden="true" />, 'Teams')}
      {item(onMe, '/me', <UserRound size={19} aria-hidden="true" />, 'Me')}

      {isModerator
        ? item(pathname === '/moderation', '/moderation', <ShieldCheck size={19} aria-hidden="true" />, 'Moderation')
        : null}

      {!installed ? (
        <button
          className="rail__item rail__install"
          onClick={() => void promptInstall()}
        >
          <Download size={19} aria-hidden="true" />
          <span className="rail__label">{isIOSDevice ? 'Add to Home Screen' : isAndroid ? 'Install to Home Screen' : 'Install web app'}</span>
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
