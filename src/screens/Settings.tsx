import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, ChevronRight } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { Sheet } from '../components/Sheet'
import { InstallButtons } from '../components/InstallButtons'
import { DepartmentPicker } from '../components/Pickers'
import { YearPicker } from '../components/Pickers'
import { applyTheme, getTheme, type ThemeChoice } from '../lib/theme'
import { updateUserProfile } from '../lib/firestore'
import { yearById } from '../data/constants'

const NOTIFY_KEY = 'katta-notifications'

export function Settings() {
  const { profile, logOut, removeAccount } = useAuth()
  const navigate = useNavigate()
  const [theme, setTheme] = useState<ThemeChoice>(getTheme())
  const [notify, setNotify] = useState(localStorage.getItem(NOTIFY_KEY) === 'on')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Edit profile sheet state
  const [editOpen, setEditOpen] = useState(false)
  const [editName, setEditName] = useState('')
  const [editDept, setEditDept] = useState('')
  const [editYear, setEditYear] = useState('')
  const [editError, setEditError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const year = yearById(profile?.year)

  const chooseTheme = (choice: ThemeChoice) => {
    setTheme(choice)
    applyTheme(choice)
  }

  const toggleNotify = async () => {
    const next = !notify
    if (next && 'Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission()
    }
    setNotify(next)
    localStorage.setItem(NOTIFY_KEY, next ? 'on' : 'off')
  }

  const doLogOut = async () => {
    await logOut()
    navigate('/', { replace: true })
  }

  const doDelete = async () => {
    setBusy(true)
    setError(null)
    try {
      await removeAccount()
      navigate('/', { replace: true })
    } catch {
      setError('Please log in again, then delete your account.')
      setBusy(false)
    }
  }

  const openEdit = () => {
    setEditName(profile?.name ?? '')
    setEditDept(profile?.department ?? '')
    setEditYear(profile?.year ?? '')
    setEditError(null)
    setEditOpen(true)
  }

  const saveProfile = async () => {
    if (!profile) return
    if (!editName.trim()) { setEditError('Name cannot be empty.'); return }
    if (!editDept) { setEditError('Please select a department.'); return }
    if (!editYear) { setEditError('Please select a year.'); return }
    setSaving(true)
    setEditError(null)
    try {
      await updateUserProfile(profile.uid, {
        name: editName.trim(),
        department: editDept,
        year: editYear
      })
      setEditOpen(false)
    } catch (err) {
      setEditError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <header className="topbar">
        <button className="iconbtn" onClick={() => navigate(-1)} aria-label="Back">
          <ArrowLeft size={22} aria-hidden="true" />
        </button>
        <h1 className="section-title">Settings</h1>
        <span style={{ width: '2.75rem' }} />
      </header>

      <div className="screen" style={{ paddingTop: 0 }}>
        <div className="stack stack--3">
          <section>
            <p className="week-label">Account</p>
            <div className="list-group">
              <div className="list-row">
                <span className="grow">
                  <span className="small">Name</span>
                  <span className="body" style={{ display: 'block' }}>{profile?.name}</span>
                </span>
              </div>
              <div className="list-row">
                <span className="grow">
                  <span className="small">Email (only you can see this)</span>
                  <span className="body" style={{ display: 'block' }}>{profile?.email}</span>
                </span>
              </div>
              <div className="list-row">
                <span className="grow">
                  <span className="small">Department and year</span>
                  <span className="body" style={{ display: 'block' }}>
                    {profile?.department} · {profile?.year} ({year?.name})
                  </span>
                </span>
              </div>
              <button className="list-row" onClick={openEdit}>
                <span className="grow body" style={{ color: 'var(--accent)' }}>Edit profile</span>
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            </div>
          </section>

          <section>
            <p className="week-label">Notifications</p>
            <div className="list-group">
              <button className="list-row" onClick={toggleNotify} aria-pressed={notify}>
                <span className="grow body">Reminders for exams, forms and fees</span>
                <span className="small">{notify ? 'On' : 'Off'}</span>
              </button>
            </div>
          </section>

          <section>
            <p className="week-label">Appearance</p>
            <div className="list-group">
              {(
                [
                  ['system', 'Match my phone'],
                  ['light', 'Light'],
                  ['dark', 'Dark']
                ] as [ThemeChoice, string][]
              ).map(([value, label]) => (
                <button
                  key={value}
                  className="list-row"
                  aria-pressed={theme === value}
                  onClick={() => chooseTheme(value)}
                >
                  <span className="grow body">{label}</span>
                  {theme === value ? <span className="small">Selected</span> : null}
                </button>
              ))}
            </div>
          </section>

          <section>
            <p className="week-label">App</p>
            <InstallButtons />
            <div className="list-group" style={{ marginTop: 'var(--sp-1)' }}>
              <a className="list-row" href="mailto:katta@example.com?subject=Katta%20problem">
                <span className="grow body">Report a problem</span>
                <ChevronRight size={18} aria-hidden="true" />
              </a>
              <Link className="list-row" to="/about">
                <span className="grow body">About Katta</span>
                <ChevronRight size={18} aria-hidden="true" />
              </Link>
            </div>
          </section>

          <section>
            <div className="list-group">
              <button className="list-row" onClick={doLogOut}>
                <span className="grow body" style={{ color: 'var(--accent)' }}>
                  Log out
                </span>
              </button>
              <button className="list-row" onClick={() => setConfirmDelete(true)}>
                <span className="grow body" style={{ color: 'var(--danger)' }}>
                  Delete account
                </span>
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* Edit profile sheet */}
      <Sheet open={editOpen} onClose={() => setEditOpen(false)} title="Edit profile">
        <div className="stack stack--3">
          <div className="stack">
            <label className="label" htmlFor="edit-name">Name</label>
            <input
              id="edit-name"
              className="field"
              value={editName}
              onChange={(e) => { setEditName(e.target.value); setEditError(null) }}
              placeholder="Your name"
              maxLength={60}
            />
          </div>

          <div className="stack">
            <p className="label">Department</p>
            <DepartmentPicker value={editDept} onChange={(id) => { setEditDept(id); setEditError(null) }} />
          </div>

          <div className="stack">
            <p className="label">Year</p>
            <YearPicker value={editYear} onChange={(id) => { setEditYear(id); setEditError(null) }} />
          </div>

          {editError ? (
            <p className="error-text" role="alert">{editError}</p>
          ) : null}

          <button className="btn" onClick={saveProfile} disabled={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
          <button className="btn btn--ghost" onClick={() => setEditOpen(false)}>
            Cancel
          </button>
        </div>
      </Sheet>

      {/* Delete account confirmation sheet */}
      <Sheet
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete your account?"
      >
        <div className="stack">
          <p className="body">
            This removes your profile and personal data. Your posts stay but show no name. This
            cannot be undone.
          </p>
          {error ? (
            <p className="error-text" role="alert">
              {error}
            </p>
          ) : null}
          <button className="btn" style={{ background: 'var(--danger)', color: '#fff' }} onClick={doDelete} disabled={busy}>
            {busy ? 'Deleting…' : 'Delete account'}
          </button>
          <button className="btn btn--ghost" onClick={() => setConfirmDelete(false)}>
            Cancel
          </button>
        </div>
      </Sheet>
    </>
  )
}
