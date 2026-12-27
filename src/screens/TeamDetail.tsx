import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Check, ExternalLink, MessageSquare, Share2, Trash2, UserCheck, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { TopBar } from '../components/TopBar'
import { Bench } from '../components/Bench'
import { EmptyState, Spinner } from '../components/EmptyState'
import { Sheet } from '../components/Sheet'
import { Button } from '../components/ui/button-clean'
import { IconButton } from '../components/ui/icon-button-clean'
import { TextField } from '../components/ui/text-field-clean'
import { Card, CardContent, CardHeader } from '../components/ui/card-clean'
import { SegmentedControl } from '../components/ui/segmented-control-clean'
import { Checkbox } from '../components/ui/checkbox-clean'
import {
  decideTeamRequest,
  fetchTeamById,
  fetchTeamRequests,
  requestTeamSeat
} from '../lib/firestore'
import {
  fetchTeamSpaceData,
  removeTeamMember,
  saveTeamLinks,
  saveTeamTasks,
  transferTeamOwner,
  type TeamLinkItem,
  type TeamTaskItem
} from '../lib/teamSpace'
import { formatShort } from '../lib/date'
import type { Team, TeamRequest, TeamSeat } from '../data/types'

export function TeamDetail({ teamId }: { teamId: string }) {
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
  const [spaceTab, setSpaceTab] = useState<'chat' | 'links' | 'tasks' | 'members'>('chat')
  const [links, setLinks] = useState<TeamLinkItem[]>([])
  const [tasks, setTasks] = useState<TeamTaskItem[]>([])
  const [linkTitle, setLinkTitle] = useState('')
  const [linkUrl, setLinkUrl] = useState('')
  const [taskText, setTaskText] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const nextTeam = await fetchTeamById(teamId)
      const [nextRequests, spaceData] = await Promise.all([
        nextTeam && profile && nextTeam.ownerUid === profile.uid
          ? fetchTeamRequests(teamId)
          : Promise.resolve([]),
        nextTeam && profile && nextTeam.memberUids.includes(profile.uid)
          ? fetchTeamSpaceData(teamId)
          : Promise.resolve({ links: [], tasks: [] })
      ])
      setTeam(nextTeam)
      setRequests(nextRequests)
      setLinks(spaceData.links)
      setTasks(spaceData.tasks)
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

          <div className="row wrap" style={{ gap: 10 }}>
            <Button
              variant="secondary"
              size="sm"
              icon={<Share2 size={15} strokeWidth={2} aria-hidden="true" />}
              onClick={() => {
                const url = `${window.location.origin}/teams/${team.id}`
                const msg = `${team.title} — ${team.openCount} open seat${team.openCount === 1 ? '' : 's'} on Katta: ${url}`
                window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener')
              }}
            >
              Share to WhatsApp
            </Button>
          </div>
        </CardContent>
      </Card>

      {isMember ? (
        <Card className="team-detail-card">
          <CardHeader title="Private team space" titleAs="h2" />
          <CardContent>
            <SegmentedControl<'chat' | 'links' | 'tasks' | 'members'>
              aria-label="Team space sections"
              options={[
                { value: 'chat', label: 'Chat' },
                { value: 'links', label: `Links (${links.length})` },
                { value: 'tasks', label: `Tasks (${tasks.length})` },
                { value: 'members', label: `Members (${team.memberUids.length})` }
              ]}
              value={spaceTab}
              onChange={setSpaceTab}
              variant="underline"
              kind="tabs"
            />

            {spaceTab === 'chat' && team.chatId ? (
              <div style={{ marginTop: 12 }}>
                <Link to={`/chats/${team.chatId}`}>
                  <Button icon={<MessageSquare size={16} aria-hidden="true" />}>
                    Open team chat
                  </Button>
                </Link>
              </div>
            ) : spaceTab === 'links' ? (
              <div className="stack" style={{ marginTop: 12 }}>
                <div className="row wrap" style={{ gap: 8 }}>
                  <TextField id="tl-title" label="Label" placeholder="GitHub / Figma" value={linkTitle} onChange={(e) => setLinkTitle(e.target.value)} />
                  <TextField id="tl-url" label="URL" placeholder="https://…" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} />
                  <Button
                    size="sm"
                    onClick={async () => {
                      if (!profile || !linkTitle.trim() || !linkUrl.trim()) return
                      const next = [...links, { id: String(Date.now()), title: linkTitle.trim(), url: linkUrl.trim(), addedBy: profile.name }]
                      await saveTeamLinks(team.id, next)
                      setLinks(next)
                      setLinkTitle('')
                      setLinkUrl('')
                    }}
                  >
                    Add link
                  </Button>
                </div>
                {links.map((l) => (
                  <div key={l.id} className="row between">
                    <a href={l.url} target="_blank" rel="noreferrer" className="feed-link">
                      <ExternalLink size={14} aria-hidden="true" /> {l.title}
                    </a>
                    <span className="small">by {l.addedBy}</span>
                  </div>
                ))}
              </div>
            ) : spaceTab === 'tasks' ? (
              <div className="stack" style={{ marginTop: 12 }}>
                <div className="row" style={{ gap: 8 }}>
                  <div className="grow">
                    <TextField id="tt-text" label="Task" placeholder="Add a team task…" value={taskText} onChange={(e) => setTaskText(e.target.value)} />
                  </div>
                  <Button
                    size="sm"
                    onClick={async () => {
                      if (!profile || !taskText.trim()) return
                      const next = [...tasks, { id: String(Date.now()), text: taskText.trim(), done: false, addedBy: profile.name }]
                      await saveTeamTasks(team.id, next)
                      setTasks(next)
                      setTaskText('')
                    }}
                  >
                    Add
                  </Button>
                </div>
                {tasks.map((tk) => (
                  <Checkbox
                    key={tk.id}
                    checked={tk.done}
                    onChange={async () => {
                      const next = tasks.map((x) => (x.id === tk.id ? { ...x, done: !x.done } : x))
                      await saveTeamTasks(team.id, next)
                      setTasks(next)
                    }}
                    label={tk.text}
                  />
                ))}
              </div>
            ) : (
              <div className="stack" style={{ marginTop: 12 }}>
                {team.seats
                  .filter((s) => s.uid)
                  .map((s) => (
                    <div key={s.uid} className="row between">
                      <div>
                        <p style={{ fontWeight: 600 }}>{s.name || 'Member'}</p>
                        <p className="small">{s.role} · {s.dept ?? ''}</p>
                      </div>
                      {isOwner && s.uid && s.uid !== team.ownerUid ? (
                        <div className="row" style={{ gap: 6 }}>
                          <IconButton
                            icon={<UserCheck size={15} aria-hidden="true" />}
                            label="Make team owner"
                            size="sm"
                            onClick={async () => {
                              await transferTeamOwner(team.id, s.uid!, s.name || 'Member', s.dept || '')
                              await load()
                            }}
                          />
                          <IconButton
                            icon={<Trash2 size={15} aria-hidden="true" />}
                            label="Remove member"
                            size="sm"
                            onClick={async () => {
                              await removeTeamMember(team.id, s.uid!, team.seats, team.chatId)
                              await load()
                            }}
                          />
                        </div>
                      ) : null}
                    </div>
                  ))}
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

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
