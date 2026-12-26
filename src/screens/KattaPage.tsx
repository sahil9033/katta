import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Hash, Users } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { PostCard } from '../components/PostCard'
import { Ledge } from '../components/Ledge'
import { EmptyState, Spinner } from '../components/EmptyState'
import { Sheet } from '../components/Sheet'
import {
  fetchKattaFeed,
  fetchNotes,
  getKattaMembers,
  getKattas,
  getMemberships,
  getSavedIds,
  isGoing,
  joinKatta,
  leaveKatta,
  reportContent,
  setGoing,
  toggleSaved
} from '../lib/db'
import { kattaById } from '../data/constants'
import { timeAgo } from '../lib/date'
import type { Katta, Post } from '../data/types'

const REPORT_REASONS = ['Spam', 'Not relevant', 'Offensive', 'Fake information', 'Other']

type TabId = 'feed' | 'ask' | 'notes' | 'events' | 'people'

const TABS: { id: TabId; label: string }[] = [
  { id: 'feed', label: 'Feed' },
  { id: 'ask', label: 'Ask' },
  { id: 'notes', label: 'Notes' },
  { id: 'events', label: 'Events' },
  { id: 'people', label: 'People' }
]

/** One Katta: its ledge, its rules, and posts grouped into tabs. */
export function KattaPage() {
  const { kid = '' } = useParams<{ kid: string }>()
  const { profile } = useAuth()
  const navigate = useNavigate()

  const [katta, setKatta] = useState<Katta | null>(null)
  const [posts, setPosts] = useState<Post[]>([])
  const [memberCount, setMemberCount] = useState(0)
  const [joined, setJoined] = useState(false)
  const [tab, setTab] = useState<TabId>('feed')
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [busy, setBusy] = useState(false)
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set())
  const [goingIds, setGoingIds] = useState<Set<string>>(new Set())
  const [notes, setNotes] = useState<{ id: string; title: string; subject: string; fileUrl: string }[]>([])
  const [notesLoading, setNotesLoading] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [reportTarget, setReportTarget] = useState<string | null>(null)

  const showToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 2500)
  }

  const load = useCallback(async () => {
    if (!kid) return
    setLoading(true)
    setNotFound(false)
    try {
      const list = await getKattas()
      const found = list.find((k) => k.id === kid) ?? kattaById(kid) ?? null
      if (!found) {
        setNotFound(true)
        setKatta(null)
        return
      }
      setKatta(found)
      const [members, feed] = await Promise.all([
        getKattaMembers(kid),
        fetchKattaFeed(kid, null)
      ])
      setMemberCount(members.length)
      setPosts(feed.posts)
      if (profile) {
        const [memberships, saved] = await Promise.all([
          getMemberships(profile.uid),
          getSavedIds(profile.uid)
        ])
        setJoined(memberships.includes(kid))
        setSavedIds(new Set(saved))
        const going = await Promise.all(
          feed.posts
            .filter((p) => p.type === 'event')
            .map(async (p) => [p.id, await isGoing(p.id, profile.uid)] as const)
        )
        setGoingIds(new Set(going.filter(([, v]) => v).map(([id]) => id)))
      }
    } finally {
      setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kid, profile?.uid])

  useEffect(() => {
    void load()
  }, [load])

  // Notes only make sense for a department Katta.
  useEffect(() => {
    if (tab !== 'notes' || !katta?.deptId || !profile) return
    let active = true
    setNotesLoading(true)
    ;(async () => {
      try {
        const list = await fetchNotes({ department: katta.deptId as string, year: profile.year })
        if (active) setNotes(list.map((n) => ({ id: n.id, title: n.title, subject: n.subject, fileUrl: n.fileUrl })))
      } finally {
        if (active) setNotesLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [tab, katta?.deptId, profile])

  const ledgePeople = useMemo(() => {
    const seen = new Map<string, string>()
    posts.forEach((p) => {
      if (p.organiserName && p.organiserName !== 'Student') seen.set(p.organiserName, p.organiserName)
    })
    return [...seen.values()].map((name) => ({ name }))
  }, [posts])

  const visiblePosts = useMemo(() => {
    if (tab === 'ask') return posts.filter((p) => p.type === 'ask')
    if (tab === 'events') return posts.filter((p) => p.type === 'event')
    return posts
  }, [posts, tab])

  const toggleJoin = async () => {
    if (!profile || !katta) return
    setBusy(true)
    try {
      if (joined) await leaveKatta(profile.uid, katta.id)
      else await joinKatta(profile.uid, katta.id)
      setJoined((v) => !v)
      setMemberCount((c) => Math.max(0, c + (joined ? -1 : 1)))
    } finally {
      setBusy(false)
    }
  }

  const handleSave = async (post: Post) => {
    if (!profile) return
    const isSaved = savedIds.has(post.id)
    await toggleSaved(profile.uid, post.id, !isSaved)
    setSavedIds((prev) => {
      const next = new Set(prev)
      if (isSaved) next.delete(post.id)
      else next.add(post.id)
      return next
    })
    showToast(isSaved ? 'Removed from saved' : 'Saved')
  }

  const handleShare = async (post: Post) => {
    const url = `${window.location.origin}/post/${post.id}`
    if (navigator.share) {
      try { await navigator.share({ title: post.title, url }) } catch { /* cancelled */ }
    } else {
      await navigator.clipboard.writeText(url)
      showToast('Link copied')
    }
  }

  const toggleGoing = async (post: Post) => {
    if (!profile) return
    const going = goingIds.has(post.id)
    await setGoing(post.id, profile.uid, !going)
    setGoingIds((prev) => {
      const next = new Set(prev)
      if (going) next.delete(post.id)
      else next.add(post.id)
      return next
    })
  }

  const handleReport = async (reason: string) => {
    if (!profile || !reportTarget) return
    await reportContent('post', reportTarget, reason, profile.uid)
    setReportTarget(null)
    showToast('Reported. A moderator will review it.')
  }

  return (
    <>
      <header className="topbar">
        <button className="iconbtn" onClick={() => navigate(-1)} aria-label="Back">
          <ArrowLeft size={22} aria-hidden="true" />
        </button>
        <div className="grow" style={{ minWidth: 0 }}>
          <p className="topbar__date">Katta</p>
          <h1 className="large-title" style={{ fontSize: '1.25rem' }}>
            {katta?.name ?? '…'}
          </h1>
        </div>
      </header>

      <div className="screen" style={{ paddingTop: 0 }}>
        {loading ? (
          <Spinner label="Loading Katta…" />
        ) : notFound || !katta ? (
          <EmptyState title="This Katta does not exist.">
            <button className="btn btn--outline" onClick={() => navigate('/kattas')}>
              See all Kattas
            </button>
          </EmptyState>
        ) : (
          <div className="stack stack--3">
            <div className="stack">
              <p className="body">{katta.about}</p>
              <div className="row" style={{ gap: '0.5rem' }}>
                <span className="caption row" style={{ gap: '0.25rem' }}>
                  <Hash size={13} aria-hidden="true" /> {katta.type === 'dept' ? 'Department' : katta.type}
                </span>
                <span className="caption row" style={{ gap: '0.25rem' }}>
                  <Users size={13} aria-hidden="true" /> {memberCount}{' '}
                  {memberCount === 1 ? 'member' : 'members'}
                </span>
              </div>
              <button className={joined ? 'btn btn--outline' : 'btn'} onClick={toggleJoin} disabled={busy}>
                {busy ? '…' : joined ? 'Joined ✓' : 'Join this Katta'}
              </button>
            </div>

            <Ledge people={ledgePeople} count={ledgePeople.length} />

            {/* Rules — plain sentence case */}
            <div className="notice">
              Be kind. No spam, no personal attacks. Anything college-wide still needs a moderator.
            </div>

            {/* Tabs */}
            <div className="chip-row" role="tablist" aria-label="Katta sections">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  className="chip"
                  role="tab"
                  aria-selected={tab === t.id}
                  aria-pressed={tab === t.id}
                  onClick={() => setTab(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {tab === 'people' ? (
              memberCount === 0 ? (
                <EmptyState title="No one has joined yet. Be the first." />
              ) : (
                <div className="notice">
                  {memberCount} {memberCount === 1 ? 'student has' : 'students have'} joined this
                  Katta. Names show on their posts and replies.
                </div>
              )
            ) : tab === 'notes' ? (
              !katta.deptId ? (
                <EmptyState title="Notes live in the Library.">
                  <p className="small">This is an interest Katta, so it has no subject notes.</p>
                </EmptyState>
              ) : notesLoading ? (
                <Spinner label="Loading notes…" />
              ) : notes.length === 0 ? (
                <EmptyState title="No notes for your year yet." />
              ) : (
                <div className="list-group">
                  {notes.map((n) => (
                    <a key={n.id} className="list-row" href={n.fileUrl} target="_blank" rel="noreferrer noopener">
                      <span className="grow stack stack--1">
                        <span className="body" style={{ fontWeight: 600 }}>{n.title}</span>
                        {n.subject ? <span className="small">{n.subject}</span> : null}
                      </span>
                    </a>
                  ))}
                </div>
              )
            ) : visiblePosts.length === 0 ? (
              <EmptyState title={tab === 'ask' ? 'No questions here yet.' : 'Nothing here yet.'}>
                <button className="btn" onClick={() => navigate('/create')}>
                  Post something
                </button>
              </EmptyState>
            ) : (
              <div className="stack stack--3">
                {visiblePosts.map((post) => (
                  <div key={post.id} className="stack" style={{ gap: 0 }}>
                    <p className="caption" style={{ marginBottom: '0.25rem' }}>
                      {timeAgo(post.createdAt)}
                    </p>
                    <PostCard
                      post={post}
                      mainLabel={post.type === 'event' && goingIds.has(post.id) ? 'Going ✓' : undefined}
                      onMain={post.type === 'event' ? () => void toggleGoing(post) : undefined}
                      saved={savedIds.has(post.id)}
                      onSave={() => void handleSave(post)}
                      onShare={() => void handleShare(post)}
                      onReport={() => setReportTarget(post.id)}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {toast ? (
        <div
          role="status"
          className="notice"
          style={{
            position: 'fixed',
            left: 'var(--margin)',
            right: 'var(--margin)',
            bottom: '5.5rem',
            maxWidth: 600,
            margin: '0 auto',
            zIndex: 60,
            textAlign: 'center'
          }}
        >
          {toast}
        </div>
      ) : null}

      <Sheet open={Boolean(reportTarget)} onClose={() => setReportTarget(null)} title="Report this post">
        <div className="stack">
          {REPORT_REASONS.map((reason) => (
            <button
              key={reason}
              className="list-row"
              style={{ borderRadius: 'var(--radius-field)' }}
              onClick={() => void handleReport(reason)}
            >
              {reason}
            </button>
          ))}
        </div>
      </Sheet>
    </>
  )
}
