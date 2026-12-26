import { NavLink } from 'react-router-dom'
import { Home, MessageSquare, Search, User } from 'lucide-react'

/* 4-tab mobile navigation: Home, Find, Chat, Me */
export function BottomBar() {
  return (
    <nav className="bottombar" aria-label="Main navigation">
      <NavLink to="/" end className="bottombar__tab">
        <Home size={20} strokeWidth={1.9} aria-hidden="true" />
        <span>Home</span>
      </NavLink>
      <NavLink to="/find" className="bottombar__tab">
        <Search size={20} strokeWidth={1.9} aria-hidden="true" />
        <span>Find</span>
      </NavLink>
      <NavLink to="/chats" className="bottombar__tab">
        <MessageSquare size={20} strokeWidth={1.9} aria-hidden="true" />
        <span>Chat</span>
      </NavLink>
      <NavLink to="/me" className="bottombar__tab">
        <User size={20} strokeWidth={1.9} aria-hidden="true" />
        <span>Me</span>
      </NavLink>
    </nav>
  )
}
