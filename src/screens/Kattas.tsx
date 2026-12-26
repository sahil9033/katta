import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { ALL_SEMESTERS, DEPARTMENTS, departmentById } from '../data/constants'
import { TopBar } from '../components/TopBar'
import { PostRow } from '../components/PostRow'
import { Avatar } from '../components/Avatar'
import { EmptyState, Spinner } from '../components/EmptyState'
import { fetchFeedPage, fetchKattaNotes, listUsers } from '../lib/firestore'
import type { Post, UserProfile } from '../data/types'

export function Kattas() {
  const { deptId } = useParams<{ deptId: string }>()
  const { profile } = useAuth()
  const navigate = useNavigate()
  const selectedDept = departmentById(deptId) ?? departmentById(profile?.dept) ?? DEPARTMENTS[0]

  const [tab, setTab] = useState<'posts' | 'notes' | 'people'>('posts')
  const [semester, setSemester] = useState<number | null>(null)
  const [posts, setPosts] = useState<Post[]>([])
  const [notes, setNotes] = useState<Post[]>([])
  const [people, setPeople] = useState<UserProfile[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    ;(async () => {
      setLoading(true)
      try {
        const [feed, noteList, userList] = await Promise.all([
          fetchFeedPage(selectedDept.id),
          fetchKattaNotes(selectedDept.id, semester),
          listUsers(selectedDept.id)
        ])
        if (!active) return
        setPosts(feed.posts)
        setNotes(noteList)
        setPeople(userList)
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [selectedDept.id, semester])

  const canPostHere = profile?.dept === selectedDept.id

  return (
    <div>
      <TopBar
        title={`${selectedDept.short} Katta`}
        actions={
          canPostHere ? (
            <button className="btn btn--sm" onClick={() => navigate('/create')}>
              Post
            </button>
          ) : null
        }
      />

      {/* Department switcher */}
      <div className="tabs" role="tablist" aria-label="Choose department katta">
        {DEPARTMENTS.map((d) => (
          <Link
            key={d.id}
            to={`/kattas/${d.id}`}
            role="tab"
            className="tab-btn"
            aria-selected={selectedDept.id === d.id}
          >
            <span className="dept-dot" style={{ background: d.cssVar }} aria-hidden="true" />
            <span>{d.short}</span>
          </Link>
        ))}
      </div>

      {/* Section tabs: Posts, Notes, People */}
      <div className="tabs" role="tablist" aria-label="Katta sections">
        <button role="tab" className="tab-btn" aria-selected={tab === 'posts'} onClick={() => setTab('posts')}>
          Posts
        </button>
        <button role="tab" className="tab-btn" aria-selected={tab === 'notes'} onClick={() => setTab('notes')}>
          Notes
        </button>
        <button role="tab" className="tab-btn" aria-selected={tab === 'people'} onClick={() => setTab('people')}>
          People
        </button>
      </div>

      {tab === 'notes' ? (
        <div className="pad row wrap" style={{ borderBottom: '1px solid var(--line)' }}>
          <button
            className={semester === null ? 'btn btn--sm' : 'btn btn--secondary btn--sm'}
            onClick={() => setSemester(null)}
          >
            All sems
          </button>
          {ALL_SEMESTERS.map((s) => (
            <button
              key={s}
              className={semester === s ? 'btn btn--sm' : 'btn btn--secondary btn--sm'}
              onClick={() => setSemester(s)}
            >
              Sem {s}
            </button>
          ))}
        </div>
      ) : null}

      {loading ? (
        <Spinner />
      ) : tab === 'posts' ? (
        posts.length === 0 ? (
          <EmptyState
            title={`No posts in ${selectedDept.short} Katta yet.`}
            actionLabel={canPostHere ? 'Write a post' : 'Back to Home'}
            onAction={() => navigate(canPostHere ? '/create' : '/')}
          />
        ) : (
          posts.map((p) => <PostRow key={p.id} post={p} />)
        )
      ) : tab === 'notes' ? (
        notes.length === 0 ? (
          <EmptyState
            title="No notes shared for this semester yet."
            actionLabel="Share a Drive link"
            onAction={() => navigate('/create?type=notes')}
          />
        ) : (
          notes.map((n) => <PostRow key={n.id} post={n} />)
        )
      ) : people.length === 0 ? (
        <EmptyState title="No classmates here yet." />
      ) : (
        people.map((u) => (
          <Link key={u.uid} to={`/user/${u.uid}`} className="feed-row">
            <div className="row">
              <Avatar name={u.name} src={u.photoUrl} dept={u.dept} />
              <div>
                <p style={{ fontWeight: 700 }}>{u.name}</p>
                <p className="small">
                  {u.year} · {u.skills.slice(0, 4).join(', ')}
                </p>
              </div>
            </div>
          </Link>
        ))
      )}
    </div>
  )
}
