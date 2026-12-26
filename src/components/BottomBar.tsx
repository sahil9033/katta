import { NavLink, useNavigate } from 'react-router-dom'
import { Calendar, Home, LibraryBig, Plus, User } from 'lucide-react'

interface Tab {
  to: string
  label: string
  Icon: typeof Home
}

const LEFT: Tab[] = [
  { to: '/today', label: 'Home', Icon: Home },
  { to: '/kattas', label: 'Kattas', Icon: LibraryBig }
]

const RIGHT: Tab[] = [
  { to: '/events', label: 'Events', Icon: Calendar },
  { to: '/profile', label: 'You', Icon: User }
]

function TabLink({ to, label, Icon }: Tab) {
  return (
    <NavLink to={to} className="tab" aria-label={label}>
      {({ isActive }) => (
        <>
          <Icon size={24} strokeWidth={isActive ? 2.5 : 1.9} aria-hidden="true" />
          <span className="tab__label">{label}</span>
        </>
      )}
    </NavLink>
  )
}

/** Phone bottom bar: five items. The centre (+) opens the composer. */
export function BottomBar() {
  const navigate = useNavigate()
  return (
    <nav className="bottombar" aria-label="Main navigation">
      {LEFT.map((tab) => (
        <TabLink key={tab.to} {...tab} />
      ))}
      <button
        type="button"
        className="tab tab--create"
        onClick={() => navigate('/create')}
        aria-label="New post"
      >
        <span className="tab__plus" aria-hidden="true">
          <Plus size={24} strokeWidth={2.5} />
        </span>
        <span className="tab__label">Post</span>
      </button>
      {RIGHT.map((tab) => (
        <TabLink key={tab.to} {...tab} />
      ))}
    </nav>
  )
}
