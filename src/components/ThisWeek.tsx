import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { fetchUpcomingEvents } from '../lib/db'
import { departmentLabel } from '../data/constants'
import { formatShort } from '../lib/date'
import type { Post } from '../data/types'

/** Desktop right column: what is happening this week, plus quick links. */
export function ThisWeek() {
  const { profile } = useAuth()
  const [events, setEvents] = useState<Post[] | null>(null)

  useEffect(() => {
    let active = true
    const viewer = { department: profile?.department ?? '', year: profile?.year ?? '' }
    fetchUpcomingEvents(viewer, true)
      .then((page) => {
        if (active) setEvents(page.posts.slice(0, 5))
      })
      .catch(() => {
        if (active) setEvents([])
      })
    return () => {
      active = false
    }
  }, [profile?.department, profile?.year])

  return (
    <aside className="aside" aria-label="This week on campus">
      <section className="aside__card">
        <h2 className="aside__title">This week</h2>
        {events === null ? (
          <div className="spinner" />
        ) : events.length === 0 ? (
          <p className="small" style={{ margin: 0 }}>
            Nothing on the calendar yet. Check the Events tab for the full list.
          </p>
        ) : (
          <div className="stack stack--1">
            {events.map((event) => (
              <Link key={event.id} to={`/post/${event.id}`} className="stack stack--1">
                <span className="body" style={{ fontWeight: 600 }}>
                  {event.title}
                </span>
                <span className="caption">
                  {event.eventDate ? formatShort(event.eventDate) : ''}
                  {event.audience.all ? '' : ' · campus'}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="aside__card">
        <h2 className="aside__title">Your kattas</h2>
        <div className="stack stack--1">
          <Link to="/today" className="body">
            Campus
          </Link>
          {profile?.department ? (
            <Link to="/kattas" className="body">
              {departmentLabel(profile.department)} katta
            </Link>
          ) : null}
        </div>
      </section>

      <p className="caption" style={{ padding: '0 var(--sp-1)' }}>
        Made by students. Not an official college app.
      </p>
    </aside>
  )
}
