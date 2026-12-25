import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { TopBar } from '../components/TopBar'
import { Avatar } from '../components/Avatar'
import { PostCard } from '../components/PostCard'
import { EmptyState, Spinner } from '../components/EmptyState'
import { Sheet } from '../components/Sheet'
import {
  fetchFeedPage,
  getSavedIds,
  isGoing,
  reportContent,
  setGoing,
  toggleSaved,
  type FeedCursor
} from '../lib/firestore'
import { daysLeftLabel, formatShort, todayLong, isUrgent, toDate } from '../lib/date'
import type { Post } from '../data/types'

const REPORT_REASONS = ['Spam', 'Not relevant', 'Offensive', 'Fake information', 'Other']

export function Today() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [everything, setEverything] = useState(false)
  const [posts, setPosts] = useState<Post[]>([])
  const [cursor, setCursor] = useState<FeedCursor | null>(null)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [goingIds, setGoingIds] = useState<Set<string>>(new Set())
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set())
  const [showAllPast, setShowAllPast] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [reportTarget, setReportTarget] = useState<string | null>(null)

  const viewer = { department: profile?.department ?? '', year: profile?.year ?? '' }

  const showToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 2500)
  }

  const load = useCallback(async () => {
    if (!profile) return
    setLoading(true)
    try {
      const page = await fetchFeedPage(viewer, everything)
      setPosts(page.posts)
      setCursor(page.cursor)
      setHasMore(page.hasMore)
      if (profile.uid) {
        const [goingEntries, savedList] = await Promise.all([
          Promise.all(
            page.posts
              .filter((p) => p.type === 'event')
              .map(async (p) => [p.id, await isGoing(p.id, profile.uid)] as const)
          ),
          getSavedIds(profile.uid)
        ])
        setGoingIds(new Set(goingEntries.filter(([, v]) => v).map(([id]) => id)))
        setSavedIds(new Set(savedList))
      }
    } finally {
      setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.uid, profile?.department, profile?.year, everything])

  useEffect(() => {
    void load()
  }, [load])

  const loadMore = async () => {
    if (!cursor) return
    setLoadingMore(true)
    try {
      const page = await fetchFeedPage(viewer, everything, cursor)
      setPosts((prev) => [...prev, ...page.posts])
      setCursor(page.cursor)
      setHasMore(page.hasMore)
    } finally {
      setLoadingMore(false)
    }
  }

  // "Next up": the soonest deadline or event among the visible posts.
  const nextUp = useMemo(() => {
    const candidates = posts
      .map((p) => ({ post: p, date: p.lastDate ?? p.eventDate }))
      .filter((c) => {
        const date = toDate(c.date)
        return date !== null && date.getTime() >= Date.now() - 86_400_000
      })
      .sort((a, b) => toDate(a.date)!.getTime() - toDate(b.date)!.getTime())
    return candidates[0] ?? null
  }, [posts])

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
      try {
        await navigator.share({ title: post.title, url })
      } catch { /* user cancelled */ }
    } else {
      await navigator.clipboard.writeText(url)
      showToast('Link copied')
    }
  }

  const handleReport = async (reason: string) => {
    if (!profile || !reportTarget) return
    await reportContent('post', reportTarget, reason, profile.uid)
    setReportTarget(null)
    showToast('Reported. A moderator will review it.')
  }

  const visible = showAllPast
    ? posts
    : posts.filter((p) => {
        const date = toDate(p.lastDate ?? p.eventDate)
        return !date || date.getTime() >= Date.now() - 86_400_000
      })

  return (
    <>
      <TopBar
        eyebrow={todayLong()}
        title="Today"
        actions={
          <>
            <button className="iconbtn" aria-label="Create post" onClick={() => navigate('/create')}>
              <Plus size={24} aria-hidden="true" />
            </button>
            <Link to="/profile" aria-label="Your profile">
              <Avatar name={profile?.name} src={profile?.photoURL} alt="Your profile" />
            </Link>
          </>
        }
      />

      <div className="screen" style={{ paddingTop: 0 }}>
        {profile ? (
          <div className="stack stack--3">
            <button
              className="chip"
              aria-pressed={everything}
              onClick={() => setEverything((v) => !v)}
              style={{ alignSelf: 'flex-start' }}
            >
              {everything ? 'Showing everything' : `${profile.department} · ${profile.year}`}
            </button>

            {nextUp ? (
              <Link
                to={`/post/${nextUp.post.id}`}
                className="card stack"
                style={{ border: '1px solid var(--line)' }}
              >
                <p className="small" style={{ textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  Next up
                </p>
                <p className="card-title">{nextUp.post.title}</p>
                <p
                  className="body"
                  style={{
                    fontWeight: 600,
                    color: isUrgent(nextUp.date) ? 'var(--urgent)' : 'var(--text)'
                  }}
                >
                  {daysLeftLabel(nextUp.date)} · {formatShort(nextUp.date)}
                </p>
              </Link>
            ) : null}

            {loading ? (
              <Spinner label="Loading your feed…" />
            ) : visible.length === 0 ? (
              <EmptyState
                title="You're all caught up."
                action={
                  hasMore || posts.length > 0 ? (
                    <button className="btn btn--ghost" onClick={() => setShowAllPast(true)}>
                      Show earlier posts
                    </button>
                  ) : undefined
                }
              />
            ) : (
              <div className="stack stack--3">
                {visible.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    mainLabel={
                      post.type === 'event'
                        ? goingIds.has(post.id)
                          ? 'Going ✓'
                          : 'I\'m going'
                        : 'Read more'
                    }
                    onMain={() =>
                      post.type === 'event' ? toggleGoing(post) : navigate(`/post/${post.id}`)
                    }
                    saved={savedIds.has(post.id)}
                    onSave={() => handleSave(post)}
                    onShare={() => handleShare(post)}
                    onReport={() => setReportTarget(post.id)}
                  />
                ))}
                {hasMore ? (
                  <button className="btn btn--outline" onClick={loadMore} disabled={loadingMore}>
                    {loadingMore ? 'Loading…' : 'Load more'}
                  </button>
                ) : null}
              </div>
            )}
          </div>
        ) : null}
      </div>

      {/* Toast */}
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

      {/* Report sheet */}
      <Sheet
        open={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        title="Report this post"
      >
        <div className="stack">
          {REPORT_REASONS.map((reason) => (
            <button
              key={reason}
              className="list-row"
              style={{ borderRadius: 'var(--radius-field)' }}
              onClick={() => handleReport(reason)}
            >
              {reason}
            </button>
          ))}
        </div>
      </Sheet>
    </>
  )
}
