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
import { Button } from '../components/ui/button-clean'
import { IconButton } from '../components/ui/icon-button-clean'
import { TextField } from '../components/ui/text-field-clean'
import { Card, CardContent, CardFooter, CardHeader } from '../components/ui/card-clean'
import { Badge } from '../components/ui/badge-clean'
import { SegmentedControl } from '../components/ui/segmented-control-clean'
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
  const [dismissedUids, setDismissedUids] = useState<Set<string>>(new Set())
  const [friendships, setFriendships] = useState<Friendship[]>([])
  const [openTeams, setOpenTeams] = useState<Team[]>([])
  const [myTeams, setMyTeams] = useState<Team[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [retry, setRetry] = useState(0)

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
    setLoadError(null)
    try {
      const [userList, openList, mineList] = await Promise.all([
        listUsers(),
        fetchOpenTeams(),
        fetchMyTeams(profile.uid)
      ])
      setUsers(userList.filter((u) => u.uid !== profile.uid))
      setOpenTeams(openList)
      setMyTeams(mineList)
    } catch (err) {
      console.error('[Katta] People and teams load failed:', err)
      setLoadError(err instanceof Error ? err.message : 'Could not load people and teams.')
    } finally {
      setLoading(false)
    }
  }, [profile, retry])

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

  const shuffledUsers = useMemo(() => {
    const arr = [...users]
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[arr[i], arr[j]] = [arr[j], arr[i]]
    }
    return arr
  }, [users])

  const suggestedUsers = useMemo(() => {
    return shuffledUsers
      .filter((u) => {
        if (dismissedUids.has(u.uid)) return false
        if (u.requestPolicy === 'nobody') return false
        const rel = friendships.find((f) => f.uids.includes(u.uid))
        if (rel?.status === 'accepted') return false
        return true
      })
      .slice(0, 10)
  }, [shuffledUsers, dismissedUids, friendships])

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
          <Button
            size="sm"
            icon={<Plus size={16} strokeWidth={2} aria-hidden="true" />}
            onClick={() => navigate('/create?type=team')}
          >
            Create team
          </Button>
        }
      />

      <SegmentedControl
        variant="underline"
        kind="tabs"
        aria-label="Find people and teams"
        value={tab}
        onChange={(v) => setTab(v as FindTab)}
        options={[
          { value: 'people', label: 'People' },
          { value: 'teams', label: 'Open teams', count: openTeams.length },
          { value: 'mine', label: 'My teams', count: myTeams.length }
        ]}
      />

      {incomingRequests.length > 0 ? (
        <Card className="people-filters">
          <CardHeader title={`Friend requests (${incomingRequests.length})`} titleAs="h2" />
          <CardContent>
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
                    <Button
                      size="sm"
                      icon={<Check size={15} strokeWidth={2} aria-hidden="true" />}
                      onClick={() =>
                        profile &&
                        void respondFriendRequest(req.id, true, profile, otherUid, otherName, otherDept)
                      }
                    >
                      Accept
                    </Button>
                    <IconButton
                      icon={<X size={15} strokeWidth={2} aria-hidden="true" />}
                      label="Decline friend request"
                      size="sm"
                      onClick={() =>
                        profile &&
                        void respondFriendRequest(req.id, false, profile, otherUid, otherName, otherDept)
                      }
                    />
                  </div>
                </div>
              )
            })}
          </CardContent>
        </Card>
      ) : null}

      {/* Unified Filter Bar */}
      <Card className="people-filters">
        <CardContent>
          <TextField
            placeholder={tab === 'people' ? 'Search classmates by name…' : 'Search teams by title…'}
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            clearable
          />
          <div className="people-filter-controls">
            <div className="people-filter-group people-filter-group--department">
              <p className="people-filter-label">Department</p>
              <SegmentedControl
                variant="tray"
                size="md"
                fullWidth
                aria-label="Filter by department"
                value={deptFilter}
                onChange={setDeptFilter}
                options={[
                  { value: '', label: 'All depts' },
                  ...DEPARTMENTS.map((d) => ({ value: d.id as string, label: d.short }))
                ]}
              />
            </div>
            <div className="people-filter-group people-filter-group--year">
              <p className="people-filter-label">Year</p>
              <SegmentedControl
                variant="tray"
                size="md"
                fullWidth
                aria-label="Filter by year"
                value={yearFilter}
                onChange={setYearFilter}
                options={[
                  { value: '', label: 'All years' },
                  ...YEARS.map((y) => ({ value: y.id, label: y.id }))
                ]}
              />
            </div>
            <TextField
              size="sm"
              label="Skill"
              placeholder="Any skill"
              value={skillFilter}
              onChange={(e) => setSkillFilter(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <Spinner />
      ) : loadError ? (
        <EmptyState
          title={loadError}
          actionLabel="Retry"
          onAction={() => setRetry((value) => value + 1)}
        />
      ) : tab === 'people' ? (
        <>
          {!queryText && !deptFilter && !yearFilter && !skillFilter && suggestedUsers.length > 0 ? (
            <section className="suggest-section" aria-label="Suggested for you">
              <div className="suggest-header">
                <h2 className="heading" style={{ fontSize: 15 }}>
                  Suggested for you
                </h2>
                <span className="small">{suggestedUsers.length} people</span>
              </div>
              <div className="suggest-row">
                {suggestedUsers.map((u) => {
                  const existing = friendships.find((f) => f.uids.includes(u.uid))
                  return (
                    <Card key={u.uid} className="suggest-card">
                      <IconButton
                        className="suggest-card__dismiss"
                        icon={<X size={14} strokeWidth={2} aria-hidden="true" />}
                        label={`Dismiss ${u.name}`}
                        size="sm"
                        onClick={() =>
                          setDismissedUids((prev) => new Set(prev).add(u.uid))
                        }
                      />
                      <Link to={`/user/${u.uid}`} className="suggest-card__avatar">
                        <Avatar name={u.name} src={u.photoUrl} dept={u.dept} large />
                      </Link>
                      <div className="suggest-card__info">
                        <Link to={`/user/${u.uid}`} className="suggest-card__name">
                          {u.name}
                        </Link>
                        <p className="small suggest-card__reason">{reasonFor(u)}</p>
                      </div>
                      <div className="suggest-card__action">
                        {existing?.status === 'pending' ? (
                          <Button variant="secondary" size="sm" disabled>
                            Pending
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            icon={<UserPlus size={14} strokeWidth={2} aria-hidden="true" />}
                            onClick={() => profile && void sendFriendRequest(profile, u)}
                          >
                            Add
                          </Button>
                        )}
                      </div>
                    </Card>
                  )
                })}
              </div>
            </section>
          ) : null}

          {filteredUsers.length === 0 ? (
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
          <div className="card-stack">
          {filteredUsers.map((u) => {
            const existing = friendships.find((f) => f.uids.includes(u.uid))
            return (
              <Card as="article" key={u.uid}>
                <CardHeader
                  icon={
                    <Link to={`/user/${u.uid}`} aria-label={`Open ${u.name} profile`}>
                      <Avatar name={u.name} src={u.photoUrl} dept={u.dept} />
                    </Link>
                  }
                  title={<Link to={`/user/${u.uid}`}>{u.name}</Link>}
                  description={
                    <span className="row wrap">
                      <DepartmentTag id={u.dept} />
                      <span className="small">
                        {u.year} · {reasonFor(u)}
                      </span>
                    </span>
                  }
                  action={
                    !existing && profile && u.requestPolicy !== 'nobody' ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={<UserPlus size={15} strokeWidth={2} aria-hidden="true" />}
                        onClick={() => void sendFriendRequest(profile, u)}
                      >
                        Add
                      </Button>
                    ) : existing?.status === 'accepted' ? (
                      <Link to={`/chats/dm_${existing.id}`} className="link-action">
                        Chat
                      </Link>
                    ) : existing?.status === 'pending' ? (
                      <span className="small">Pending</span>
                    ) : null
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
        </>
      ) : filteredTeams.length === 0 ? (
        <EmptyState
          title="No teams yet. Create one right here."
          actionLabel="Create team"
          onAction={() => navigate('/create?type=team')}
        />
      ) : (
        <div className="card-stack">
        {filteredTeams.map((team) => {
          const isMember = profile ? team.memberUids.includes(profile.uid) : false
          return (
            <Card as="article" key={team.id}>
              <CardHeader
                title={<Link to={`/teams/${team.id}`}>{team.title}</Link>}
                description={
                  <>
                    {TEAM_KINDS.find((k) => k.id === team.kind)?.label ?? 'Team'}
                    {team.eventName ? ` · ${team.eventName}` : ''} · Closes {formatShort(team.lastDate)}
                  </>
                }
                action={<Badge tone="neutral">{team.openCount} open</Badge>}
              />

              <CardContent>
                <p>{team.note}</p>
                {team.rule ? <p className="small">Rule: {team.rule}</p> : null}

                <Bench
                  seats={team.seats}
                  disabled={isMember || team.status === 'closed'}
                  onTapEmptySeat={(seatIndex, seat) => setJoinTarget({ team, seatIndex, seat })}
                />
              </CardContent>

              <CardFooter>
                <Link to={`/teams/${team.id}`} className="link-action">
                  View team
                </Link>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<Share2 size={15} strokeWidth={2} aria-hidden="true" />}
                  onClick={() => void shareWhatsApp(team)}
                >
                  Share
                </Button>
              </CardFooter>
            </Card>
          )
        })}
        </div>
      )}

      <Sheet
        open={Boolean(joinTarget)}
        onClose={() => setJoinTarget(null)}
        title={`Ask to join (${joinTarget?.seat.role ?? 'Seat'})`}
      >
        <div className="stack">
          <p className="small">Send a one-line note to {joinTarget?.team.ownerName}.</p>
          <TextField
            placeholder="e.g. I know React & can build the frontend"
            value={joinNote}
            onChange={(e) => setJoinNote(e.target.value)}
            maxLength={140}
          />
          <Button onClick={() => void sendJoinRequest()} disabled={joinBusy}>
            {joinBusy ? 'Sending…' : 'Send request'}
          </Button>
        </div>
      </Sheet>

      {toast ? (
        <div className="toast" role="status" aria-live="polite">{toast}</div>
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
  const [loadError, setLoadError] = useState<string | null>(null)
  const [retry, setRetry] = useState(0)
  const [joinSeat, setJoinSeat] = useState<{ seatIndex: number; seat: TeamSeat } | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const nextTeam = await fetchTeamById(teamId)
      const nextRequests =
        nextTeam && profile && nextTeam.ownerUid === profile.uid
          ? await fetchTeamRequests(teamId)
          : []
      setTeam(nextTeam)
      setRequests(nextRequests)
    } catch (err) {
      console.error('[Katta] Team detail load failed:', err)
      setLoadError(err instanceof Error ? err.message : 'Could not load this team.')
    } finally {
      setLoading(false)
    }
  }, [teamId, profile, retry])

  useEffect(() => {
    void load()
  }, [load])

  if (loading) return <Spinner label="Loading team…" />
  if (loadError) {
    return (
      <EmptyState
        title={loadError}
        actionLabel="Retry"
        onAction={() => setRetry((value) => value + 1)}
      />
    )
  }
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
          <IconButton
            icon={<ArrowLeft size={20} strokeWidth={2} aria-hidden="true" />}
            label="Back"
            onClick={() => navigate(-1)}
          />
        }
      />

      <Card className="team-detail-card">
        <CardContent>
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
            <Link
              to={`/chats/${team.chatId}`}
              style={{
                alignSelf: 'flex-start',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                fontWeight: 600
              }}
            >
              <MessageSquare size={17} strokeWidth={2} aria-hidden="true" />
              <span>Open team chat</span>
            </Link>
          ) : null}
        </CardContent>
      </Card>

      {isOwner ? (
        <Card className="team-detail-card">
          <CardHeader title={`Join requests (${requests.length})`} titleAs="h2" />
          <CardContent>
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
                    <Button
                      size="sm"
                      icon={<Check size={15} strokeWidth={2} aria-hidden="true" />}
                      onClick={async () => {
                        await decideTeamRequest(team, r, true)
                        await load()
                      }}
                    >
                      Accept
                    </Button>
                    <IconButton
                      icon={<X size={15} strokeWidth={2} aria-hidden="true" />}
                      label="Decline join request"
                      variant="secondary"
                      size="sm"
                      onClick={async () => {
                        await decideTeamRequest(team, r, false)
                        await load()
                      }}
                    />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      ) : null}

      <Sheet
        open={Boolean(joinSeat)}
        onClose={() => setJoinSeat(null)}
        title={`Ask to join (${joinSeat?.seat.role ?? 'Seat'})`}
      >
        <div className="stack">
          <TextField
            placeholder="One line about what you bring"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={140}
          />
          <Button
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
          </Button>
        </div>
      </Sheet>
    </div>
  )
}
