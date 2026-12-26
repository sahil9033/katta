import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { BottomBar } from './components/BottomBar'
import { Sidebar } from './components/Sidebar'
import { RightPanel } from './components/RightPanel'
import { InstallSheet } from './components/InstallSheet'
import { Spinner } from './components/EmptyState'
import { Landing } from './screens/Landing'
import { Login } from './screens/Login'
import { SignUp } from './screens/SignUp'
import { VerifyEmail } from './screens/VerifyEmail'
import { Onboarding } from './screens/Onboarding'
import { Home } from './screens/Home'
import { Teams } from './screens/Teams'
import { CreatePost } from './screens/CreatePost'
import { Chats } from './screens/Chats'
import { Kattas } from './screens/Kattas'
import { PostDetail } from './screens/PostDetail'
import { Search } from './screens/Search'
import { Profile } from './screens/Profile'
import { Settings } from './screens/Settings'
import { About } from './screens/About'
import { Moderation } from './screens/Moderation'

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
  const [deptTab, setDeptTab] = useState<string | null>(null)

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
        navigate('/search')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navigate])

  return (
    <div className="shell">
      <Sidebar />
      <main className="shell__center">
        <Routes>
          <Route path="/" element={<Home onDeptChange={setDeptTab} />} />
          <Route path="/teams" element={<Teams />} />
          <Route path="/teams/:teamId" element={<Teams />} />
          <Route path="/create" element={<CreatePost />} />
          <Route path="/chats" element={<Chats />} />
          <Route path="/chats/:chatId" element={<Chats />} />
          <Route path="/kattas" element={<Kattas />} />
          <Route path="/kattas/:deptId" element={<Kattas />} />
          <Route path="/post/:id" element={<PostDetail />} />
          <Route path="/search" element={<Search />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/user/:uid" element={<Profile />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/about" element={<About />} />
          <Route path="/moderation" element={<Moderation />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <RightPanel deptTab={deptTab} />
      <BottomBar />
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
          <button className="btn" onClick={retryProfile}>
            Retry
          </button>
          <button className="btn btn--secondary" onClick={logOut}>
            Log out
          </button>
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
