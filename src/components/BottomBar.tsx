import { NavLink } from 'react-router-dom'
import { BookOpen, Calendar, Sun } from 'lucide-react'

const TABS = [
  { to: '/today', label: 'Today', Icon: Sun },
  { to: '/events', label: 'Events', Icon: Calendar },
  { to: '/notes', label: 'Notes', Icon: BookOpen }
]

export function BottomBar() {
  return (
    <nav className="bottombar" aria-label="Main">
      {TABS.map(({ to, label, Icon }) => (
        <NavLink key={to} to={to} className="tab" aria-label={label}>
          {({ isActive }) => (
            <Icon size={26} strokeWidth={isActive ? 2.5 : 2} aria-hidden="true" />
          )}
        </NavLink>
      ))}
    </nav>
  )
}
