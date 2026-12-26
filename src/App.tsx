import { lazy, Suspense, useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useAuth } from './context/AuthContext'
import { BottomBar } from './components/BottomBar'
import { Sidebar } from './components/Sidebar'
import { RightPanel } from './components/RightPanel'
import { InstallSheet } from './components/InstallSheet'
import { Spinner } from './components/EmptyState'
import { Button } from './components/ui/button-clean'
import { IconButton } from './components/ui/icon-button-clean'
import { Landing } from './screens/Landing'
import { Login } from './screens/Login'
import { SignUp } from './screens/SignUp'
import { VerifyEmail } from './screens/VerifyEmail'
import { Onboarding } from './screens/Onboarding'
import { Home } from './screens/Home'
import { FindPeople } from './screens/FindPeople'
import { Chats } from './screens/Chats'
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
  const { pathname } = useLocation()
  const [deptTab, setDeptTab] = useState<string | null>(null)
  const [feedFilter, setFeedFilter] = useState<FeedFilter>('all')

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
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
    <div className="app-frame">
      <div
        className="app-workspace"
        data-feed={pathname === '/' ? 'true' : 'false'}
        data-page={pathname.split('/')[1] || 'home'}
      >
        <Sidebar feedFilter={feedFilter} onFeedFilterChange={setFeedFilter} />
        <main className="shell__center app-content" data-page={pathname.split('/')[1] || 'home'}>
          <Suspense fallback={<Spinner label="Loading…" />}>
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
              <Route path="/chats" element={<Chats />} />
              <Route path="/chats/:chatId" element={<Chats />} />
              <Route path="/post/:id" element={<PostDetail />} />
              <Route path="/me" element={<Profile />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/user/:uid" element={<Profile />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/about" element={<About />} />
              <Route path="/moderation" element={<Moderation />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </main>
        {pathname === '/' ? <RightPanel deptTab={deptTab} /> : null}
      </div>
      {pathname !== '/create' && !pathname.startsWith('/chats') ? (
        <IconButton
          className="mobile-create"
          icon={<Plus size={21} aria-hidden="true" />}
          label="Create"
          variant="primary"
          onClick={() => navigate('/create')}
        />
      ) : null}
      {pathname !== '/create' ? (
        <BottomBar
          value={feedFilter}
          pathname={pathname}
          onChange={(value) => {
            setFeedFilter(value)
            navigate('/')
          }}
          onNavigate={(path) => navigate(path)}
        />
      ) : null}
      <InstallSheet />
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
