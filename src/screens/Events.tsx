import { useEffect, useMemo, useState } from 'react'
import { BellRing, Search } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { TopBar } from '../components/TopBar'
import { PostCard } from '../components/PostCard'
import { EmptyState, Spinner } from '../components/EmptyState'
import { Sheet } from '../components/Sheet'
import {
  fetchGoingPosts,
  fetchUpcomingEvents,
  getSavedIds,
  reportContent,
  setGoing,
  toggleSaved
} from '../lib/firestore'
import { formatShort, weekBucket } from '../lib/date'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import type { Post } from '../data/types'

type Mode = 'upcoming' | 'going'

const BUCKET_ORDER = ['This week', 'Next week', 'Later', 'Earlier']
const REPORT_REASONS = ['Spam', 'Not relevant', 'Offensive', 'Fake information', 'Other']

export function Events() {
  const { profile } = useAuth()
  const { isIOS, installed } = useInstallPrompt()
  const [mode, setMode] = useState<Mode>('upcoming')
  const [everything, setEverything] = useState(false)
  const [search, setSearch] = useState('')
  const [events, setEvents] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const [goingIds, setGoingIds] = useState<Set<string>>(new Set())
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set())
  const [remindedIds, setRemindedIds] = useState<Set<string>>(new Set())
  const [iosNotifySheet, setIosNotifySheet] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [reportTarget, setReportTarget] = useState<string | null>(null)

  const showToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 2500)
  }

  useEffect(() => {
    let active = true
    ;(async () => {
      if (!profile) return
      setLoading(true)
      try {
        const list =
          mode === 'going'
            ? (await fetchGoingPosts(profile.uid)).filter((p) => p.type === 'event')
            : (await fetchUpcomingEvents(
                { department: profile.department, year: profile.year },
                everything
              )).posts
        if (active) {
          setEvents(list)
          const savedList = await getSavedIds(profile.uid)
          if (active) setSavedIds(new Set(savedList))
        }
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [mode, everything, profile])

  const grouped = useMemo(() => {
    const filtered = events.filter((e) =>
      e.title.toLowerCase().includes(search.trim().toLowerCase())
    )
    const map = new Map<string, Post[]>()
    filtered.forEach((e) => {
      const bucket = weekBucket(e.eventDate ?? e.createdAt)
      if (!map.has(bucket)) map.set(bucket, [])
      map.get(bucket)!.push(e)
    })
    return [...map.entries()].sort(
      (a, b) => BUCKET_ORDER.indexOf(a[0]) - BUCKET_ORDER.indexOf(b[0])
    )
  }, [events, search])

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
      try { await navigator.share({ title: post.title, url }) } catch { /* cancelled */ }
    } else {
      await navigator.clipboard.writeText(url)
      showToast('Link copied')
    }
  }

  const remind = async (postId: string) => {
    if (isIOS && !installed) { setIosNotifySheet(true); return }
    if ('Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission()
    }
    setRemindedIds((prev) => new Set([...prev, postId]))
  }

  const handleReport = async (reason: string) => {
    if (!profile || !reportTarget) return
    await reportContent('post', reportTarget, reason, profile.uid)
    setReportTarget(null)
    showToast('Reported. A moderator will review it.')
  }

  return (
    <>
      <TopBar
        eyebrow="What's coming up"
        title="Events"
        actions={
          <button
            className="chip"
            aria-pressed={everything}
            onClick={() => setEverything((v) => !v)}
          >
            {everything ? 'All college' : `${profile?.department ?? ''}`}
          </button>
        }
      />

      <div className="screen" style={{ paddingTop: 0 }}>
        <div className="stack stack--3">
          <div className="row" style={{ position: 'relative' }}>
            <Search
              size={18}
              aria-hidden="true"
              style={{ position: 'absolute', left: '0.75rem', color: 'var(--muted)' }}
            />
            <input
              className="field"
              style={{ paddingLeft: '2.25rem' }}
              type="search"
              placeholder="Search events"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search events"
            />
          </div>

          <div className="row" role="tablist" aria-label="Event filter">
            <button
              className="chip"
              role="tab"
              aria-selected={mode === 'upcoming'}
              aria-pressed={mode === 'upcoming'}
              onClick={() => setMode('upcoming')}
            >
              Upcoming
            </button>
            <button
              className="chip"
              role="tab"
              aria-selected={mode === 'going'}
              aria-pressed={mode === 'going'}
              onClick={() => setMode('going')}
            >
              Going
            </button>
          </div>

          {loading ? (
            <Spinner label="Loading events…" />
          ) : grouped.length === 0 ? (
            <EmptyState
              title={mode === 'going' ? 'You have not marked anything yet.' : 'No events this week.'}
            />
          ) : (
            grouped.map(([bucket, list]) => (
              <section key={bucket}>
                <p className="week-label">{bucket}</p>
                <div className="stack stack--3">
                  {list.map((post) => (
                    <div key={post.id} className="stack" style={{ gap: 0 }}>
                      <p className="small" style={{ marginBottom: '0.25rem' }}>
                        {formatShort(post.eventDate ?? post.createdAt)}
                      </p>
                      <PostCard
                        post={post}
                        saved={savedIds.has(post.id)}
                        onSave={() => handleSave(post)}
                        onShare={() => handleShare(post)}
                        onReport={() => setReportTarget(post.id)}
                      />
                      {/* Inline action row: I'm going + Remind me */}
                      <div className="event-actions">
                        <button
                          className={goingIds.has(post.id) ? 'btn' : 'btn btn--outline'}
                          style={{ flex: 1 }}
                          onClick={() => toggleGoing(post)}
                        >
                          {goingIds.has(post.id) ? 'Going ✓' : "I'm going"}
                        </button>
                        <button
                          className="btn btn--outline"
                          style={{
                            flex: 1,
                            color: remindedIds.has(post.id) ? 'var(--accent)' : undefined
                          }}
                          onClick={() => remind(post.id)}
                        >
                          {remindedIds.has(post.id) ? (
                            <><BellRing size={16} aria-hidden="true" /> Reminder set ✓</>
                          ) : (
                            'Remind me'
                          )}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))
          )}
        </div>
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

      {/* iOS notification instructions */}
      <Sheet open={iosNotifySheet} onClose={() => setIosNotifySheet(false)} title="Reminders on iPhone">
        <p className="body">
          iPhone sends web notifications only after you add Katta to the Home Screen (iOS 16.4 or
          later). Tap Share, then "Add to Home Screen", then turn on reminders.
        </p>
        <button className="btn" style={{ marginTop: 'var(--sp-2)' }} onClick={() => setIosNotifySheet(false)}>
          Got it
        </button>
      </Sheet>
    </>
  )
}
