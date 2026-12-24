import { useEffect, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { TopBar } from '../components/TopBar'
import { PostCard } from '../components/PostCard'
import { EmptyState, Spinner } from '../components/EmptyState'
import { fetchGoingPosts, fetchUpcomingEvents } from '../lib/firestore'
import { formatShort, weekBucket } from '../lib/date'
import type { Post } from '../data/types'

type Mode = 'upcoming' | 'going'

const BUCKET_ORDER = ['This week', 'Next week', 'Later', 'Earlier']

export function Events() {
  const { profile } = useAuth()
  const [mode, setMode] = useState<Mode>('upcoming')
  const [everything, setEverything] = useState(false)
  const [search, setSearch] = useState('')
  const [events, setEvents] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)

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
        if (active) setEvents(list)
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
            <EmptyState title={mode === 'going' ? 'You have not marked anything yet.' : 'No events this week.'} />
          ) : (
            grouped.map(([bucket, list]) => (
              <section key={bucket}>
                <p className="week-label">{bucket}</p>
                <div className="stack stack--3">
                  {list.map((post) => (
                    <div key={post.id}>
                      <p className="small" style={{ marginBottom: '0.25rem' }}>
                        {formatShort(post.eventDate ?? post.createdAt)}
                      </p>
                      <PostCard post={post} />
                    </div>
                  ))}
                </div>
              </section>
            ))
          )}
        </div>
      </div>
    </>
  )
}
