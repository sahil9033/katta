import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Calendar, Plus } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { DEPARTMENTS, POST_TYPES } from '../data/constants'
import { TopBar } from '../components/TopBar'
import { PostRow } from '../components/PostRow'
import { EmptyState, Spinner } from '../components/EmptyState'
import { Sheet } from '../components/Sheet'
import {
  fetchFeedPage,
  fetchLiveEvents,
  fetchThisWeek,
  getBlockedIds,
  getSavedPostIds,
  isPostLiked,
  submitReport,
  togglePostLike,
  toggleSavedPost
} from '../lib/firestore'
import { formatShort } from '../lib/date'
import type { Post, PostType } from '../data/types'
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore'

const REPORT_REASONS = ['Spam', 'Not relevant', 'Harassment', 'Fake information', 'Other']

export function Home({ onDeptChange }: { onDeptChange?: (dept: string | null) => void }) {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [deptTab, setDeptTab] = useState<string | null>(null)
  const [typeFilter, setTypeFilter] = useState<PostType | 'all'>('all')
  const [posts, setPosts] = useState<Post[]>([])
  const [weekPosts, setWeekPosts] = useState<Post[]>([])
  const [cursor, setCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set())
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set())
  const [reportTarget, setReportTarget] = useState<Post | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const showToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 2600)
  }

  const selectTab = (tab: string | null) => {
    setDeptTab(tab)
    onDeptChange?.(tab)
  }

  const load = useCallback(async () => {
    if (!profile) return
    setLoading(true)
    setError(null)
    try {
      const [page, eventsList, week, blocked, saved] = await Promise.all([
        fetchFeedPage(deptTab),
        typeFilter === 'event' ? fetchLiveEvents() : Promise.resolve([]),
        fetchThisWeek(deptTab),
        getBlockedIds(profile.uid),
        getSavedPostIds(profile.uid)
      ])
      const blockedSet = new Set(blocked)
      const source = typeFilter === 'event' && !deptTab ? eventsList : page.posts
      const visible = source.filter((p) => !blockedSet.has(p.authorUid))
      setPosts(visible)
      setWeekPosts(week.filter((p) => !blockedSet.has(p.authorUid)))
      setCursor(page.cursor)
      setHasMore(typeFilter === 'event' && !deptTab ? false : page.hasMore)
      setSavedIds(new Set(saved))

      const likeChecks = await Promise.all(
        visible.map(async (p) => [p.id, await isPostLiked(p.id, profile.uid)] as const)
      )
      setLikedIds(new Set(likeChecks.filter(([, v]) => v).map(([id]) => id)))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load feed.')
    } finally {
      setLoading(false)
    }
  }, [profile, deptTab, typeFilter])

  useEffect(() => {
    void load()
  }, [load])

  const filteredPosts = useMemo(() => {
    if (typeFilter === 'all') return posts
    return posts.filter((p) => p.type === typeFilter)
  }, [posts, typeFilter])

  const loadMore = async () => {
    if (!cursor || !profile) return
    setLoadingMore(true)
    try {
      const page = await fetchFeedPage(deptTab, cursor)
      setPosts((prev) => [...prev, ...page.posts])
      setCursor(page.cursor)
      setHasMore(page.hasMore)
    } finally {
      setLoadingMore(false)
    }
  }

  const handleLike = async (post: Post) => {
    if (!profile) return
    const nowLiked = await togglePostLike(post.id, profile.uid)
    setLikedIds((prev) => {
      const next = new Set(prev)
      if (nowLiked) next.add(post.id)
      else next.delete(post.id)
      return next
    })
    setPosts((prev) =>
      prev.map((p) =>
        p.id === post.id ? { ...p, likeCount: Math.max(0, p.likeCount + (nowLiked ? 1 : -1)) } : p
      )
    )
  }

  const handleSave = async (post: Post) => {
    if (!profile) return
    const nextSaved = !savedIds.has(post.id)
    await toggleSavedPost(profile.uid, post.id, nextSaved)
    setSavedIds((prev) => {
      const next = new Set(prev)
      if (nextSaved) next.add(post.id)
      else next.delete(post.id)
      return next
    })
    showToast(nextSaved ? 'Saved' : 'Removed from saved')
  }

  const handleShare = async (post: Post) => {
    const url = `${window.location.origin}/post/${post.id}`
    if (navigator.share) {
      try {
        await navigator.share({ title: post.title ?? 'Katta post', url })
      } catch {
        // cancelled
      }
    } else {
      await navigator.clipboard.writeText(url)
      showToast('Link copied')
    }
  }

  const handleReport = async (reason: string) => {
    if (!profile || !reportTarget) return
    try {
      await submitReport(
        reportTarget.id,
        `posts/${reportTarget.id}`,
        'post',
        profile.uid,
        reason,
        { title: reportTarget.title, text: reportTarget.text, authorUid: reportTarget.authorUid }
      )
      setReportTarget(null)
      showToast('Reported. A moderator will review it.')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not report post.')
      setReportTarget(null)
    }
  }

  return (
    <div>
      <TopBar
        title="Home"
        actions={
          <button className="btn btn--sm" onClick={() => navigate('/create')}>
            <Plus size={16} strokeWidth={2} aria-hidden="true" />
            <span>Post</span>
          </button>
        }
      />

      <div className="tabs" role="tablist" aria-label="Department filter">
        <button
          role="tab"
          className="tab-btn"
          aria-selected={deptTab === null}
          onClick={() => selectTab(null)}
        >
          All campus
        </button>
        {DEPARTMENTS.map((d) => (
          <button
            key={d.id}
            role="tab"
            className="tab-btn"
            aria-selected={deptTab === d.id}
            onClick={() => selectTab(d.id)}
          >
            <span className="dept-dot" style={{ background: d.cssVar }} aria-hidden="true" />
            <span>{d.short}</span>
          </button>
        ))}
      </div>

      {/* Type filter row (All, Events, Posts, Doubts, Notes, Teams) */}
      <div
        className="row"
        style={{
          padding: '8px 14px 2px',
          overflowX: 'auto',
          scrollbarWidth: 'none'
        }}
      >
        <button
          className={typeFilter === 'all' ? 'btn btn--sm' : 'btn btn--secondary btn--sm'}
          onClick={() => setTypeFilter('all')}
        >
          All
        </button>
        {POST_TYPES.filter((t) => t.id !== 'notice').map((t) => (
          <button
            key={t.id}
            className={typeFilter === t.id ? 'btn btn--sm' : 'btn btn--secondary btn--sm'}
            onClick={() => setTypeFilter(t.id)}
          >
            {t.id === 'event' ? 'Events' : t.id === 'post' ? 'Posts' : t.id === 'doubt' ? 'Doubts' : t.id === 'team' ? 'Teams' : t.label}
          </button>
        ))}
      </div>

      {/* This week block */}
      {weekPosts.length > 0 ? (
        <section className="aui-card" style={{ margin: '10px 14px 0' }} aria-label="This week">
          <div className="row" style={{ gap: 6 }}>
            <Calendar size={16} strokeWidth={2} aria-hidden="true" />
            <h2 className="heading" style={{ fontSize: 15 }}>
              This week
            </h2>
          </div>
          <div className="stack--1">
            {weekPosts.map((w) => (
              <Link
                key={w.id}
                to={`/post/${w.id}`}
                className="row between"
                style={{ padding: '4px 0', borderBottom: '0.5px solid var(--line)' }}
              >
                <span style={{ fontWeight: 500 }}>{w.title || w.text.slice(0, 52)}</span>
                <span className="small">{formatShort(w.lastDate ?? w.eventDate ?? w.createdAt)}</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {loading ? (
        <Spinner label="Loading feed…" />
      ) : error ? (
        <EmptyState title={error} actionLabel="Retry" onAction={() => void load()} />
      ) : filteredPosts.length === 0 ? (
        <EmptyState
          title={
            typeFilter === 'event'
              ? 'No events posted yet.'
              : 'No posts yet in this feed.'
          }
          actionLabel="Write a post"
          onAction={() => navigate(typeFilter === 'event' ? '/create?type=event' : '/create')}
        />
      ) : (
        <>
          {filteredPosts.map((post) => (
            <PostRow
              key={post.id}
              post={post}
              liked={likedIds.has(post.id)}
              saved={savedIds.has(post.id)}
              onLike={() => void handleLike(post)}
              onSave={() => void handleSave(post)}
              onShare={() => void handleShare(post)}
              onReport={() => setReportTarget(post)}
            />
          ))}
          {hasMore ? (
            <div className="pad">
              <button
                className="btn btn--secondary"
                style={{ width: '100%' }}
                onClick={loadMore}
                disabled={loadingMore}
              >
                {loadingMore ? 'Loading…' : 'Load more'}
              </button>
            </div>
          ) : null}
        </>
      )}

      <Sheet open={Boolean(reportTarget)} onClose={() => setReportTarget(null)} title="Report post">
        <div className="stack">
          <p className="small">Why are you reporting this post?</p>
          {REPORT_REASONS.map((r) => (
            <button key={r} className="btn btn--secondary" onClick={() => void handleReport(r)}>
              {r}
            </button>
          ))}
        </div>
      </Sheet>

      {toast ? (
        <div
          role="status"
          style={{
            position: 'fixed',
            bottom: 76,
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'var(--strong)',
            color: 'var(--surface)',
            padding: '8px 14px',
            borderRadius: '10px',
            fontSize: 13,
            fontWeight: 600,
            zIndex: 60
          }}
        >
          {toast}
        </div>
      ) : null}
    </div>
  )
}
