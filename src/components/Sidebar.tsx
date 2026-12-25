import { NavLink, Link, useNavigate } from 'react-router-dom'
import { BookOpen, Calendar, PlusSquare, Sun, User } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { Avatar } from './Avatar'

const NAV = [
  { to: '/today',  label: 'Today',  Icon: Sun },
  { to: '/events', label: 'Events', Icon: Calendar },
  { to: '/notes',  label: 'Notes',  Icon: BookOpen },
]

/* HIG: Sidebars — macOS/iPadOS navigation pattern */
export function Sidebar() {
  const { profile } = useAuth()
  const navigate = useNavigate()

  return (
    <aside className="sidebar" aria-label="Navigation">
      <Link to="/today" className="sidebar__logo">Katta</Link>

      {NAV.map(({ to, label, Icon }) => (
        <NavLink key={to} to={to} className="sidebar__item">
          <Icon size={22} strokeWidth={1.75} aria-hidden="true" />
          {label}
        </NavLink>
      ))}

      <button className="sidebar__item" onClick={() => navigate('/create')}>
        <PlusSquare size={22} strokeWidth={1.75} aria-hidden="true" />
        Create
      </button>

      <NavLink to="/profile" className="sidebar__item">
        <User size={22} strokeWidth={1.75} aria-hidden="true" />
        Profile
      </NavLink>

      <Link to="/profile" className="sidebar__avatar">
        <Avatar name={profile?.name} src={profile?.photoURL} alt="Your profile" />
        <div style={{ minWidth: 0 }}>
          <p style={{
            fontWeight: 600,
            fontSize: 'var(--t-subhead)',
            margin: 0,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap'
          }}>
            {profile?.name}
          </p>
          <p style={{ fontSize: 'var(--t-caption1)', color: 'var(--muted)', margin: 0 }}>
            {profile?.department} · {profile?.year}
          </p>
        </div>
      </Link>
    </aside>
  )
}
