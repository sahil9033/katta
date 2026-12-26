import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { TopBar } from '../components/TopBar'
import { Sheet } from '../components/Sheet'
import { applyTheme, getTheme, type ThemeChoice } from '../lib/theme'
import { updateUserProfile } from '../lib/firestore'
import type { RequestPolicy } from '../data/types'

export function Settings() {
  const { profile, logOut, removeAccount } = useAuth()
  const navigate = useNavigate()
  const [theme, setThemeState] = useState<ThemeChoice>(getTheme())
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const changeTheme = (choice: ThemeChoice) => {
    applyTheme(choice)
    setThemeState(choice)
  }

  const changePolicy = async (policy: RequestPolicy) => {
    if (!profile) return
    await updateUserProfile(profile.uid, { requestPolicy: policy })
  }

  const handleDelete = async () => {
    setBusy(true)
    setError(null)
    try {
      await removeAccount()
    } catch {
      setError('Log out and log back in, then delete your account.')
      setBusy(false)
    }
  }

  return (
    <div>
      <TopBar
        title="Settings"
        left={
          <button className="iconbtn" onClick={() => navigate(-1)} aria-label="Back">
            <ArrowLeft size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        }
      />

      <div className="feed-row">
        <p className="label">Theme</p>
        <div className="row">
          {(['system', 'light', 'dark'] as const).map((t) => (
            <button
              key={t}
              className={theme === t ? 'btn btn--sm' : 'btn btn--secondary btn--sm'}
              onClick={() => changeTheme(t)}
            >
              {t === 'system' ? 'System' : t === 'light' ? 'Light' : 'Dark'}
            </button>
          ))}
        </div>
      </div>

      <div className="feed-row">
        <p className="label">Who can send friend requests</p>
        <div className="row wrap">
          {(
            [
              ['anyone', 'Anyone in college'],
              ['dept', 'My department'],
              ['nobody', 'Nobody']
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              className={profile?.requestPolicy === val ? 'btn btn--sm' : 'btn btn--secondary btn--sm'}
              onClick={() => void changePolicy(val)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="feed-row">
        <Link to="/about" style={{ fontWeight: 600 }}>
          About &amp; Privacy
        </Link>
      </div>

      <div className="pad stack">
        <button className="btn btn--secondary" onClick={() => void logOut()}>
          Log out
        </button>
        <button className="btn btn--danger" onClick={() => setConfirmDelete(true)}>
          Delete account
        </button>
      </div>

      <Sheet
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete your account?"
      >
        <div className="stack">
          <p className="small">
            This removes your profile, posts, and friendships. This cannot be undone.
          </p>
          {error ? <p className="error-text">{error}</p> : null}
          <button className="btn btn--danger" onClick={() => void handleDelete()} disabled={busy}>
            {busy ? 'Deleting…' : 'Delete account permanently'}
          </button>
        </div>
      </Sheet>
    </div>
  )
}
