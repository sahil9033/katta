import { useLocation, useNavigate } from 'react-router-dom'
import { Plus, House, MessageSquare, UserRound, UsersRound } from 'lucide-react'

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

export function BottomBar() {
  const navigate = useNavigate()
  const { pathname } = useLocation()

  const onHome = pathname === '/'
  const onTalk = pathname === '/chats' || pathname.startsWith('/chats/') || pathname === '/talk' || pathname.startsWith('/talk/')
  const onPost = pathname === '/create'
  const onTeams =
    pathname === '/teams' ||
    pathname.startsWith('/teams/') ||
    pathname === '/find' ||
    pathname === '/search'
  const onMe =
    pathname === '/me' ||
    pathname === '/profile' ||
    pathname.startsWith('/user/') ||
    pathname === '/settings'

  const go = (path: string, active: boolean) => {
    if (active) scrollToTop()
    else navigate(path)
  }

  return (
    <nav className="bottombar" aria-label="Main navigation">
      <button
        type="button"
        className="bottombar__tab"
        aria-current={onHome ? 'page' : undefined}
        onClick={() => go('/', onHome)}
      >
        <House size={18} aria-hidden="true" className="bottombar__icon" />
        <span>Home</span>
      </button>
      <button
        type="button"
        className="bottombar__tab"
        aria-current={onTalk ? 'page' : undefined}
        onClick={() => go('/chats', onTalk)}
      >
        <MessageSquare size={18} aria-hidden="true" className="bottombar__icon" />
        <span>Talk</span>
      </button>
      <button
        type="button"
        className="bottombar__post"
        aria-current={onPost ? 'page' : undefined}
        aria-label="Post"
        onClick={() => go('/create', onPost)}
      >
        <Plus size={18} aria-hidden="true" className="bottombar__icon" />
        <span>Post</span>
      </button>
      <button
        type="button"
        className="bottombar__tab"
        aria-current={onTeams ? 'page' : undefined}
        onClick={() => go('/teams', onTeams)}
      >
        <UsersRound size={18} aria-hidden="true" className="bottombar__icon" />
        <span>Teams</span>
      </button>
      <button
        type="button"
        className="bottombar__tab"
        aria-current={onMe ? 'page' : undefined}
        onClick={() => go('/me', onMe)}
      >
        <UserRound size={18} aria-hidden="true" className="bottombar__icon" />
        <span>Me</span>
      </button>
    </nav>
  )
}
