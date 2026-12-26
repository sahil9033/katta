import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Search } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { Avatar } from './Avatar'

interface TopBarProps {
  title: string
  left?: ReactNode
  actions?: ReactNode
}

export function TopBar({ title, left, actions }: TopBarProps) {
  const { profile } = useAuth()

  return (
    <header className="topbar">
      <div className="row" style={{ minWidth: 0 }}>
        {left}
        <h1 className="topbar__title">{title}</h1>
      </div>
      <div className="row" style={{ gap: 4 }}>
        {actions}
        <Link to="/search" className="iconbtn" aria-label="Search (/)">
          <Search size={20} strokeWidth={2} aria-hidden="true" />
        </Link>
        <Link to="/profile" className="iconbtn" aria-label="Profile">
          <Avatar name={profile?.name} src={profile?.photoUrl} dept={profile?.dept} />
        </Link>
      </div>
    </header>
  )
}
