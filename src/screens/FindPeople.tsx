import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Check, MessageSquare, Plus, Share2, UserPlus, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { DEPARTMENTS, TEAM_KINDS, YEARS } from '../data/constants'
import { TopBar } from '../components/TopBar'
import { Avatar } from '../components/Avatar'
import { DepartmentTag } from '../components/DepartmentTag'
import { Bench } from '../components/Bench'
import { EmptyState, Spinner } from '../components/EmptyState'
import { Sheet } from '../components/Sheet'
import {
  decideTeamRequest,
  fetchMyTeams,
  fetchOpenTeams,
  fetchTeamById,
  fetchTeamRequests,
  listUsers,
  requestTeamSeat,
  respondFriendRequest,
  sendFriendRequest,
  subscribeFriendships
} from '../lib/firestore'
import { formatShort } from '../lib/date'
import type { Friendship, Team, TeamRequest, TeamSeat, UserProfile } from '../data/types'

type FindTab = 'people' | 'teams' | 'mine'

export function FindPeople() {
  const { teamId } = useParams<{ teamId: string }>()
  if (teamId) return <TeamDetail teamId={teamId} />
  return <FindAndTeams />
}

function FindAndTeams() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [tab, setTab] = useState<FindTab>('people')
  const [queryText, setQueryText] = useState('')
  const [deptFilter, setDeptFilter] = useState('')
  const [yearFilter, setYearFilter] = useState('')
  const [skillFilter, setSkillFilter] = useState('')

  const [users, setUsers] = useState<UserProfile[]>([])
  const [friendships, setFriendships] = useState<Friendship[]>([])
  const [openTeams, setOpenTeams] = useState<Team[]>([])
  const [myTeams, setMyTeams] = useState<Team[]>([])
  const [loading, setLoading] = useState(true)

  const [joinTarget, setJoinTarget] = useState<{ team: Team; seatIndex: number; seat: TeamSeat } | null>(null)
  const [joinNote, setJoinNote] = useState('')
  const [joinBusy, setJoinBusy] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  const showToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 2600)
  }

  const load = useCallback(async () => {
    if (!profile) return
    setLoading(true)
    try {
      const [userList, openList, mineList] = await Promise.all([
        listUsers(),
        fetchOpenTeams(),
        fetchMyTeams(profile.uid)
      ])
      setUsers(userList.filter((u) => u.uid !== profile.uid))
      setOpenTeams(openList)
      setMyTeams(mineList)
    } finally {
      setLoading(false)
    }
  }, [profile])

  useEffect(() => {
    void load()
  }, [load])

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
      if (u.dept === profile.dept) return `Same dept (${u.dept})`
    }
    return u.skills[0] ? `Knows ${u.skills[0]}` : 'PVPPCOE'
  }

  const filteredUsers = useMemo(() => {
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

  const filteredTeams = useMemo(() => {
    const base = tab === 'mine' ? myTeams : openTeams
    const q = queryText.trim().toLowerCase()
    const sq = skillFilter.trim().toLowerCase()
    return base.filter((t) => {
      if (deptFilter && !t.memberDepts.includes(deptFilter) && t.ownerDept !== deptFilter) return false
      if (yearFilter && t.ownerYear !== yearFilter) return false
      if (q && !t.title.toLowerCase().includes(q)) return false
      if (sq && !t.skills.some((s) => s.toLowerCase().includes(sq))) return false
      return true
    })
  }, [tab, openTeams, myTeams, deptFilter, yearFilter, queryText, skillFilter])

  const shareWhatsApp = async (team: Team) => {
    const url = `${window.location.origin}/teams/${team.id}`
    const text = `Join "${team.title}" on Katta (${team.openCount} open seats): ${url}`
    if (navigator.share) {
      try {
        await navigator.share({ title: team.title, text, url })
        return
      } catch {
        // fallback
      }
    }
    await navigator.clipboard.writeText(text)
    showToast('Team link copied for WhatsApp')
  }

  const sendJoinRequest = async () => {
    if (!profile || !joinTarget) return
    setJoinBusy(true)
    try {
      await requestTeamSeat(joinTarget.team.id, joinTarget.seatIndex, profile, joinNote)
      setJoinTarget(null)
      setJoinNote('')
      showToast('Seat request sent')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not send request.')
    } finally {
      setJoinBusy(false)
    }
  }

  return (
    <div>
      <TopBar
        title="Find people"
        actions={
          <button className="btn btn--sm" onClick={() => navigate('/create?type=team')}>
            <Plus size={16} strokeWidth={2} aria-hidden="true" />
            <span>Create team</span>
          </button>
        }
      />

      <div className="tabs" role="tablist" aria-label="Find people and teams">
        <button
          role="tab"
          className="tab-btn"
          aria-selected={tab === 'people'}
          onClick={() => setTab('people')}
        >
          People
        </button>
        <button
          role="tab"
          className="tab-btn"
          aria-selected={tab === 'teams'}
          onClick={() => setTab('teams')}
        >
          Open teams ({openTeams.length})
        </button>
        <button
          role="tab"
          className="tab-btn"
          aria-selected={tab === 'mine'}
          onClick={() => setTab('mine')}
        >
          My teams ({myTeams.length})
        </button>
      </div>

      {incomingRequests.length > 0 ? (
        <div className="aui-card" style={{ margin: '10px 14px 0' }}>
          <h2 className="heading" style={{ fontSize: 15 }}>
            Friend requests ({incomingRequests.length})
          </h2>
          {incomingRequests.map((req) => {
            const otherUid = req.uids.find((id) => id !== profile?.uid) ?? ''
            const otherName = req.names?.[otherUid] ?? 'Student'
            const otherDept = req.depts?.[otherUid] ?? ''
            return (
              <div key={req.id} className="row between" style={{ padding: '4px 0' }}>
                <div>
                  <Link to={`/user/${otherUid}`} style={{ fontWeight: 600 }}>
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

      {/* Unified Filter Bar */}
      <div className="aui-card" style={{ margin: '10px 14px 0' }}>
        <input
          className="field"
          placeholder={tab === 'people' ? 'Search classmates by name…' : 'Search teams by title…'}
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
      ) : tab === 'people' ? (
        filteredUsers.length === 0 ? (
          <EmptyState
            title="No students match your filters."
            actionLabel="Clear filters"
            onAction={() => {
              setQueryText('')
              setDeptFilter('')
              setYearFilter('')
              setSkillFilter('')
            }}
          />
        ) : (
          filteredUsers.map((u) => {
            const existing = friendships.find((f) => f.uids.includes(u.uid))
            return (
              <div key={u.uid} className="feed-row">
                <div className="row between">
                  <Link to={`/user/${u.uid}`} className="row grow">
                    <Avatar name={u.name} src={u.photoUrl} dept={u.dept} />
                    <div className="grow" style={{ minWidth: 0 }}>
                      <p style={{ fontWeight: 600 }}>{u.name}</p>
                      <div className="row wrap">
                        <DepartmentTag id={u.dept} />
                        <span className="small">
                          {u.year} · {reasonFor(u)}
                        </span>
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
                {u.skills.length > 0 ? (
                  <p className="small">Skills: {u.skills.slice(0, 5).join(', ')}</p>
                ) : null}
              </div>
            )
          })
        )
      ) : filteredTeams.length === 0 ? (
        <EmptyState
          title="No teams yet. Create one right here."
          actionLabel="Create team"
          onAction={() => navigate('/create?type=team')}
        />
      ) : (
        filteredTeams.map((team) => {
          const isMember = profile ? team.memberUids.includes(profile.uid) : false
          return (
            <article key={team.id} className="feed-row">
              <div className="row between">
                <Link to={`/teams/${team.id}`} className="heading" style={{ fontSize: 16 }}>
                  {team.title}
                </Link>
                <span className="badge-pill">{team.openCount} open</span>
              </div>

              <p className="small">
                {TEAM_KINDS.find((k) => k.id === team.kind)?.label ?? 'Team'}
                {team.eventName ? ` · ${team.eventName}` : ''} · Closes {formatShort(team.lastDate)}
              </p>

              <p>{team.note}</p>
              {team.rule ? <p className="small">Rule: {team.rule}</p> : null}

              <Bench
                seats={team.seats}
                disabled={isMember || team.status === 'closed'}
                onTapEmptySeat={(seatIndex, seat) => setJoinTarget({ team, seatIndex, seat })}
              />

              <div className="row between">
                <Link to={`/teams/${team.id}`} className="btn btn--secondary btn--sm">
                  View team
                </Link>
                <button className="btn btn--ghost btn--sm" onClick={() => void shareWhatsApp(team)}>
                  <Share2 size={15} strokeWidth={2} aria-hidden="true" />
                  <span>Share</span>
                </button>
              </div>
            </article>
          )
        })
      )}

      <Sheet
        open={Boolean(joinTarget)}
        onClose={() => setJoinTarget(null)}
        title={`Ask to join (${joinTarget?.seat.role ?? 'Seat'})`}
      >
        <div className="stack">
          <p className="small">Send a one-line note to {joinTarget?.team.ownerName}.</p>
          <input
            className="field"
            placeholder="e.g. I know React & can build the frontend"
            value={joinNote}
            onChange={(e) => setJoinNote(e.target.value)}
            maxLength={140}
          />
          <button className="btn" onClick={() => void sendJoinRequest()} disabled={joinBusy}>
            {joinBusy ? 'Sending…' : 'Send request'}
          </button>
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

function TeamDetail({ teamId }: { teamId: string }) {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [team, setTeam] = useState<Team | null>(null)
  const [requests, setRequests] = useState<TeamRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [joinSeat, setJoinSeat] = useState<{ seatIndex: number; seat: TeamSeat } | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const t = await fetchTeamById(teamId)
    setTeam(t)
    if (t && profile && t.ownerUid === profile.uid) {
      setRequests(await fetchTeamRequests(teamId))
    }
    setLoading(false)
  }, [teamId, profile])

  useEffect(() => {
    void load()
  }, [load])

  if (loading) return <Spinner label="Loading team…" />
  if (!team) {
    return (
      <EmptyState title="Team not found." actionLabel="Back" onAction={() => navigate('/find')} />
    )
  }

  const isOwner = profile?.uid === team.ownerUid
  const isMember = profile ? team.memberUids.includes(profile.uid) : false

  return (
    <div>
      <TopBar
        title={team.title}
        left={
          <button className="iconbtn" onClick={() => navigate(-1)} aria-label="Back">
            <ArrowLeft size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        }
      />

      <div className="feed-row">
        <p className="small">
          Owner: {team.ownerName} ({team.ownerDept}) · Closes {formatShort(team.lastDate)}
        </p>
        <p>{team.note}</p>
        {team.rule ? <p className="small">Rule: {team.rule}</p> : null}

        <Bench
          seats={team.seats}
          disabled={isMember || team.status === 'closed'}
          onTapEmptySeat={(seatIndex, seat) => setJoinSeat({ seatIndex, seat })}
        />

        {isMember && team.chatId ? (
          <Link to={`/chats/${team.chatId}`} className="btn" style={{ alignSelf: 'flex-start' }}>
            <MessageSquare size={17} strokeWidth={2} aria-hidden="true" />
            <span>Open team chat</span>
          </Link>
        ) : null}
      </div>

      {isOwner ? (
        <div className="feed-row">
          <h2 className="heading" style={{ fontSize: 16 }}>
            Join requests ({requests.length})
          </h2>
          {requests.length === 0 ? (
            <p className="small">No pending requests.</p>
          ) : (
            requests.map((r) => (
              <div key={r.uid} className="row between" style={{ padding: '6px 0' }}>
                <div>
                  <p style={{ fontWeight: 600 }}>{r.name}</p>
                  <p className="small">
                    {r.dept} · {r.year} · Seat: {team.seats[r.seatIndex]?.role ?? 'Anyone'}
                  </p>
                  {r.note ? <p>{r.note}</p> : null}
                </div>
                <div className="row">
                  <button
                    className="btn btn--sm"
                    onClick={async () => {
                      await decideTeamRequest(team, r, true)
                      await load()
                    }}
                  >
                    <Check size={15} strokeWidth={2} aria-hidden="true" />
                    <span>Accept</span>
                  </button>
                  <button
                    className="btn btn--secondary btn--sm"
                    onClick={async () => {
                      await decideTeamRequest(team, r, false)
                      await load()
                    }}
                  >
                    <X size={15} strokeWidth={2} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : null}

      <Sheet
        open={Boolean(joinSeat)}
        onClose={() => setJoinSeat(null)}
        title={`Ask to join (${joinSeat?.seat.role ?? 'Seat'})`}
      >
        <div className="stack">
          <input
            className="field"
            placeholder="One line about what you bring"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={140}
          />
          <button
            className="btn"
            onClick={async () => {
              if (!profile || !joinSeat) return
              setBusy(true)
              try {
                await requestTeamSeat(team.id, joinSeat.seatIndex, profile, note)
                setJoinSeat(null)
                setNote('')
                await load()
              } finally {
                setBusy(false)
              }
            }}
            disabled={busy}
          >
            {busy ? 'Sending…' : 'Send request'}
          </button>
        </div>
      </Sheet>
    </div>
  )
}
