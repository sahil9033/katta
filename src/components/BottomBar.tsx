import { NavLink } from 'react-router-dom'
import { BookOpen, Calendar, Sun } from 'lucide-react'

const TABS = [
  { to: '/today', label: 'Today', Icon: Sun },
  { to: '/events', label: 'Events', Icon: Calendar },
  { to: '/notes', label: 'Notes', Icon: BookOpen }
]

/* HIG: Tab Bars — icon 25pt, label 10pt, 44pt min touch target */
export function BottomBar() {
  return (
    <nav className="bottombar" aria-label="Main navigation">
      {TABS.map(({ to, label, Icon }) => (
        <NavLink key={to} to={to} className="tab" aria-label={label}>
          {({ isActive }) => (
            <>
              <Icon size={25} strokeWidth={isActive ? 2.5 : 1.75} aria-hidden="true" />
              <span className="tab__label">{label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )
}
