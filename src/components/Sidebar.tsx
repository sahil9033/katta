import { Link, NavLink, useNavigate } from 'react-router-dom'
import { Download, Home, MessageSquare, Plus, Search, ShieldCheck, User } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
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
            fontSize: 15,
            flexShrink: 0
          }}
          aria-hidden="true"
        >
          K
        </span>
        <span className="rail__brand-text">Katta</span>
      </Link>

      <button className="rail__cta" onClick={() => navigate('/create')} title="New post (N)">
        <Plus size={17} strokeWidth={2} aria-hidden="true" />
        <span className="rail__label">New post</span>
      </button>

      <NavLink to="/" end className="rail__item">
        <Home size={19} strokeWidth={1.9} aria-hidden="true" />
        <span className="rail__label">Home</span>
      </NavLink>
      <NavLink to="/find" className="rail__item">
        <Search size={19} strokeWidth={1.9} aria-hidden="true" />
        <span className="rail__label">Find &amp; Teams</span>
      </NavLink>
      <NavLink to="/chats" className="rail__item">
        <MessageSquare size={19} strokeWidth={1.9} aria-hidden="true" />
        <span className="rail__label">Chat</span>
      </NavLink>
      <NavLink to="/me" className="rail__item">
        <User size={19} strokeWidth={1.9} aria-hidden="true" />
        <span className="rail__label">Me</span>
      </NavLink>

      {isModerator ? (
        <NavLink to="/moderation" className="rail__item">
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
    </aside>
  )
}
