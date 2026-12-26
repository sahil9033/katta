import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchThisWeek } from '../lib/firestore'
import { formatShort } from '../lib/date'
import { Card, CardContent, CardHeader } from './ui/card-clean'
import { EmptyState, Spinner } from './EmptyState'
import type { Post } from '../data/types'

export function RightPanel({ deptTab }: { deptTab: string | null }) {
  const [weekPosts, setWeekPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)
    void (async () => {
      try {
        const week = await fetchThisWeek(deptTab)
        if (!active) return
        setWeekPosts(week)
      } catch (err) {
        if (!active) return
        console.error('[Katta] Campus highlights load failed:', err)
        setError(err instanceof Error ? err.message : 'Could not load campus highlights.')
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [deptTab, retry])

  if (loading) {
    return (
      <aside className="right-panel" aria-label="Campus highlights">
        <Spinner label="Loading campus highlights…" />
      </aside>
    )
  }

  if (error) {
    return (
      <aside className="right-panel" aria-label="Campus highlights">
        <EmptyState title={error} actionLabel="Retry" onAction={() => setRetry((n) => n + 1)} />
      </aside>
    )
  }

  const orderedWeekPosts = [...weekPosts].sort(
    (a, b) =>
      (a.lastDate ?? a.eventDate ?? a.createdAt) -
      (b.lastDate ?? b.eventDate ?? b.createdAt)
  )
  const nextUp = orderedWeekPosts.slice(0, 1)
  const remainingThisWeek = orderedWeekPosts.slice(1)

  return (
    <aside className="right-panel" aria-label="Campus highlights">
      <Card as="section" className="next-up-card">
        <CardHeader title="Next up" titleAs="h2" />
        <CardContent>
          {nextUp.length ? (
            nextUp.map((post) => (
              <Link key={post.id} to={`/post/${post.id}`} className="right-panel__row">
                <strong>{post.title || post.text.slice(0, 48)}</strong>
                <span>{formatShort(post.lastDate ?? post.eventDate ?? post.createdAt)}</span>
              </Link>
            ))
          ) : (
            <p className="small">No upcoming deadlines this week.</p>
          )}
        </CardContent>
      </Card>

      <Card as="section">
        <CardHeader title="This week" titleAs="h2" />
        <CardContent>
          {remainingThisWeek.length ? (
            remainingThisWeek.map((post) => (
              <Link key={post.id} to={`/post/${post.id}`} className="right-panel__row">
                <strong>{post.title || post.text.slice(0, 48)}</strong>
                <span>{formatShort(post.lastDate ?? post.eventDate ?? post.createdAt)}</span>
              </Link>
            ))
          ) : (
            <p className="small">{weekPosts.length ? 'Nothing else scheduled.' : 'No items scheduled.'}</p>
          )}
        </CardContent>
      </Card>

    </aside>
  )
}
