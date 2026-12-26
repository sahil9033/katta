import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Check, MessageSquare, Share2, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { DEPARTMENTS, TEAM_KINDS, YEARS } from '../data/constants'
import { TopBar } from '../components/TopBar'
import { Bench } from '../components/Bench'
import { Avatar } from '../components/Avatar'
import { DepartmentTag } from '../components/DepartmentTag'
import { EmptyState, Spinner } from '../components/EmptyState'
import { Sheet } from '../components/Sheet'
import {
  decideTeamRequest,
  fetchLiveEvents,
  fetchMyTeams,
  fetchOpenTeams,
  fetchTeamById,
  fetchTeamRequests,
  listOpenToTeamUsers,
  requestTeamSeat
} from '../lib/firestore'
import { formatShort } from '../lib/date'
import type { Post, Team, TeamRequest, TeamSeat, UserProfile } from '../data/types'

type TeamsView = 'open' | 'events' | 'people' | 'mine'

export function Teams() {
  const { teamId } = useParams<{ teamId: string }>()
  if (teamId) return <TeamDetail teamId={teamId} />
  return <TeamsList />
}

function TeamsList() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [view, setView] = useState<TeamsView>('open')
  const [teams, setTeams] = useState<Team[]>([])
  const [myTeams, setMyTeams] = useState<Team[]>([])
  const [events, setEvents] = useState<Post[]>([])
  const [people, setPeople] = useState<UserProfile[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Filters
  const [kindFilter, setKindFilter] = useState('')
  const [deptFilter, setDeptFilter] = useState('')
  const [yearFilter, setYearFilter] = useState('')
  const [skillFilter, setSkillFilter] = useState('')

  // Join seat sheet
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
    setError(null)
    try {
      const [openList, mineList, eventList, peopleList] = await Promise.all([
        fetchOpenTeams(),
        fetchMyTeams(profile.uid),
        fetchLiveEvents(),
        listOpenToTeamUsers()
      ])
      setTeams(openList)
      setMyTeams(mineList)
      setEvents(eventList)
      setPeople(peopleList.filter((u) => u.uid !== profile.uid))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load teams.')
    } finally {
      setLoading(false)
    }
  }, [profile])

  useEffect(() => {
    void load()
  }, [load])

  const filteredTeams = useMemo(() => {
    const base = view === 'mine' ? myTeams : teams
    return base.filter((t) => {
      if (kindFilter && t.kind !== kindFilter) return false
      if (deptFilter && !t.memberDepts.includes(deptFilter) && t.ownerDept !== deptFilter) return false
      if (yearFilter && t.ownerYear !== yearFilter) return false
      if (skillFilter) {
        const q = skillFilter.trim().toLowerCase()
        if (!t.skills.some((s) => s.toLowerCase().includes(q)) && !t.title.toLowerCase().includes(q)) {
          return false
        }
      }
      return true
    })
  }, [view, teams, myTeams, kindFilter, deptFilter, yearFilter, skillFilter])

  const filteredPeople = useMemo(() => {
    return people.filter((u) => {
      if (deptFilter && u.dept !== deptFilter) return false
      if (yearFilter && u.year !== yearFilter) return false
      if (skillFilter) {
        const q = skillFilter.trim().toLowerCase()
        if (!u.skills.some((s) => s.toLowerCase().includes(q)) && !u.name.toLowerCase().includes(q)) {
          return false
        }
      }
      return true
    })
  }, [people, deptFilter, yearFilter, skillFilter])

  const shareWhatsApp = async (team: Team) => {
    const url = `${window.location.origin}/teams/${team.id}`
    const text = `Join "${team.title}" on Katta (${team.openCount} open seats): ${url}`
    if (navigator.share) {
      try {
        await navigator.share({ title: team.title, text, url })
        return
      } catch {
        // fallback to clipboard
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
      showToast('Request sent to team owner')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not send request.')
    } finally {
      setJoinBusy(false)
    }
  }

  return (
    <div>
      <TopBar
        title="Teams"
        actions={
          <button className="btn btn--sm" onClick={() => navigate('/create?type=team')}>
            Start team
          </button>
        }
      />

      <div className="tabs" role="tablist" aria-label="Teams views">
        {(
          [
            ['open', 'Open seats'],
            ['events', 'Events'],
            ['people', 'People'],
            ['mine', 'My teams']
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            role="tab"
            className="tab-btn"
            aria-selected={view === id}
            onClick={() => setView(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="team-grid team-grid--two">
        {/* Filters */}
        <div className="pad stack--1" style={{ borderBottom: '1px solid var(--line)' }}>
          <p className="label">Filter</p>
          {view === 'open' || view === 'mine' ? (
            <select
              className="field"
              aria-label="Filter by kind"
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value)}
            >
              <option value="">All kinds</option>
              {TEAM_KINDS.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.label}
                </option>
              ))}
            </select>
          ) : null}

          <select
            className="field"
            aria-label="Filter by department"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
          >
            <option value="">All departments</option>
            {DEPARTMENTS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.short}
              </option>
            ))}
          </select>

          <select
            className="field"
            aria-label="Filter by year"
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
            placeholder="Skill (e.g. React)"
            aria-label="Filter by skill"
            value={skillFilter}
            onChange={(e) => setSkillFilter(e.target.value)}
          />
        </div>

        {/* Main view */}
        <div>
          {loading ? (
            <Spinner label="Loading teams…" />
          ) : error ? (
            <EmptyState title={error} actionLabel="Retry" onAction={() => void load()} />
          ) : view === 'events' ? (
            events.length === 0 ? (
              <EmptyState
                title="No upcoming events yet."
                actionLabel="Post an event"
                onAction={() => navigate('/create?type=event')}
              />
            ) : (
              events.map((ev) => {
                const evTeams = teams.filter((t) => t.eventPostId === ev.id)
                return (
                  <div key={ev.id} className="feed-row">
                    <Link to={`/post/${ev.id}`} className="stack--1">
                      <h2 className="heading" style={{ fontSize: 17 }}>
                        {ev.title || 'Event'}
                      </h2>
                      <p className="small">
                        {ev.eventDate ? `Date: ${formatShort(ev.eventDate)}` : ''}{' '}
                        {ev.lastDate ? `· Last date: ${formatShort(ev.lastDate)}` : ''}
                      </p>
                      <p>{ev.text}</p>
                    </Link>
                    <p className="small">
                      {evTeams.length === 0
                        ? 'No teams for this event yet.'
                        : `${evTeams.length} open ${evTeams.length === 1 ? 'team' : 'teams'}`}
                    </p>
                    <button
                      className="btn btn--secondary btn--sm"
                      style={{ alignSelf: 'flex-start' }}
                      onClick={() => navigate(`/create?type=team&event=${encodeURIComponent(ev.title ?? '')}&eventId=${ev.id}`)}
                    >
                      Start a team for this event
                    </button>
                  </div>
                )
              })
            )
          ) : view === 'people' ? (
            filteredPeople.length === 0 ? (
              <EmptyState
                title="No students match those filters."
                actionLabel="Clear filters"
                onAction={() => {
                  setDeptFilter('')
                  setYearFilter('')
                  setSkillFilter('')
                }}
              />
            ) : (
              filteredPeople.map((u) => (
                <Link key={u.uid} to={`/user/${u.uid}`} className="feed-row">
                  <div className="row">
                    <Avatar name={u.name} src={u.photoUrl} dept={u.dept} />
                    <div className="grow">
                      <p style={{ fontWeight: 700 }}>{u.name}</p>
                      <div className="row">
                        <DepartmentTag id={u.dept} />
                        <span className="small">{u.year}</span>
                      </div>
                    </div>
                  </div>
                  {u.skills.length > 0 ? (
                    <p className="small">Skills: {u.skills.join(', ')}</p>
                  ) : null}
                </Link>
              ))
            )
          ) : filteredTeams.length === 0 ? (
            <EmptyState
              title="No teams yet. Start one."
              actionLabel="Start a team"
              onAction={() => navigate('/create?type=team')}
            />
          ) : (
            <div className="team-cards">
              {filteredTeams.map((team) => {
                const isMember = profile ? team.memberUids.includes(profile.uid) : false
                return (
                  <article key={team.id} className="feed-row">
                    <div className="row between">
                      <Link to={`/teams/${team.id}`} style={{ fontWeight: 750, fontSize: 17 }}>
                        {team.title}
                      </Link>
                      <span className="small">
                        {team.openCount} open
                      </span>
                    </div>

                    <p className="small">
                      {TEAM_KINDS.find((k) => k.id === team.kind)?.label ?? 'Team'}
                      {team.eventName ? ` · ${team.eventName}` : ''} · Closes{' '}
                      {formatShort(team.lastDate)}
                    </p>

                    <p>{team.note}</p>
                    {team.rule ? <p className="small">Rule: {team.rule}</p> : null}

                    <Bench
                      seats={team.seats}
                      disabled={isMember || team.status === 'closed'}
                      onTapEmptySeat={(seatIndex, seat) =>
                        setJoinTarget({ team, seatIndex, seat })
                      }
                    />

                    <div className="row between" style={{ marginTop: 4 }}>
                      <Link to={`/teams/${team.id}`} className="btn btn--secondary btn--sm">
                        View team
                      </Link>
                      <button
                        className="btn btn--ghost btn--sm"
                        onClick={() => void shareWhatsApp(team)}
                      >
                        <Share2 size={15} strokeWidth={2} aria-hidden="true" />
                        <span>Share to WhatsApp</span>
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </div>
      </div>

      <Sheet
        open={Boolean(joinTarget)}
        onClose={() => setJoinTarget(null)}
        title={`Ask to join (${joinTarget?.seat.role ?? 'Seat'})`}
      >
        <div className="stack">
          <p className="small">
            Send a one-line note to {joinTarget?.team.ownerName}.
          </p>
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
            background: 'var(--ink)',
            color: 'var(--surface)',
            padding: '8px 16px',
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
      <EmptyState
        title="Team not found."
        actionLabel="Back to Teams"
        onAction={() => navigate('/teams')}
      />
    )
  }

  const isOwner = profile?.uid === team.ownerUid
  const isMember = profile ? team.memberUids.includes(profile.uid) : false

  const handleDecision = async (req: TeamRequest, accept: boolean) => {
    await decideTeamRequest(team, req, accept)
    await load()
  }

  const sendRequest = async () => {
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
  }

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
            <MessageSquare size={18} strokeWidth={2} aria-hidden="true" />
            <span>Open team chat</span>
          </Link>
        ) : null}
      </div>

      {isOwner ? (
        <div className="pad stack">
          <h2 className="heading" style={{ fontSize: 17 }}>
            Join requests ({requests.length})
          </h2>
          {requests.length === 0 ? (
            <p className="small">No pending requests.</p>
          ) : (
            requests.map((r) => (
              <div key={r.uid} className="feed-row" style={{ paddingLeft: 0, paddingRight: 0 }}>
                <div className="row between">
                  <div>
                    <p style={{ fontWeight: 700 }}>{r.name}</p>
                    <p className="small">
                      {r.dept} · {r.year} · Seat: {team.seats[r.seatIndex]?.role ?? 'Anyone'}
                    </p>
                    {r.note ? <p>{r.note}</p> : null}
                  </div>
                  <div className="row">
                    <button
                      className="btn btn--sm"
                      onClick={() => void handleDecision(r, true)}
                      aria-label={`Accept ${r.name}`}
                    >
                      <Check size={16} strokeWidth={2} aria-hidden="true" />
                      <span>Accept</span>
                    </button>
                    <button
                      className="btn btn--secondary btn--sm"
                      onClick={() => void handleDecision(r, false)}
                      aria-label={`Decline ${r.name}`}
                    >
                      <X size={16} strokeWidth={2} aria-hidden="true" />
                    </button>
                  </div>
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
          <button className="btn" onClick={() => void sendRequest()} disabled={busy}>
            {busy ? 'Sending…' : 'Send request'}
          </button>
        </div>
      </Sheet>
    </div>
  )
}
