import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchOpenTeams, fetchThisWeek, listOpenToTeamUsers } from '../lib/firestore'
import { formatShort } from '../lib/date'
import { DepartmentTag } from './DepartmentTag'
import { Avatar } from './Avatar'
import type { Post, Team, UserProfile } from '../data/types'

export function RightPanel({ deptTab }: { deptTab: string | null }) {
  const [weekPosts, setWeekPosts] = useState<Post[]>([])
  const [openTeams, setOpenTeams] = useState<Team[]>([])
  const [openPeople, setOpenPeople] = useState<UserProfile[]>([])

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const [week, teams, people] = await Promise.all([
          fetchThisWeek(deptTab),
          fetchOpenTeams(),
          listOpenToTeamUsers()
        ])
        if (!active) return
        setWeekPosts(week)
        setOpenTeams(teams.slice(0, 3))
        setOpenPeople(people.slice(0, 4))
      } catch {
        // Keep panel silent on transient errors
      }
    })()
    return () => {
      active = false
    }
  }, [deptTab])

  return (
    <aside className="right-panel" aria-label="Campus highlights">
      <section className="stack--1">
        <h2 className="heading" style={{ fontSize: 16 }}>
          This week
        </h2>
        {weekPosts.length === 0 ? (
          <p className="small">No upcoming deadlines this week.</p>
        ) : (
          weekPosts.map((p) => (
            <Link
              key={p.id}
              to={`/post/${p.id}`}
              style={{
                padding: '8px 0',
                borderBottom: '1px solid var(--line)',
                display: 'block'
              }}
            >
              <p style={{ fontWeight: 600 }}>{p.title || p.text.slice(0, 48)}</p>
              <p className="small">{formatShort(p.lastDate ?? p.eventDate ?? p.createdAt)}</p>
            </Link>
          ))
        )}
      </section>

      <section className="stack--1">
        <div className="row between">
          <h2 className="heading" style={{ fontSize: 16 }}>
            Open seats
          </h2>
          <Link to="/teams" className="small" style={{ fontWeight: 600 }}>
            See all
          </Link>
        </div>
        {openTeams.length === 0 ? (
          <p className="small">No open teams yet.</p>
        ) : (
          openTeams.map((t) => (
            <Link
              key={t.id}
              to={`/teams/${t.id}`}
              style={{
                padding: '8px 0',
                borderBottom: '1px solid var(--line)',
                display: 'block'
              }}
            >
              <p style={{ fontWeight: 600 }}>{t.title}</p>
              <p className="small">
                {t.openCount} open {t.openCount === 1 ? 'seat' : 'seats'}
              </p>
            </Link>
          ))
        )}
      </section>

      <section className="stack--1">
        <div className="row between">
          <h2 className="heading" style={{ fontSize: 16 }}>
            People looking for a team
          </h2>
          <Link to="/search" className="small" style={{ fontWeight: 600 }}>
            Find
          </Link>
        </div>
        {openPeople.length === 0 ? (
          <p className="small">No one listed yet.</p>
        ) : (
          openPeople.map((u) => (
            <Link
              key={u.uid}
              to={`/user/${u.uid}`}
              className="row"
              style={{ padding: '6px 0', borderBottom: '1px solid var(--line)' }}
            >
              <Avatar name={u.name} src={u.photoUrl} dept={u.dept} />
              <div className="grow" style={{ minWidth: 0 }}>
                <p style={{ fontWeight: 600, fontSize: 14 }}>{u.name}</p>
                <DepartmentTag id={u.dept} />
              </div>
            </Link>
          ))
        )}
      </section>
    </aside>
  )
}
