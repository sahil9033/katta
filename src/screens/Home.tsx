import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Bookmark,
  CalendarDays,
  Download,
  ExternalLink,
  Flag,
  Heart,
  MessageCircle,
  Search,
  Share2
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { DEPARTMENTS, POST_TYPES } from '../data/constants'
import { TopBar } from '../components/TopBar'
import { NotificationsStrip } from '../components/Notifications'
import { ReleaseUpdateBanner } from '../components/ReleaseUpdateBanner'
import { FirstVisitTip } from '../components/FirstVisitTip'
import { PostRow } from '../components/PostRow'
import { EmptyState, FeedSkeleton, Spinner } from '../components/EmptyState'
import { Sheet } from '../components/Sheet'
import { Button } from '../components/ui/button-clean'
import { Card, CardContent, CardHeader } from '../components/ui/card-clean'
import { Select } from '../components/ui/select-clean'
import { Badge } from '../components/ui/badge-clean'
import { IconButton } from '../components/ui/icon-button-clean'
import { FilterMenu, type FilterValue } from '../components/ui/filter-menu-clean'
import {
  deletePost,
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
import { formatShort, weekBucket } from '../lib/date'
import { notesDownloadUrl } from '../lib/notesDownload'
import type { Post, PostType } from '../data/types'
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore'

const REPORT_REASONS = ['Spam', 'Not relevant', 'Harassment', 'Fake information', 'Other']

type FeedFilter = PostType | 'all'

export function Home({
  feedFilter,
  onFeedFilterChange,
  onDeptChange
}: {
  feedFilter: FeedFilter
  onFeedFilterChange: (filter: FeedFilter) => void
  onDeptChange?: (dept: string | null) => void
}) {
  const { profile, isModerator } = useAuth()
  const navigate = useNavigate()
  const [deptTab, setDeptTab] = useState<string | null>(null)
  const [noteDepartments, setNoteDepartments] = useState<string[]>([])
  const [posts, setPosts] = useState<Post[]>([])
  const [weekPosts, setWeekPosts] = useState<Post[]>([])
  const [cursor, setCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null)
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set())
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set())
  const [reportTarget, setReportTarget] = useState<Post | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Post | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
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
        fetchFeedPage(feedFilter === 'notes' ? null : deptTab),
        feedFilter === 'event' ? fetchLiveEvents() : Promise.resolve([]),
        fetchThisWeek(deptTab),
        getBlockedIds(profile.uid),
        getSavedPostIds(profile.uid)
      ])
      const blockedSet = new Set(blocked)
      const source = feedFilter === 'event' && !deptTab ? eventsList : page.posts
      const visible = source.filter((p) => !blockedSet.has(p.authorUid))
      setPosts(visible)
      setWeekPosts(week.filter((p) => !blockedSet.has(p.authorUid)))
      setCursor(page.cursor)
      setHasMore(feedFilter === 'event' && !deptTab ? false : page.hasMore)
      setSavedIds(new Set(saved))

      const likeChecks = await Promise.all(
        visible.map(async (p) => [p.id, await isPostLiked(p.id, profile.uid)] as const)
      )
      setLikedIds(new Set(likeChecks.filter(([, v]) => v).map(([id]) => id)))
    } catch (err) {
      console.error('[Katta] Feed load failed:', err)
      setError(err instanceof Error ? err.message : 'Could not load feed.')
    } finally {
      setLoading(false)
    }
  }, [profile, deptTab, feedFilter])

  useEffect(() => {
    void load()
  }, [load])

  const filteredPosts = useMemo(
    () => {
      const typeFiltered =
        feedFilter === 'all' ? posts : posts.filter((post) => post.type === feedFilter)
      if (feedFilter !== 'notes' || noteDepartments.length === 0) return typeFiltered
      const selectedDepartments = new Set(noteDepartments)
      return typeFiltered.filter((post) => selectedDepartments.has(post.authorDept))
    },
    [posts, feedFilter, noteDepartments]
  )

  const loadMore = async () => {
    if (!cursor || !profile || loadingMore) return
    setLoadingMore(true)
    setLoadMoreError(null)
    try {
      const page = await fetchFeedPage(feedFilter === 'notes' ? null : deptTab, cursor)
      setPosts((prev) => [...prev, ...page.posts])
      setCursor(page.cursor)
      setHasMore(page.hasMore)
    } catch (err) {
      console.error('[Katta] Loading more feed posts failed:', err)
      setLoadMoreError(err instanceof Error ? err.message : 'Could not load more posts.')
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

  const handleDeletePost = async () => {
    if (!deleteTarget || deleteBusy) return
    setDeleteBusy(true)
    try {
      await deletePost(deleteTarget.id)
      const deletedId = deleteTarget.id
      setPosts((prev) => prev.filter((item) => item.id !== deletedId))
      setWeekPosts((prev) => prev.filter((item) => item.id !== deletedId))
      setDeleteTarget(null)
      showToast('Post deleted.')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete post.')
    } finally {
      setDeleteBusy(false)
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

  const deptOptions = useMemo(
    () => [
      { value: 'all', label: 'All departments' },
      ...DEPARTMENTS.map((department) => ({
        value: department.id,
        label: department.short
      }))
    ],
    []
  )
  const typeOptions = useMemo(
    () => [
      { value: 'all', label: 'All types' },
      ...POST_TYPES.filter((type) => type.id !== 'notice').map((type) => ({
        value: type.id,
        label: type.label
      }))
    ],
    []
  )
  const eventGroups = useMemo(() => {
    const groups = new Map<string, Post[]>()
    for (const post of filteredPosts) {
      if (post.type !== 'event') continue
      const date = post.eventDate ?? post.lastDate ?? post.createdAt
      const bucket = weekBucket(date)
      groups.set(bucket, [...(groups.get(bucket) ?? []), post])
    }
    return ['This week', 'Next week', 'Later', 'Earlier'].flatMap((title) => {
      const items = groups.get(title)
      if (!items) return []
      return [{
        title,
        items: items.sort(
          (a, b) =>
            (a.eventDate ?? a.lastDate ?? a.createdAt) -
            (b.eventDate ?? b.lastDate ?? b.createdAt)
        )
      }]
    })
  }, [filteredPosts])

  const pageTitle =
    feedFilter === 'event' ? 'Events' : feedFilter === 'notes' ? 'Notes' : 'Today'

  return (
    <div className="home-view">
      <TopBar
        title={pageTitle}
        actions={
          <IconButton
            icon={<Search size={19} aria-hidden="true" />}
            label="Find friends"
            onClick={() => navigate('/chats?tab=friends&find=1')}
          />
        }
      />

      <NotificationsStrip />
      <ReleaseUpdateBanner />

      <FirstVisitTip />

      <div className="pad" style={{ paddingBottom: 0 }}>
        <Button
          variant="secondary"
          icon={<Search size={16} aria-hidden="true" />}
          onClick={() => navigate('/chats?tab=friends&find=1')}
          style={{ width: '100%', justifyContent: 'flex-start' }}
        >
          Find friends on campus…
        </Button>
      </div>

      <div className="feed-filters">
        {feedFilter === 'notes' ? (
          <FilterMenu
            title="Filter notes"
            groups={[
              {
                id: 'department',
                label: 'Department',
                options: DEPARTMENTS.map((department) => ({
                  id: department.id,
                  label: department.short
                }))
              }
            ]}
            value={{ department: noteDepartments }}
            onChange={(value: FilterValue) => setNoteDepartments(value.department ?? [])}
            defaultOpen={['department']}
            hints={false}
          />
        ) : (
          <div className="feed-filter-fields">
            <Select
              aria-label="Filter by department"
              className="feed-filter-select"
              options={deptOptions}
              value={deptTab ?? 'all'}
              onChange={(value) => selectTab(value === 'all' ? null : value)}
              size="sm"
            />
            <Select
              aria-label="Filter by post type"
              className="feed-filter-select"
              options={typeOptions}
              value={feedFilter}
              onChange={(value) => onFeedFilterChange(value as PostType | 'all')}
              size="sm"
            />
          </div>
        )}
      </div>

      {/* This week block */}
      {weekPosts.length > 0 ? (
        <section className="home-week" aria-label="This week">
          <Card>
            <CardHeader
              icon={<CalendarDays size={16} strokeWidth={1.8} />}
              title="This week"
              titleAs="h2"
            />
            <CardContent>
              <div className="stack--1">
                {weekPosts.map((w) => (
                  <Link
                    key={w.id}
                    to={`/post/${w.id}`}
                    className="row between week-row"
                  >
                    <span style={{ fontWeight: 500 }}>{w.title || w.text.slice(0, 52)}</span>
                    <span className="small">{formatShort(w.lastDate ?? w.eventDate ?? w.createdAt)}</span>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
        </section>
      ) : null}

      {loading ? (
        <FeedSkeleton />
      ) : error ? (
        <EmptyState title={error} actionLabel="Retry" onAction={() => void load()} />
      ) : filteredPosts.length === 0 ? (
        <>
          <EmptyState
            title={
              feedFilter === 'event'
                ? 'No events posted yet.'
                : feedFilter === 'notes'
                  ? noteDepartments.length > 0
                    ? hasMore
                      ? 'No notes on this page match these departments.'
                      : 'No notes match these departments.'
                    : hasMore
                      ? 'No notes on this page yet.'
                      : 'No notes posted yet.'
                  : 'No posts yet in this feed.'
            }
            actionLabel={
              feedFilter === 'notes' && noteDepartments.length > 0
                ? 'Clear filters'
                : feedFilter !== 'notes' || !hasMore
                  ? 'Write a post'
                  : undefined
            }
            onAction={() => {
              if (feedFilter === 'notes' && noteDepartments.length > 0) {
                setNoteDepartments([])
              } else {
                navigate(feedFilter === 'event' ? '/create?type=event' : '/create')
              }
            }}
          />
          {feedFilter === 'notes' && hasMore ? (
            <div className="load-more">
              <Button variant="secondary" loading={loadingMore} onClick={loadMore}>
                Load more notes
              </Button>
            </div>
          ) : null}
          {loadMoreError ? (
            <EmptyState
              title={loadMoreError}
              actionLabel="Retry"
              onAction={() => void loadMore()}
            />
          ) : null}
        </>
      ) : (
        <>
          {feedFilter === 'event' ? (
            eventGroups.map((group) => (
              <section key={group.title} className="event-week" aria-label={group.title}>
                <h2 className="event-week__heading">
                  <span>{group.title}</span>
                  <span>{group.items.length}</span>
                </h2>
                <div className="feed-list">
                  {group.items.map((post) => (
                    <PostRow
                      key={post.id}
                      post={post}
                      liked={likedIds.has(post.id)}
                      saved={savedIds.has(post.id)}
                      onLike={() => void handleLike(post)}
                      onSave={() => void handleSave(post)}
                      onShare={() => void handleShare(post)}
                      onReport={() => setReportTarget(post)}
                      onDelete={
                        profile && (post.authorUid === profile.uid || isModerator)
                          ? () => setDeleteTarget(post)
                          : undefined
                      }
                    />
                  ))}
                </div>
              </section>
            ))
          ) : feedFilter === 'notes' ? (
            <div className="notes-list">
              {filteredPosts.map((post) => {
                const downloadUrl = notesDownloadUrl(post.link)
                const liked = likedIds.has(post.id)
                const saved = savedIds.has(post.id)
                return (
                  <article className="note-row" key={post.id}>
                    <div className="note-row__copy">
                      <Badge tone="neutral">{post.subject || 'Notes'}</Badge>
                      <Link to={`/post/${post.id}`} className="note-row__title">
                        {post.title || post.text.slice(0, 80)}
                      </Link>
                      <p className="note-row__text">{post.text}</p>
                      <p className="note-row__meta">
                        {post.authorName} · {formatShort(post.createdAt)}
                      </p>
                    </div>
                    <div className="note-row__actions">
                      {post.link ? (
                        <a href={post.link} target="_blank" rel="noopener noreferrer" className="note-row__link">
                          <ExternalLink size={14} aria-hidden="true" />
                          View
                        </a>
                      ) : (
                        <Link to={`/post/${post.id}`} className="note-row__link">
                          <ExternalLink size={14} aria-hidden="true" />
                          View
                        </Link>
                      )}
                      {downloadUrl ? (
                        <a
                          href={downloadUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="note-row__link"
                        >
                          <Download size={14} aria-hidden="true" />
                          Download
                        </a>
                      ) : null}
                      <div className="note-row__post-actions">
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={<Heart size={15} aria-hidden="true" />}
                          aria-pressed={liked}
                          onClick={() => void handleLike(post)}
                        >
                          {post.likeCount || 'Like'}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={<MessageCircle size={15} aria-hidden="true" />}
                          onClick={() => navigate(`/post/${post.id}`)}
                        >
                          {post.replyCount || 'Comment'}
                        </Button>
                        <IconButton
                          icon={<Share2 size={15} aria-hidden="true" />}
                          label="Share note"
                          size="sm"
                          onClick={() => void handleShare(post)}
                        />
                        <IconButton
                          icon={<Bookmark size={15} aria-hidden="true" />}
                          label={saved ? 'Saved' : 'Save note'}
                          size="sm"
                          pressed={saved}
                          onClick={() => void handleSave(post)}
                        />
                        <IconButton
                          icon={<Flag size={15} aria-hidden="true" />}
                          label="Report note"
                          size="sm"
                          onClick={() => setReportTarget(post)}
                        />
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          ) : (
            <div className="feed-list">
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
                  onDelete={
                    profile && (post.authorUid === profile.uid || isModerator)
                      ? () => setDeleteTarget(post)
                      : undefined
                  }
                />
              ))}
            </div>
          )}
          {hasMore ? (
            <div className="load-more">
              <Button variant="secondary" loading={loadingMore} onClick={loadMore}>
                Load more
              </Button>
            </div>
          ) : null}
          {loadMoreError ? (
            <EmptyState
              title={loadMoreError}
              actionLabel="Retry"
              onAction={() => void loadMore()}
            />
          ) : null}
        </>
      )}

      <Sheet open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} title="Delete post">
        <div className="stack">
          <p className="small">Delete this post permanently? This cannot be undone.</p>
          <div className="row">
            <Button variant="secondary" onClick={() => setDeleteTarget(null)} disabled={deleteBusy}>
              Cancel
            </Button>
            <Button variant="destructive" loading={deleteBusy} onClick={() => void handleDeletePost()}>
              Delete post
            </Button>
          </div>
        </div>
      </Sheet>

      <Sheet open={Boolean(reportTarget)} onClose={() => setReportTarget(null)} title="Report post">
        <div className="stack">
          <p className="small">Why are you reporting this post?</p>
          {REPORT_REASONS.map((r) => (
            <Button key={r} variant="secondary" onClick={() => void handleReport(r)}>
              {r}
            </Button>
          ))}
        </div>
      </Sheet>

      {toast ? <div className="toast" role="status" aria-live="polite">{toast}</div> : null}
    </div>
  )
}
