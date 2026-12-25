import { Link, NavLink, useNavigate } from 'react-router-dom'
import { BookOpen, Calendar, Plus, Settings, ShieldCheck, Sun, User } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { Avatar } from './Avatar'
import { DepartmentTag } from './DepartmentTag'

const NAV_ITEMS = [
  { to: '/today', label: 'Today', Icon: Sun },
  { to: '/events', label: 'Events', Icon: Calendar },
  { to: '/notes', label: 'Notes', Icon: BookOpen },
  { to: '/profile', label: 'Profile', Icon: User },
  { to: '/settings', label: 'Settings', Icon: Settings }
]

/** Desktop WhatsApp-style left navigation sidebar. Hidden on mobile (< 768px). */
export function Sidebar() {
  const { profile } = useAuth()
  const navigate = useNavigate()

  return (
    <aside className="sidebar" aria-label="Desktop navigation">
      <div className="sidebar__header">
        <Link to="/today" className="sidebar__brand">
          <span className="app-icon app-icon--sm" aria-hidden="true">K</span>
          <span className="sidebar__title">Katta</span>
        </Link>
        <button
          className="iconbtn sidebar__compose"
          onClick={() => navigate('/create')}
          aria-label="Create post"
          title="Create post"
        >
          <Plus size={20} aria-hidden="true" />
        </button>
      </div>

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

      <nav className="sidebar__nav">
        {NAV_ITEMS.map(({ to, label, Icon }) => (
          <NavLink key={to} to={to} className="sidebar__item">
            {({ isActive }) => (
              <>
                <Icon size={20} strokeWidth={isActive ? 2.4 : 1.8} aria-hidden="true" />
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}

        {profile?.isModerator ? (
          <NavLink to="/moderation" className="sidebar__item">
            {({ isActive }) => (
              <>
                <ShieldCheck size={20} strokeWidth={isActive ? 2.4 : 1.8} aria-hidden="true" />
                <span>Moderation</span>
              </>
            )}
          </NavLink>
        ) : null}
      </nav>

      <div className="sidebar__footer">
        <span className="caption">PVPPCOE Campus</span>
      </div>
    </aside>
  )
}
