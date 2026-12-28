import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, ExternalLink, Github, Instagram } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { TopBar } from '../components/TopBar'
import { ReleaseUpdateBanner } from '../components/ReleaseUpdateBanner'
import { Sheet } from '../components/Sheet'
import { Button } from '../components/ui/button-clean'
import { IconButton } from '../components/ui/icon-button-clean'
import { Card, CardContent } from '../components/ui/card-clean'
import { SegmentedControl } from '../components/ui/segmented-control-clean'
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
          <IconButton
            icon={<ArrowLeft size={20} strokeWidth={2} aria-hidden="true" />}
            label="Back"
            onClick={() => navigate(-1)}
          />
        }
      />

      <div className="card-stack settings-groups">
        <ReleaseUpdateBanner alwaysVisible />
        <Card>
          <CardContent>
            <div className="stack">
              <p className="label">Theme</p>
              <SegmentedControl<ThemeChoice>
                aria-label="Theme"
                fullWidth
                size="lg"
                options={[
                  { value: 'system', label: 'System' },
                  { value: 'light', label: 'Light' },
                  { value: 'dark', label: 'Dark' }
                ]}
                value={theme}
                onChange={(v) => changeTheme(v)}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <div className="stack">
              <p className="label">Who can send friend requests</p>
              <SegmentedControl<RequestPolicy>
                aria-label="Who can send friend requests"
                options={[
                  { value: 'anyone', label: 'Anyone in college' },
                  { value: 'dept', label: 'My department' },
                  { value: 'nobody', label: 'Nobody' }
                ]}
                value={profile?.requestPolicy ?? 'anyone'}
                onChange={(v) => void changePolicy(v)}
                size="lg"
              />
            </div>
          </CardContent>
        </Card>

        <Card className="settings-developer-card">
          <CardContent>
            <div className="stack">
              <div className="row between wrap" style={{ gap: 8 }}>
                <div>
                  <h2 className="heading" style={{ fontSize: 20, marginBottom: 4 }}>Developer Sahil</h2>
                  <strong style={{ fontSize: 16 }}>Sahil Patil</strong>
                  <p className="small">Founder &amp; Developer · Katta</p>
                </div>
                <Link to="/about" className="small settings-link" style={{ fontWeight: 600 }}>
                  About &amp; Privacy →
                </Link>
              </div>
              <div className="row wrap" style={{ gap: 8 }}>
                <a
                  href="https://www.instagram.com/sahiil.env?jplx=cW5yYnd2ZjNlM2hs"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Developer Sahil on Instagram (opens in a new tab)"
                  className="feed-link"
                  style={{ minHeight: 44 }}
                >
                  <Instagram size={18} aria-hidden="true" />
                  <span>Instagram</span>
                  <ExternalLink size={14} aria-hidden="true" />
                </a>
                <a
                  href="https://github.com/sahil9033"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Developer Sahil on GitHub (opens in a new tab)"
                  className="feed-link"
                  style={{ minHeight: 44 }}
                >
                  <Github size={18} aria-hidden="true" />
                  <span>GitHub</span>
                  <ExternalLink size={14} aria-hidden="true" />
                </a>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <div className="settings-actions">
              <Button variant="secondary" onClick={() => void logOut()}>
                Log out
              </Button>
              <Button variant="destructive" onClick={() => setConfirmDelete(true)}>
                Delete account
              </Button>
            </div>
          </CardContent>
        </Card>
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
          <Button
            variant="destructive"
            loading={busy}
            disabled={busy}
            onClick={() => void handleDelete()}
          >
            {busy ? 'Deleting…' : 'Delete account permanently'}
          </Button>
        </div>
      </Sheet>
    </div>
  )
}
