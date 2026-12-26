import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  Bell,
  BookOpen,
  Calendar,
  Home,
  LibraryBig,
  Plus,
  Settings,
  ShieldCheck,
  User
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { Avatar } from './Avatar'
import { DepartmentTag } from './DepartmentTag'

interface NavItem {
  to: string
  label: string
  Icon: typeof Home
}

const NAV_ITEMS: NavItem[] = [
  { to: '/today', label: 'Home', Icon: Home },
  { to: '/kattas', label: 'Kattas', Icon: LibraryBig },
  { to: '/events', label: 'Events', Icon: Calendar },
  { to: '/notes', label: 'Library', Icon: BookOpen },
  { to: '/alerts', label: 'Alerts', Icon: Bell }
]

const YOU_ITEMS: NavItem[] = [
  { to: '/profile', label: 'Profile', Icon: User },
  { to: '/settings', label: 'Settings', Icon: Settings }
]

/** Tablet icon rail — shown between 768px and 1099px. */
function Rail() {
  const navigate = useNavigate()
  return (
    <nav className="rail" aria-label="Navigation">
      <Link to="/today" className="rail__brand app-icon app-icon--sm" aria-label="Katta home">
        K
      </Link>
      {[...NAV_ITEMS, ...YOU_ITEMS].map(({ to, label, Icon }) => (
        <NavLink key={to} to={to} className="rail__item" aria-label={label} title={label}>
          {({ isActive }) => (
            <Icon size={22} strokeWidth={isActive ? 2.5 : 1.9} aria-hidden="true" />
          )}
        </NavLink>
      ))}
      <button
        className="rail__item"
        onClick={() => navigate('/create')}
        aria-label="New post"
        title="New post"
      >
        <Plus size={22} aria-hidden="true" />
      </button>
    </nav>
  )
}

/** Full desktop sidebar — shown from 1100px up. */
function FullSidebar() {
  const { profile } = useAuth()
  const navigate = useNavigate()

  return (
    <aside className="sidebar" aria-label="Navigation">
      <Link to="/today" className="sidebar__brand">
        <span className="app-icon app-icon--sm" aria-hidden="true">K</span>
        <span className="sidebar__title">Katta</span>
      </Link>

      <button className="btn btn--accent" onClick={() => navigate('/create')}>
        <Plus size={18} aria-hidden="true" /> New post
      </button>

      <nav className="sidebar__nav" style={{ marginTop: 'var(--sp-2)' }}>
        {NAV_ITEMS.map(({ to, label, Icon }) => (
          <NavLink key={to} to={to} className="sidebar__item">
            {({ isActive }) => (
              <>
                <Icon size={20} strokeWidth={isActive ? 2.4 : 1.9} aria-hidden="true" />
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {profile?.isModerator ? (
        <nav className="sidebar__nav">
          <NavLink to="/moderation" className="sidebar__item">
            {({ isActive }) => (
              <>
                <ShieldCheck size={20} strokeWidth={isActive ? 2.4 : 1.9} aria-hidden="true" />
                <span>Moderation</span>
              </>
            )}
          </NavLink>
        </nav>
      ) : null}

      <div className="sidebar__footer">
        {profile ? (
          <Link to="/profile" className="sidebar__profile">
            <Avatar name={profile.name} src={profile.photoURL} alt={profile.name} />
            <div className="grow" style={{ minWidth: 0 }}>
              <p className="sidebar__profile-name">{profile.name || 'Your profile'}</p>
              <div className="row" style={{ gap: '0.375rem', marginTop: '0.125rem' }}>
                {profile.department ? <DepartmentTag id={profile.department} small /> : null}
                {profile.year ? <span className="caption">{profile.year}</span> : null}
              </div>
            </div>
          </Link>
        ) : null}
        {YOU_ITEMS.map(({ to, label, Icon }) => (
          <NavLink key={to} to={to} className="sidebar__item" style={{ marginTop: '0.25rem' }}>
            <Icon size={20} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </div>
    </aside>
  )
}

export function Sidebar() {
  return (
    <>
      <Rail />
      <FullSidebar />
    </>
  )
}
