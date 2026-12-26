import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  Download,
  Home,
  MessageSquare,
  Plus,
  Settings,
  ShieldCheck,
  User,
  UserPlus,
  Users
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { DEPARTMENTS } from '../data/constants'
import { useInstallPrompt } from '../hooks/useInstallPrompt'

export function Sidebar() {
  const { isModerator } = useAuth()
  const navigate = useNavigate()
  const { installed, canInstall, promptInstall } = useInstallPrompt()

  return (
    <aside className="rail" aria-label="Navigation">
      <Link to="/" className="rail__brand">
        <span
          style={{
            width: 28,
            height: 28,
            borderRadius: 8,
            background: 'var(--yellow)',
            color: 'var(--yellow-ink)',
            display: 'grid',
            placeItems: 'center',
            fontWeight: 800,
            fontSize: 16,
            flexShrink: 0
          }}
          aria-hidden="true"
        >
          K
        </span>
        <span className="rail__brand-text">Katta</span>
      </Link>

      <button className="rail__cta" onClick={() => navigate('/create')} title="New post (N)">
        <Plus size={18} strokeWidth={2} aria-hidden="true" />
        <span className="rail__label">New post</span>
      </button>

      <NavLink to="/" end className="rail__item">
        <Home size={20} strokeWidth={2} aria-hidden="true" />
        <span className="rail__label">Home</span>
      </NavLink>
      <NavLink to="/teams" className="rail__item">
        <UserPlus size={20} strokeWidth={2} aria-hidden="true" />
        <span className="rail__label">Teams</span>
      </NavLink>
      <NavLink to="/chats" className="rail__item">
        <MessageSquare size={20} strokeWidth={2} aria-hidden="true" />
        <span className="rail__label">Chats</span>
      </NavLink>
      <NavLink to="/kattas" className="rail__item">
        <Users size={20} strokeWidth={2} aria-hidden="true" />
        <span className="rail__label">Kattas</span>
      </NavLink>
      <NavLink to="/profile" className="rail__item">
        <User size={20} strokeWidth={2} aria-hidden="true" />
        <span className="rail__label">Profile</span>
      </NavLink>
      <NavLink to="/settings" className="rail__item">
        <Settings size={20} strokeWidth={2} aria-hidden="true" />
        <span className="rail__label">Settings</span>
      </NavLink>

      {isModerator ? (
        <NavLink to="/moderation" className="rail__item">
          <ShieldCheck size={20} strokeWidth={2} aria-hidden="true" />
          <span className="rail__label">Moderation</span>
        </NavLink>
      ) : null}

      <div className="rail__kattas">
        <p className="rail__section-title">Department kattas</p>
        {DEPARTMENTS.map((d) => (
          <NavLink key={d.id} to={`/kattas/${d.id}`} className="rail__item">
            <span className="dept-dot" style={{ background: d.cssVar }} aria-hidden="true" />
            <span>{d.short}</span>
          </NavLink>
        ))}
      </div>

      {!installed && canInstall ? (
        <button
          className="rail__item"
          style={{ marginTop: 'auto' }}
          onClick={() => void promptInstall()}
        >
          <Download size={20} strokeWidth={2} aria-hidden="true" />
          <span className="rail__label">Install app</span>
        </button>
      ) : null}
    </aside>
  )
}
