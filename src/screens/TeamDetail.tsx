import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Check, MessageSquare, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { TopBar } from '../components/TopBar'
import { Bench } from '../components/Bench'
import { EmptyState, Spinner } from '../components/EmptyState'
import { Sheet } from '../components/Sheet'
import { Button } from '../components/ui/button-clean'
import { IconButton } from '../components/ui/icon-button-clean'
import { TextField } from '../components/ui/text-field-clean'
import { Card, CardContent, CardHeader } from '../components/ui/card-clean'
import {
  decideTeamRequest,
  fetchTeamById,
  fetchTeamRequests,
  requestTeamSeat
} from '../lib/firestore'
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
