import { NavLink } from 'react-router-dom'
import { Home, MessageSquare, Plus, Users, UserPlus } from 'lucide-react'

/* Phone bottom bar: Home, Teams, Post (yellow square), Chats, Kattas */
export function BottomBar() {
  return (
    <nav className="bottombar" aria-label="Main navigation">
      <NavLink to="/" end className="bottombar__tab">
        <Home size={20} strokeWidth={2} aria-hidden="true" />
        <span>Home</span>
      </NavLink>
      <NavLink to="/teams" className="bottombar__tab">
        <UserPlus size={20} strokeWidth={2} aria-hidden="true" />
        <span>Teams</span>
      </NavLink>
      <NavLink to="/create" className="bottombar__tab" aria-label="Post">
        <span className="bottombar__post">
          <Plus size={22} strokeWidth={2.2} aria-hidden="true" />
        </span>
      </NavLink>
      <NavLink to="/chats" className="bottombar__tab">
        <MessageSquare size={20} strokeWidth={2} aria-hidden="true" />
        <span>Chats</span>
      </NavLink>
      <NavLink to="/kattas" className="bottombar__tab">
        <Users size={20} strokeWidth={2} aria-hidden="true" />
        <span>Kattas</span>
      </NavLink>
    </nav>
  )
}
