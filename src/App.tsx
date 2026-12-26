import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { BottomBar } from './components/BottomBar'
import { Sidebar } from './components/Sidebar'
import { ThisWeek } from './components/ThisWeek'
import { InstallPopup } from './components/InstallPopup'
import { Spinner } from './components/EmptyState'
import { Landing } from './screens/Landing'
import { Login } from './screens/Login'
import { SignUp } from './screens/SignUp'
import { VerifyEmail } from './screens/VerifyEmail'
import { Onboarding } from './screens/Onboarding'
import { Today } from './screens/Today'
import { PostDetail } from './screens/PostDetail'
import { Events } from './screens/Events'
import { CreatePost } from './screens/CreatePost'
import { Notes } from './screens/Notes'
import { Kattas } from './screens/Kattas'
import { KattaPage } from './screens/KattaPage'
import { Alerts } from './screens/Alerts'
import { Search } from './screens/Search'
import { Profile } from './screens/Profile'
import { Settings } from './screens/Settings'
import { About } from './screens/About'
import { Moderation } from './screens/Moderation'

function SetupNotice() {
  return (
    <div className="app">
      <div className="screen stack stack--3">
        <h1 className="large-title">Katta</h1>
        <div className="notice">
          Firebase is not configured yet. Copy <code>.env.example</code> to <code>.env</code> and add
          your project keys, then restart the dev server.
        </div>
      </div>
    </div>
  )
}

function Splash() {
  return (
    <div className="app">
      <div className="screen">
        <Spinner label="Loading Katta…" />
      </div>
    </div>
  )
}

function Shell() {
  return (
    <div className="app">
      <Sidebar />
      <main className="main-pane">
        <Routes>
          <Route path="/today" element={<Today />} />
          <Route path="/kattas" element={<Kattas />} />
          <Route path="/katta/:kid" element={<KattaPage />} />
          <Route path="/post/:id" element={<PostDetail />} />
          <Route path="/events" element={<Events />} />
          <Route path="/create" element={<CreatePost />} />
          <Route path="/notes" element={<Notes />} />
          <Route path="/alerts" element={<Alerts />} />
          <Route path="/search" element={<Search />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/about" element={<About />} />
          <Route path="/moderation" element={<Moderation />} />
          <Route path="*" element={<Navigate to="/today" replace />} />
        </Routes>
      </main>
      <ThisWeek />
      <BottomBar />
      <InstallPopup />
    </div>
  )
}

export function App() {
  const { status, configured, error, pendingEmailLink, retryProfile, logOut } = useAuth()

  if (!configured) return <SetupNotice />
  if (status === 'loading') return <Splash />
  if (status === 'error') {
    return (
      <div className="app">
        <div className="screen stack stack--3">
          <h1 className="large-title">Could not load profile</h1>
          <p className="error-text" role="alert">
            {error ?? 'Could not load your profile. Please try again.'}
          </p>
          <button className="btn" onClick={retryProfile}>
            Retry
          </button>
          <button className="btn btn--ghost" onClick={logOut}>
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
      <div className="app">
        <main className="main-pane">
          <Routes>
            <Route
              path="/"
              element={pendingEmailLink ? <Navigate to="/login" replace /> : <Landing />}
            />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<SignUp />} />
            <Route path="*" element={<Navigate to={pendingEmailLink ? '/login' : '/'} replace />} />
          </Routes>
        </main>
        <InstallPopup />
      </div>
    )
  }

  return <Shell />
}
