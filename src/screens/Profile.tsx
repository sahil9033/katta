import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Settings as SettingsIcon } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { Avatar } from '../components/Avatar'
import { DepartmentTag } from '../components/DepartmentTag'
import { PostCard } from '../components/PostCard'
import { EmptyState, Spinner } from '../components/EmptyState'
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

  const changePhoto = async (file?: File) => {
    if (!file || !profile) return
    setPhotoBusy(true)
    try {
      const url = await uploadAvatar(profile.uid, file)
      await updateUserProfile(profile.uid, { photoURL: url })
    } finally {
      setPhotoBusy(false)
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
          <div className="row" style={{ gap: 'var(--sp-2)' }}>
            <label aria-label="Change photo" style={{ cursor: 'pointer' }}>
              <Avatar name={profile?.name} src={profile?.photoURL} large alt="Your photo" />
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
            </div>
          </div>

          {profile?.skills?.length ? (
            <div className="chip-row">
              {profile.skills.map((s) => (
                <span className="chip" key={s}>
                  {s}
                </span>
              ))}
            </div>
          ) : null}

          {profile?.isModerator ? (
            <Link to="/moderation" className="btn btn--outline">
              Moderation queue
            </Link>
          ) : null}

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
    </>
  )
}
