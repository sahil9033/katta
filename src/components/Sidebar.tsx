import { NavLink, Link, useNavigate } from 'react-router-dom'
import { BookOpen, Calendar, PlusSquare, Sun, User } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { Avatar } from './Avatar'

const NAV = [
  { to: '/today', label: 'Today', Icon: Sun },
  { to: '/events', label: 'Events', Icon: Calendar },
  { to: '/notes', label: 'Notes', Icon: BookOpen },
]

export function Sidebar() {
  const { profile } = useAuth()
  const navigate = useNavigate()

  return (
    <aside className="sidebar" aria-label="Navigation">
      {/* Logo */}
      <Link to="/today" className="sidebar__logo" aria-label="Katta home">
        Katta
      </Link>

      {/* Nav items */}
      {NAV.map(({ to, label, Icon }) => (
        <NavLink
          key={to}
          to={to}
          className="sidebar__item"
          aria-label={label}
        >
          <Icon size={24} strokeWidth={2} aria-hidden="true" />
          <span>{label}</span>
        </NavLink>
      ))}

      {/* Create post */}
      <button
        className="sidebar__item"
        onClick={() => navigate('/create')}
        aria-label="Create post"
      >
        <PlusSquare size={24} strokeWidth={2} aria-hidden="true" />
        <span>Create</span>
      </button>

      {/* Profile link */}
      <Link to="/profile" className="sidebar__item" aria-label="Profile">
        <User size={24} strokeWidth={2} aria-hidden="true" />
        <span>Profile</span>
      </Link>

      {/* Avatar at bottom */}
      <Link to="/profile" className="sidebar__avatar" style={{ marginTop: 'auto' }}>
        <Avatar name={profile?.name} src={profile?.photoURL} alt="Your profile" />
        <div style={{ minWidth: 0 }}>
          <p style={{ fontWeight: 600, fontSize: 'var(--t-small)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {profile?.name}
          </p>
          <p style={{ fontSize: 'var(--t-small)', color: 'var(--muted)', margin: 0 }}>
            {profile?.department} · {profile?.year}
          </p>
        </div>
      </Link>
    </aside>
  )
}
