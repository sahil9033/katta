import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Check, Search, UserPlus, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { DEPARTMENTS, YEARS } from '../data/constants'
import { Avatar } from './Avatar'
import { DepartmentTag } from './DepartmentTag'
import { EmptyState, Spinner } from './EmptyState'
import { Button } from './ui/button-clean'
import { IconButton } from './ui/icon-button-clean'
import { Card, CardContent, CardHeader } from './ui/card-clean'
import { Select } from './ui/select-clean'
import { TextField } from './ui/text-field-clean'
import { TopBar } from './TopBar'
import {
  listUsers,
  respondFriendRequest,
  sendFriendRequest,
  subscribeFriendships
} from '../lib/firestore'
import type { Friendship, UserProfile } from '../data/types'

export function FindFriends({ onBack }: { onBack: () => void }) {
  const { profile } = useAuth()
  const [users, setUsers] = useState<UserProfile[]>([])
  const [friendships, setFriendships] = useState<Friendship[]>([])
  const [loading, setLoading] = useState(true)
  const [queryText, setQueryText] = useState('')
  const [deptFilter, setDeptFilter] = useState('')
  const [yearFilter, setYearFilter] = useState('')
  const [skillFilter, setSkillFilter] = useState('')
  const [busyUid, setBusyUid] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!profile) return
    let active = true
    setLoading(true)
    void listUsers()
      .then((list) => {
        if (active) setUsers(list.filter((u) => u.uid !== profile.uid))
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Could not load classmates.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    const unsub = subscribeFriendships(profile.uid, setFriendships)
    return () => {
      active = false
      unsub()
    }
  }, [profile])

  const incomingRequests = useMemo(
    () => friendships.filter((f) => f.status === 'pending' && f.requestedBy !== profile?.uid),
    [friendships, profile?.uid]
  )

  const reasonFor = (u: UserProfile): string => {
    if (profile) {
      const sharedSkill = u.skills.find((s) => profile.skills.includes(s))
      if (sharedSkill) return `Also knows ${sharedSkill}`
      if (u.dept === profile.dept && u.year === profile.year) return 'Same class'
      if (u.dept === profile.dept) return `Same department (${u.dept})`
      if (u.year === profile.year) return `Same year (${u.year})`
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

  const handleAdd = async (other: UserProfile) => {
    if (!profile) return
    setBusyUid(other.uid)
    setError(null)
    try {
      await sendFriendRequest(profile, other)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send friend request.')
    } finally {
      setBusyUid(null)
    }
  }

  const handleRespond = async (
    id: string,
    accept: boolean,
    otherUid: string,
    otherName: string,
    otherDept: string
  ) => {
    if (!profile) return
    setError(null)
    try {
      await respondFriendRequest(id, accept, profile, otherUid, otherName, otherDept)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update friend request.')
    }
  }

  return (
    <div className="find-friends-screen">
      <TopBar
        title="Find friends"
        left={
          <IconButton
            icon={<ArrowLeft size={19} aria-hidden="true" />}
            label="Back to Friends"
            onClick={onBack}
          />
        }
      />

      <div className="pad stack find-friends-content">
        <Card>
          <CardContent>
            <div className="stack">
              <TextField
                id="ff-search"
                label="Search by name"
                placeholder="Type a classmate's name…"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                prefix={<Search size={16} aria-hidden="true" />}
              />
              <div className="row wrap" style={{ gap: 8 }}>
                <div className="grow" style={{ minWidth: 130 }}>
                  <Select
                    label="Department"
                    value={deptFilter || 'all'}
                    onChange={(v) => setDeptFilter(v === 'all' ? '' : v)}
                    options={[
                      { value: 'all', label: 'All departments' },
                      ...DEPARTMENTS.map((d) => ({ value: d.id, label: d.short }))
                    ]}
                  />
                </div>
                <div className="grow" style={{ minWidth: 110 }}>
                  <Select
                    label="Year"
                    value={yearFilter || 'all'}
                    onChange={(v) => setYearFilter(v === 'all' ? '' : v)}
                    options={[
                      { value: 'all', label: 'All years' },
                      ...YEARS.map((y) => ({ value: y.id, label: y.id }))
                    ]}
                  />
                </div>
              </div>
              <TextField
                id="ff-skill"
                label="Skill"
                placeholder="Filter by skill (e.g. React, Python)"
                value={skillFilter}
                onChange={(e) => setSkillFilter(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        {error ? (
          <p className="error-text" role="alert">
            {error}
          </p>
        ) : null}

        {incomingRequests.length > 0 ? (
          <Card>
            <CardHeader title={`Incoming requests (${incomingRequests.length})`} titleAs="h2" />
            <CardContent>
              <div className="stack--1">
                {incomingRequests.map((req) => {
                  const otherUid = req.uids.find((id) => id !== profile?.uid) ?? ''
                  const otherName = req.names?.[otherUid] ?? 'Student'
                  const otherDept = req.depts?.[otherUid] ?? ''
                  return (
                    <div key={req.id} className="row between friend-request-row" style={{ padding: '6px 0' }}>
                      <div className="row friend-request-identity" style={{ gap: 10 }}>
                        <Avatar name={otherName} dept={otherDept} />
                        <div>
                          <Link to={`/user/${otherUid}`} style={{ fontWeight: 600 }}>
                            {otherName}
                          </Link>
                          <p className="small">{otherDept || 'PVPPCOE'}</p>
                        </div>
                      </div>
                      <div className="row friend-request-actions" style={{ gap: 6 }}>
                        <Button
                          size="sm"
                          icon={<Check size={15} aria-hidden="true" />}
                          onClick={() => void handleRespond(req.id, true, otherUid, otherName, otherDept)}
                        >
                          Accept
                        </Button>
                        <IconButton
                          icon={<X size={15} aria-hidden="true" />}
                          label="Decline request"
                          size="sm"
                          variant="secondary"
                          onClick={() => void handleRespond(req.id, false, otherUid, otherName, otherDept)}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        ) : null}

        {loading ? (
          <Spinner label="Finding classmates…" />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No classmates match these filters."
            actionLabel="Clear filters"
            onAction={() => {
              setQueryText('')
              setDeptFilter('')
              setYearFilter('')
              setSkillFilter('')
            }}
          />
        ) : (
          <div className="stack">
            {filtered.map((u) => {
              const rel = friendships.find((f) => f.uids.includes(u.uid))
              const canRequest =
                !rel &&
                u.requestPolicy !== 'nobody' &&
                (u.requestPolicy !== 'dept' || u.dept === profile?.dept)

              return (
                <Card key={u.uid}>
                  <CardHeader
                    icon={
                      <Link to={`/user/${u.uid}`} aria-label={`View ${u.name}`}>
                        <Avatar name={u.name} src={u.photoUrl} dept={u.dept} />
                      </Link>
                    }
                    title={<Link to={`/user/${u.uid}`}>{u.name}</Link>}
                    description={
                      <span className="row wrap" style={{ gap: 6 }}>
                        <DepartmentTag id={u.dept} />
                        <span className="small">
                          {u.year} · {reasonFor(u)}
                        </span>
                      </span>
                    }
                    action={
                      rel?.status === 'accepted' ? (
                        <Link to={`/chats/dm_${rel.id}`} className="link-action">
                          Chat
                        </Link>
                      ) : rel?.status === 'pending' && rel.requestedBy === profile?.uid ? (
                        <Button size="sm" variant="secondary" disabled>
                          Requested
                        </Button>
                      ) : rel?.status === 'pending' ? (
                        <Button size="sm" onClick={() => void handleRespond(rel.id, true, u.uid, u.name, u.dept)}>
                          Accept
                        </Button>
                      ) : canRequest ? (
                        <Button
                          size="sm"
                          icon={<UserPlus size={15} aria-hidden="true" />}
                          loading={busyUid === u.uid}
                          onClick={() => void handleAdd(u)}
                        >
                          Add friend
                        </Button>
                      ) : (
                        <span className="small">Private</span>
                      )
                    }
                  />
                  {u.skills.length > 0 ? (
                    <CardContent>
                      <p className="small">Skills: {u.skills.slice(0, 5).join(', ')}</p>
                    </CardContent>
                  ) : null}
                </Card>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
