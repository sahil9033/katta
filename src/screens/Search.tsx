import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Check, UserPlus, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { DEPARTMENTS, YEARS } from '../data/constants'
import { TopBar } from '../components/TopBar'
import { Avatar } from '../components/Avatar'
import { DepartmentTag } from '../components/DepartmentTag'
import { EmptyState, Spinner } from '../components/EmptyState'
import {
  listUsers,
  respondFriendRequest,
  sendFriendRequest,
  subscribeFriendships
} from '../lib/firestore'
import type { Friendship, UserProfile } from '../data/types'

export function Search() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [queryText, setQueryText] = useState('')
  const [deptFilter, setDeptFilter] = useState('')
  const [yearFilter, setYearFilter] = useState('')
  const [skillFilter, setSkillFilter] = useState('')
  const [users, setUsers] = useState<UserProfile[]>([])
  const [friendships, setFriendships] = useState<Friendship[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    ;(async () => {
      setLoading(true)
      const list = await listUsers()
      if (active) {
        setUsers(list.filter((u) => u.uid !== profile?.uid))
        setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [profile?.uid])

  useEffect(() => {
    if (!profile) return
    return subscribeFriendships(profile.uid, setFriendships)
  }, [profile])

  const incomingRequests = friendships.filter(
    (f) => f.status === 'pending' && f.requestedBy !== profile?.uid
  )

  const reasonFor = (u: UserProfile): string => {
    if (profile) {
      const sharedSkill = u.skills.find((s) => profile.skills.includes(s))
      if (sharedSkill) return `Also knows ${sharedSkill}`
      if (u.dept === profile.dept && u.year === profile.year) return 'Same class'
      if (u.dept === profile.dept) return `Same department (${u.dept})`
    }
    return u.skills[0] ? `Knows ${u.skills[0]}` : 'PVPPCOE student'
  }

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase()
    const sq = skillFilter.trim().toLowerCase()
    return users.filter((u) => {
      if (deptFilter && u.dept !== deptFilter) return false
      if (yearFilter && u.year !== yearFilter) return false
      if (q && !u.name.toLowerCase().includes(q)) return false
      if (sq && !u.skills.some((s) => s.toLowerCase().includes(sq))) return false
      return true
    })
  }, [users, queryText, deptFilter, yearFilter, skillFilter])

  return (
    <div>
      <TopBar
        title="Find people"
        left={
          <button className="iconbtn" onClick={() => navigate(-1)} aria-label="Back">
            <ArrowLeft size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        }
      />

      {incomingRequests.length > 0 ? (
        <div className="feed-row">
          <h2 className="heading" style={{ fontSize: 16 }}>
            Friend requests ({incomingRequests.length})
          </h2>
          {incomingRequests.map((req) => {
            const otherUid = req.uids.find((id) => id !== profile?.uid) ?? ''
            const otherName = req.names?.[otherUid] ?? 'Student'
            const otherDept = req.depts?.[otherUid] ?? ''
            return (
              <div key={req.id} className="row between" style={{ padding: '6px 0' }}>
                <div>
                  <Link to={`/user/${otherUid}`} style={{ fontWeight: 700 }}>
                    {otherName}
                  </Link>
                  {req.note ? <p className="small">{req.note}</p> : null}
                </div>
                <div className="row">
                  <button
                    className="btn btn--sm"
                    onClick={() =>
                      profile &&
                      void respondFriendRequest(req.id, true, profile, otherUid, otherName, otherDept)
                    }
                  >
                    <Check size={15} strokeWidth={2} aria-hidden="true" />
                    <span>Accept</span>
                  </button>
                  <button
                    className="btn btn--secondary btn--sm"
                    onClick={() =>
                      profile &&
                      void respondFriendRequest(req.id, false, profile, otherUid, otherName, otherDept)
                    }
                  >
                    <X size={15} strokeWidth={2} aria-hidden="true" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      ) : null}

      <div className="pad stack--1" style={{ borderBottom: '1px solid var(--line)' }}>
        <input
          className="field"
          placeholder="Search by name…"
          value={queryText}
          onChange={(e) => setQueryText(e.target.value)}
        />
        <div className="row">
          <select
            className="field"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
          >
            <option value="">All depts</option>
            {DEPARTMENTS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.short}
              </option>
            ))}
          </select>
          <select
            className="field"
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
          >
            <option value="">All years</option>
            {YEARS.map((y) => (
              <option key={y.id} value={y.id}>
                {y.id}
              </option>
            ))}
          </select>
          <input
            className="field"
            placeholder="Skill"
            value={skillFilter}
            onChange={(e) => setSkillFilter(e.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <Spinner />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No students match your search."
          actionLabel="Clear filters"
          onAction={() => {
            setQueryText('')
            setDeptFilter('')
            setYearFilter('')
            setSkillFilter('')
          }}
        />
      ) : (
        filtered.map((u) => {
          const existing = friendships.find((f) => f.uids.includes(u.uid))
          return (
            <div key={u.uid} className="feed-row">
              <div className="row between">
                <Link to={`/user/${u.uid}`} className="row grow">
                  <Avatar name={u.name} src={u.photoUrl} dept={u.dept} />
                  <div>
                    <p style={{ fontWeight: 700 }}>{u.name}</p>
                    <div className="row">
                      <DepartmentTag id={u.dept} />
                      <span className="small">{u.year} · {reasonFor(u)}</span>
                    </div>
                  </div>
                </Link>
                {!existing && profile && u.requestPolicy !== 'nobody' ? (
                  <button
                    className="btn btn--secondary btn--sm"
                    onClick={() => void sendFriendRequest(profile, u)}
                  >
                    <UserPlus size={15} strokeWidth={2} aria-hidden="true" />
                    <span>Add</span>
                  </button>
                ) : existing?.status === 'accepted' ? (
                  <Link to={`/chats/dm_${existing.id}`} className="btn btn--secondary btn--sm">
                    Chat
                  </Link>
                ) : existing?.status === 'pending' ? (
                  <span className="small">Pending</span>
                ) : null}
              </div>
            </div>
          )
        })
      )}
    </div>
  )
}
