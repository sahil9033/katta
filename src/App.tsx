import { lazy, Suspense, useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { Bell, Search, Settings as SettingsIcon } from 'lucide-react'
import { Sheet } from './components/Sheet'
import { NotificationsStrip } from './components/Notifications'
import { ReleaseUpdateBanner } from './components/ReleaseUpdateBanner'
import { useAuth } from './context/AuthContext'
import { useOnlineStatus } from './hooks/useOnlineStatus'
import { BottomBar } from './components/BottomBar'
import { Sidebar } from './components/Sidebar'
import { RightPanel } from './components/RightPanel'
import { InstallSheet } from './components/InstallSheet'
import { CommandPalette } from './components/CommandPalette'
import { Spinner } from './components/EmptyState'
import { Button } from './components/ui/button-clean'
import { Landing } from './screens/Landing'
import { Login } from './screens/Login'
import { SignUp } from './screens/SignUp'
import { VerifyEmail } from './screens/VerifyEmail'
import { Onboarding } from './screens/Onboarding'
import { Home } from './screens/Home'
import { FindPeople } from './screens/FindPeople'
import { Talk } from './screens/Talk'
import type { PostType } from './data/types'

const CreatePost = lazy(() => import('./screens/CreatePost').then((m) => ({ default: m.CreatePost })))
const PostDetail = lazy(() => import('./screens/PostDetail').then((m) => ({ default: m.PostDetail })))
const Profile = lazy(() => import('./screens/Profile').then((m) => ({ default: m.Profile })))
const Settings = lazy(() => import('./screens/Settings').then((m) => ({ default: m.Settings })))
const About = lazy(() => import('./screens/About').then((m) => ({ default: m.About })))
const Moderation = lazy(() => import('./screens/Moderation').then((m) => ({ default: m.Moderation })))

type FeedFilter = PostType | 'all'

function SetupNotice() {
  return (
    <div className="shell">
      <div className="shell__center pad stack" style={{ margin: '0 auto' }}>
        <h1 className="heading" style={{ fontSize: 24 }}>
          Katta
        </h1>
        <p className="small">
          Firebase is not configured yet. Copy <code>.env.example</code> to <code>.env</code> and
          restart.
        </p>
      </div>
    </div>
  )
}

function Splash() {
  return (
    <div className="shell">
      <div className="shell__center" style={{ margin: '0 auto' }}>
        <Spinner label="Loading Katta…" />
      </div>
    </div>
  )
}

function Shell() {
  const navigate = useNavigate()
  const { pathname, state, key: locationKey } = useLocation()
  const online = useOnlineStatus()
  const [deptTab, setDeptTab] = useState<string | null>(null)
  const [feedFilter, setFeedFilter] = useState<FeedFilter>('all')
  const [jumpOpen, setJumpOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [webUpdate, setWebUpdate] = useState(Boolean(window.kattaWebUpdateAvailable))
  const [bellShake, setBellShake] = useState(false)
  const [keyboardOpen, setKeyboardOpen] = useState(false)
  const [successToast, setSuccessToast] = useState<string | null>(null)

  useEffect(() => {
    const message = state?.successToast
    if (typeof message !== 'string') return
    setSuccessToast(message)
    const timer = window.setTimeout(() => setSuccessToast(null), 2600)
    return () => window.clearTimeout(timer)
  }, [locationKey, state])

  useEffect(() => {
    const onUpdate = () => { setWebUpdate(true); setBellShake(true) }
    window.addEventListener('katta:web-update', onUpdate)
    return () => window.removeEventListener('katta:web-update', onUpdate)
  }, [])

  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const sync = () => {
      const editing = document.activeElement?.matches('input, textarea, [contenteditable="true"]')
      setKeyboardOpen(Boolean(editing && window.innerHeight - viewport.height > 100))
      document.documentElement.style.setProperty('--visual-height', `${viewport.height}px`)
    }
    sync()
    viewport.addEventListener('resize', sync)
    document.addEventListener('focusin', sync)
    document.addEventListener('focusout', sync)
    return () => {
      viewport.removeEventListener('resize', sync)
      document.removeEventListener('focusin', sync)
      document.removeEventListener('focusout', sync)
      document.documentElement.style.removeProperty('--visual-height')
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setJumpOpen((prev) => !prev)
        return
      }
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return
      }
      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault()
        navigate('/create')
      } else if (e.key === '/') {
        e.preventDefault()
        navigate('/find')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navigate])

  return (
    <div className="app-frame" data-keyboard={keyboardOpen || undefined}>
      <header className="workspace-toolbar" aria-label="Quick navigation">
        <img src="/vpp-logo.svg?v=3" alt="Katta" width="40" height="40" />
        <button className="workspace-search" type="button" aria-label="Find friends" onClick={() => navigate('/chats?tab=friends&find=1')}>
          <Search size={22} aria-hidden="true" />
          <span>Find friends on campus</span>
        </button>
        <button className="workspace-settings workspace-notifications" type="button" aria-label={webUpdate ? 'Notifications: update available' : 'Notifications'} aria-haspopup="dialog" aria-expanded={notificationsOpen} onClick={() => setNotificationsOpen(true)}>
          <Bell className={bellShake ? 'bell-arrival' : undefined} onAnimationEnd={() => setBellShake(false)} size={24} aria-hidden="true" />
          {webUpdate && <span className="notification-dot" aria-hidden="true" />}
        </button>
        <button className="workspace-settings" type="button" aria-label="Settings" onClick={() => navigate('/settings')}>
          <SettingsIcon size={24} aria-hidden="true" />
        </button>
      </header>
      <div
        className="app-workspace"
        data-feed={pathname === '/' ? 'true' : 'false'}
        data-page={pathname.split('/')[1] || 'home'}
      >
        <Sidebar feedFilter={feedFilter} onFeedFilterChange={setFeedFilter} />
        <main className="shell__center app-content" data-page={pathname.split('/')[1] || 'home'}>
          {!online ? (
            <div
              role="status"
              style={{
                padding: '8px 16px',
                background: 'var(--aui-warning-soft)',
                color: 'var(--aui-warning)',
                fontSize: 13,
                fontWeight: 600
              }}
            >
              You are offline. Cached posts stay readable; reconnect to send messages or post.
            </div>
          ) : null}
          <Suspense fallback={<Spinner label="Loading…" />}>
            <div className="page-transition" key={pathname}>
            <Routes>
              <Route
                path="/"
                element={
                  <Home
                    feedFilter={feedFilter}
                    onFeedFilterChange={setFeedFilter}
                    onDeptChange={setDeptTab}
                  />
                }
              />
              <Route path="/find" element={<FindPeople />} />
              <Route path="/teams" element={<FindPeople />} />
              <Route path="/teams/:teamId" element={<FindPeople />} />
              <Route path="/search" element={<FindPeople />} />
              <Route path="/create" element={<CreatePost />} />
              <Route path="/chats" element={<Talk />} />
              <Route path="/chats/:chatId" element={<Talk />} />
              <Route path="/talk" element={<Talk />} />
              <Route path="/talk/:channelId" element={<Talk />} />
              <Route path="/post/:id" element={<PostDetail />} />
              <Route path="/me" element={<Profile />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/user/:uid" element={<Profile />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/about" element={<About />} />
              <Route path="/moderation" element={<Moderation />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            </div>
          </Suspense>
        </main>
        {pathname === '/' ? <RightPanel deptTab={deptTab} /> : null}
      </div>
      <BottomBar />
      {successToast ? <div className="toast" role="status">{successToast}</div> : null}
      <Sheet open={notificationsOpen} onClose={() => setNotificationsOpen(false)} title="Notifications">
        <ReleaseUpdateBanner alwaysVisible />
        <NotificationsStrip />
      </Sheet>
      <InstallSheet />
      <CommandPalette open={jumpOpen} onClose={() => setJumpOpen(false)} />
    </div>
  )
}

export function App() {
  const { status, configured, error, retryProfile, logOut } = useAuth()

  if (!configured) return <SetupNotice />
  if (status === 'loading') return <Splash />
  if (status === 'error') {
    return (
      <div className="shell">
        <div className="shell__center pad stack" style={{ margin: '0 auto' }}>
          <h1 className="heading" style={{ fontSize: 24 }}>
            Could not load profile
          </h1>
          <p className="error-text" role="alert">
            {error ?? 'Could not load your profile.'}
          </p>
          <Button onClick={retryProfile}>
            Retry
          </Button>
          <Button variant="secondary" onClick={logOut}>
            Log out
          </Button>
        </div>
      </div>
    )
  }
  if (status === 'unverified') return <VerifyEmail />
  if (status === 'onboarding') return <Onboarding />

  if (status === 'signed-out') {
    return (
      <>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<SignUp />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <InstallSheet />
      </>
    )
  }

  return <Shell />
}
