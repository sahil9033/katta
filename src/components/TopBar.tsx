import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Avatar } from './Avatar'

interface TopBarProps {
  title: string
  left?: ReactNode
  actions?: ReactNode
}

export function TopBar({ title, left, actions }: TopBarProps) {
  const { profile } = useAuth()
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header className="topbar glass" data-scrolled={scrolled ? 'true' : 'false'}>
      <div className="row" style={{ minWidth: 0 }}>
        {left}
        <h1 className="topbar__title">{title}</h1>
      </div>
      <div className="row topbar__actions">
        {actions}
        {profile ? (
          <Link to="/me" className="topbar__avatar" aria-label="Your profile">
            <Avatar name={profile.name} src={profile.photoUrl} dept={profile.dept} />
          </Link>
        ) : null}
      </div>
    </header>
  )
}
