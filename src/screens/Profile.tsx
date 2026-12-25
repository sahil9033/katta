import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Pencil, Settings as SettingsIcon } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { Avatar } from '../components/Avatar'
import { DepartmentTag } from '../components/DepartmentTag'
import { PostCard } from '../components/PostCard'
import { EmptyState, Spinner } from '../components/EmptyState'
import { Sheet } from '../components/Sheet'
import { fetchMyPosts, fetchSavedPosts, updateUserProfile } from '../lib/firestore'
import { uploadAvatar } from '../lib/storage'
import { yearById } from '../data/constants'
import type { Post } from '../data/types'

type Tab = 'posts' | 'saved'

export function Profile() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [tab, setTab] = useState<Tab>('posts')
  const [posts, setPosts] = useState<Post[]>([])
  const [saved, setSaved] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [photoError, setPhotoError] = useState<string | null>(null)

  // Skills sheet state
  const [skillsSheetOpen, setSkillsSheetOpen] = useState(false)
  const [editSkills, setEditSkills] = useState<string[]>([])
  const [newSkill, setNewSkill] = useState('')
  const [skillError, setSkillError] = useState<string | null>(null)
  const [savingSkills, setSavingSkills] = useState(false)
  const skillInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let active = true
    ;(async () => {
      if (!profile) return
      setLoading(true)
      const [mine, savedPosts] = await Promise.all([
        fetchMyPosts(profile.uid),
        fetchSavedPosts(profile.uid)
      ])
      if (!active) return
      setPosts(mine)
      setSaved(savedPosts)
      setLoading(false)
    })()
    return () => {
      active = false
    }
  }, [profile])

  const [localPhotoURL, setLocalPhotoURL] = useState<string | null>(null)

  const changePhoto = async (file?: File) => {
    if (!file || !profile) return
    // Show preview immediately using object URL
    const preview = URL.createObjectURL(file)
    setLocalPhotoURL(preview)
    setPhotoBusy(true)
    setPhotoError(null)
    try {
      const url = await uploadAvatar(profile.uid, file)
      await updateUserProfile(profile.uid, { photoURL: url })
      setLocalPhotoURL(url)   // replace blob URL with permanent URL
    } catch (err) {
      setLocalPhotoURL(null)  // revert preview on error
      setPhotoError((err as Error).message)
    } finally {
      setPhotoBusy(false)
    }
  }

  const displayPhotoURL = localPhotoURL ?? profile?.photoURL ?? null

  const openSkillsSheet = () => {
    setEditSkills(profile?.skills ?? [])
    setNewSkill('')
    setSkillError(null)
    setSkillsSheetOpen(true)
  }

  const addSkill = () => {
    const trimmed = newSkill.trim()
    if (!trimmed) return
    if (trimmed.length > 20) { setSkillError('Skill name must be 20 characters or less.'); return }
    if (editSkills.length >= 10) { setSkillError('You can add up to 10 skills.'); return }
    if (editSkills.map((s) => s.toLowerCase()).includes(trimmed.toLowerCase())) {
      setSkillError('That skill is already added.'); return
    }
    setSkillError(null)
    setEditSkills((prev) => [...prev, trimmed])
    setNewSkill('')
    skillInputRef.current?.focus()
  }

  const removeSkill = (skill: string) => {
    setEditSkills((prev) => prev.filter((s) => s !== skill))
  }

  const saveSkills = async () => {
    if (!profile) return
    setSavingSkills(true)
    try {
      await updateUserProfile(profile.uid, { skills: editSkills })
      setSkillsSheetOpen(false)
    } catch (err) {
      setSkillError((err as Error).message)
    } finally {
      setSavingSkills(false)
    }
  }

  const year = yearById(profile?.year)
  const list = tab === 'posts' ? posts : saved

  return (
    <>
      <header className="topbar">
        <button className="iconbtn" onClick={() => navigate(-1)} aria-label="Back">
          <ArrowLeft size={22} aria-hidden="true" />
        </button>
        <Link to="/settings" className="iconbtn" aria-label="Settings">
          <SettingsIcon size={22} aria-hidden="true" />
        </Link>
      </header>

      <div className="screen" style={{ paddingTop: 0 }}>
        <div className="stack stack--3">
          {/* Avatar + info row */}
          <div className="row" style={{ gap: 'var(--sp-2)' }}>
            <label aria-label="Change photo" style={{ cursor: 'pointer' }}>
              <Avatar name={profile?.name} src={displayPhotoURL} large alt="Your photo" />
              <input
                type="file"
                accept="image/*"
                className="visually-hidden"
                onChange={(e) => changePhoto(e.target.files?.[0])}
              />
            </label>
            <div className="stack" style={{ gap: '0.25rem' }}>
              <h1 className="section-title">{profile?.name}</h1>
              <div className="row" style={{ gap: '0.5rem' }}>
                {profile ? <DepartmentTag id={profile.department} /> : null}
                <span className="small">
                  {profile?.year} · {year?.name}
                </span>
              </div>
              <span className="small">{photoBusy ? 'Uploading photo…' : 'Tap photo to change'}</span>
              {photoError ? <span className="error-text">{photoError}</span> : null}
            </div>
          </div>

          {/* Skills section */}
          <div className="stack" style={{ gap: 'var(--sp-1)' }}>
            <div className="row between">
              <span className="week-label" style={{ margin: 0 }}>Skills</span>
              <button
                className="iconbtn"
                style={{ width: 'auto', height: 'auto', padding: '0.25rem 0.5rem', borderRadius: 'var(--radius-pill)', fontSize: 'var(--t-small)', fontWeight: 600, color: 'var(--accent)' }}
                onClick={openSkillsSheet}
                aria-label="Edit skills"
              >
                <Pencil size={14} aria-hidden="true" />
                <span style={{ marginLeft: '0.25rem' }}>Edit</span>
              </button>
            </div>
            {profile?.skills?.length ? (
              <div className="chip-row">
                {profile.skills.map((s) => (
                  <span className="chip" key={s}>{s}</span>
                ))}
              </div>
            ) : (
              <button
                className="btn btn--ghost"
                style={{ alignSelf: 'flex-start', minHeight: 'var(--tap)', padding: '0 var(--sp-2)' }}
                onClick={openSkillsSheet}
              >
                + Add skills
              </button>
            )}
          </div>

          {profile?.isModerator ? (
            <Link to="/moderation" className="btn btn--outline">
              Moderation queue
            </Link>
          ) : null}

          {/* Tabs */}
          <div className="row" role="tablist" aria-label="Your content">
            <button
              className="chip"
              role="tab"
              aria-selected={tab === 'posts'}
              aria-pressed={tab === 'posts'}
              onClick={() => setTab('posts')}
            >
              My posts
            </button>
            <button
              className="chip"
              role="tab"
              aria-selected={tab === 'saved'}
              aria-pressed={tab === 'saved'}
              onClick={() => setTab('saved')}
            >
              Saved
            </button>
          </div>

          {loading ? (
            <Spinner />
          ) : list.length === 0 ? (
            <EmptyState title={tab === 'posts' ? 'You have not posted yet.' : 'Nothing saved yet.'} />
          ) : (
            <div className="stack stack--3">
              {list.map((post) => (
                <div key={post.id} className="stack">
                  {post.status === 'pending' ? <p className="small">Waiting for approval</p> : null}
                  <PostCard post={post} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Skills edit sheet */}
      <Sheet
        open={skillsSheetOpen}
        onClose={() => setSkillsSheetOpen(false)}
        title="Edit skills"
      >
        <div className="stack stack--3">
          {/* Current skills */}
          {editSkills.length > 0 ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--sp-1)' }}>
              {editSkills.map((skill) => (
                <span key={skill} className="skill-chip">
                  {skill}
                  <button
                    className="skill-chip__remove"
                    onClick={() => removeSkill(skill)}
                    aria-label={`Remove ${skill}`}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          ) : (
            <p className="small">No skills added yet.</p>
          )}

          {/* Add new skill */}
          <div className="row" style={{ gap: 'var(--sp-1)' }}>
            <input
              ref={skillInputRef}
              className="field"
              style={{ flex: 1 }}
              placeholder="e.g. React, Flutter, ML"
              value={newSkill}
              maxLength={20}
              onChange={(e) => { setNewSkill(e.target.value); setSkillError(null) }}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSkill() } }}
            />
            <button
              className="btn"
              style={{ width: 'auto', padding: '0 var(--sp-2)', flexShrink: 0 }}
              onClick={addSkill}
              disabled={!newSkill.trim()}
            >
              Add
            </button>
          </div>

          {skillError ? (
            <p className="error-text" role="alert">{skillError}</p>
          ) : null}
          <p className="small">{editSkills.length}/10 skills</p>

          <button className="btn" onClick={saveSkills} disabled={savingSkills}>
            {savingSkills ? 'Saving…' : 'Save'}
          </button>
          <button className="btn btn--ghost" onClick={() => setSkillsSheetOpen(false)}>
            Cancel
          </button>
        </div>
      </Sheet>
    </>
  )
}
