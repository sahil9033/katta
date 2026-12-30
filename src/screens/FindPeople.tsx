import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Plus, Share2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { DEPARTMENTS, TEAM_KINDS, YEARS } from '../data/constants'
import { Bench } from '../components/Bench'
import { EmptyState, Spinner } from '../components/EmptyState'
import { Sheet } from '../components/Sheet'
import { TeamDetail } from './TeamDetail'
import { Button } from '../components/ui/button-clean'
import { TextField } from '../components/ui/text-field-clean'
import { Card, CardContent, CardFooter, CardHeader } from '../components/ui/card-clean'
import { Badge } from '../components/ui/badge-clean'
import { SegmentedControl } from '../components/ui/segmented-control-clean'
import { fetchMyTeams, fetchOpenTeams, requestTeamSeat } from '../lib/firestore'
import { formatShort } from '../lib/date'
import type { Team, TeamSeat } from '../data/types'

type FindTab = 'teams' | 'mine'

export function FindPeople() {
  const { teamId } = useParams<{ teamId: string }>()
  if (teamId) return <TeamDetail teamId={teamId} />
  return <FindAndTeams />
}

function FindAndTeams() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [tab, setTab] = useState<FindTab>('teams')
  const [queryText, setQueryText] = useState('')
  const [deptFilter, setDeptFilter] = useState('')
  const [yearFilter, setYearFilter] = useState('')
  const [kindFilter, setKindFilter] = useState('')
  const [skillFilter, setSkillFilter] = useState('')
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
      const [openList, mineList] = await Promise.all([
        fetchOpenTeams(),
        fetchMyTeams(profile.uid)
      ])
      setOpenTeams(openList)
      setMyTeams(mineList)
    } catch (err) {
      console.error('[Katta] Teams load failed:', err)
      setLoadError(err instanceof Error ? err.message : 'Could not load teams.')
    } finally {
      setLoading(false)
    }
  }, [profile, retry])

  useEffect(() => {
    void load()
  }, [load])

  const filteredTeams = useMemo(() => {
    const base = tab === 'mine' ? myTeams : openTeams
    const q = queryText.trim().toLowerCase()
    const sq = skillFilter.trim().toLowerCase()
    return base.filter((t) => {
      if (kindFilter && t.kind !== kindFilter) return false
      if (deptFilter && !t.memberDepts.includes(deptFilter) && t.ownerDept !== deptFilter) return false
      if (yearFilter && t.ownerYear !== yearFilter) return false
      if (q && !t.title.toLowerCase().includes(q)) return false
      if (sq && !t.skills.some((s) => s.toLowerCase().includes(sq))) return false
      return true
    })
  }, [tab, openTeams, myTeams, kindFilter, deptFilter, yearFilter, queryText, skillFilter])

  const activeFilterCount = [deptFilter, yearFilter, kindFilter, skillFilter.trim()].filter(Boolean).length
  const hasFilters = Boolean(queryText.trim()) || activeFilterCount > 0
  const showEmptyState = !loading && !loadError && filteredTeams.length === 0
  const clearFilters = () => {
    setQueryText('')
    setDeptFilter('')
    setYearFilter('')
    setKindFilter('')
    setSkillFilter('')
  }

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
    <div className="people-screen">
      <header className="people-header">
        <h1 className="visually-hidden">Teams</h1>
        <div className="people-toolbar">
          <div className="profile-tabs people-tabs">
            <SegmentedControl<FindTab>
              variant="underline"
              kind="tabs"
              aria-label="Teams"
              value={tab}
              onChange={setTab}
              options={[
                { value: 'teams', label: 'Find teams', controls: 'people-panel' },
                { value: 'mine', label: 'My teams', controls: 'people-panel' }
              ]}
            />
          </div>
          {!showEmptyState ? (
            <Button className="people-create" size="sm" icon={<Plus size={16} strokeWidth={2} aria-hidden="true" />} onClick={() => navigate('/create?type=team')}>
              Create team
            </Button>
          ) : null}
        </div>
      </header>

      <div className="people-helper stack--1">
        <p className="small">
          {tab === 'teams' ? 'Find open seats and ask to join.' : 'Teams you created or joined.'}
        </p>
        <Link to="/chats?tab=friends&find=1" className="link-action people-talk-link">Find people in Talk</Link>
      </div>

      <Card className="people-filters">
        <CardContent>
          <div className="stack">
            <TextField
              label="Search teams"
              placeholder="Search by team title"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              clearable
            />
            <details>
              <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
                Optional filters{activeFilterCount > 0 ? ` (${activeFilterCount} active)` : ''}
              </summary>
              <div className="stack" style={{ marginTop: 12 }}>
                <p className="small">All teams are shown by default. Add only the filters you need.</p>
                <div className="people-filter-controls">
                  <div className="people-filter-group people-filter-group--department">
                    <p className="people-filter-label">Member or creator department</p>
                    <SegmentedControl
                      variant="tray"
                      size="md"
                      fullWidth
                      aria-label="Filter by member or creator department"
                      value={deptFilter}
                      onChange={setDeptFilter}
                      options={[
                        { value: '', label: 'All departments' },
                        ...DEPARTMENTS.map((d) => ({ value: d.id as string, label: d.short }))
                      ]}
                    />
                  </div>
                  <div className="people-filter-group people-filter-group--year">
                    <p className="people-filter-label">Creator's year</p>
                    <SegmentedControl
                      variant="tray"
                      size="md"
                      fullWidth
                      aria-label="Filter by team creator's year"
                      value={yearFilter}
                      onChange={setYearFilter}
                      options={[
                        { value: '', label: 'All years' },
                        ...YEARS.map((y) => ({ value: y.id, label: y.name }))
                      ]}
                    />
                  </div>
                  <TextField
                    size="sm"
                    label="Team skill"
                    placeholder="e.g. React or Python"
                    value={skillFilter}
                    onChange={(e) => setSkillFilter(e.target.value)}
                    clearable
                  />
                  <div className="people-filter-group">
                    <p className="people-filter-label">Team type</p>
                    <SegmentedControl
                      aria-label="Filter by team type"
                      value={kindFilter || 'all'}
                      onChange={(v) => setKindFilter(v === 'all' ? '' : v)}
                      options={[
                        { value: 'all', label: 'All types' },
                        ...TEAM_KINDS.map((k) => ({ value: k.id, label: k.label }))
                      ]}
                    />
                  </div>
                </div>
              </div>
            </details>
            {hasFilters ? <Button variant="ghost" size="sm" onClick={clearFilters}>Clear search and filters</Button> : null}
          </div>
        </CardContent>
      </Card>

      <div id="people-panel" role="tabpanel" aria-label={tab === 'teams' ? 'Find teams results' : 'My teams results'} tabIndex={0}>
        {loading ? (
          <Spinner />
        ) : loadError ? (
          <EmptyState title="Could not load teams." actionLabel="Retry" onAction={() => setRetry((value) => value + 1)} extra={<p className="small">{loadError}</p>} />
        ) : filteredTeams.length === 0 ? (
          <Card className="people-empty-state">
            <CardContent>
              <EmptyState
                title={hasFilters ? 'No matching teams.' : tab === 'mine' ? 'No teams yet.' : 'No open teams yet.'}
                actionLabel="Create team"
                onAction={() => navigate('/create?type=team')}
              />
            </CardContent>
          </Card>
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
                    action={<Badge tone="neutral">{team.status === 'closed' ? 'Closed' : `${team.openCount} open ${team.openCount === 1 ? 'seat' : 'seats'}`}</Badge>}
                  />
                  <CardContent>
                    <p>{team.note}</p>
                    {team.rule ? <p className="small">Joining requirements: {team.rule}</p> : null}
                    <Bench
                      seats={team.seats}
                      disabled={isMember || team.status === 'closed'}
                      onTapEmptySeat={(seatIndex, seat) => setJoinTarget({ team, seatIndex, seat })}
                    />
                  </CardContent>
                  <CardFooter>
                    <Link to={`/teams/${team.id}`} className="link-action">View team</Link>
                    <Button variant="ghost" size="sm" icon={<Share2 size={15} strokeWidth={2} aria-hidden="true" />} onClick={() => void shareWhatsApp(team)}>
                      Share
                    </Button>
                  </CardFooter>
                </Card>
              )
            })}
          </div>
        )}
      </div>

      <Sheet open={Boolean(joinTarget)} onClose={() => setJoinTarget(null)} title={`Ask to join (${joinTarget?.seat.role ?? 'Seat'})`}>
        <div className="stack">
          <p className="small">Send a one-line note to {joinTarget?.team.ownerName}.</p>
          <TextField
            label="Seat request note"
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
      {toast ? <div className="toast" role="status" aria-live="polite">{toast}</div> : null}
    </div>
  )
}
