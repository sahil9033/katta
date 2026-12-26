import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { TopBar } from '../components/TopBar'
import { EmptyState, Spinner } from '../components/EmptyState'
import { Button } from '../components/ui/button'
import { IconButton } from '../components/ui/icon-button'
import { Card, CardContent, CardFooter, CardHeader } from '../components/ui/card'
import { Badge } from '../components/ui/badge'
import { fetchModerationItems, moderatePost, resolveReport } from '../lib/firestore'
import type { Post, Report } from '../data/types'

export function Moderation() {
  const { isModerator } = useAuth()
  const navigate = useNavigate()
  const [pendingEvents, setPendingEvents] = useState<Post[]>([])
  const [flaggedPosts, setFlaggedPosts] = useState<Post[]>([])
  const [openReports, setOpenReports] = useState<Report[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    if (!isModerator) return
    setLoading(true)
    const data = await fetchModerationItems()
    setPendingEvents(data.pendingEvents)
    setFlaggedPosts(data.flaggedPosts)
    setOpenReports(data.openReports)
    setLoading(false)
  }, [isModerator])

  useEffect(() => {
    void load()
  }, [load])

  if (!isModerator) {
    return (
      <EmptyState
        title="Only department moderators can open this screen."
        actionLabel="Home"
        onAction={() => navigate('/')}
      />
    )
  }

  return (
    <div>
      <TopBar
        title="Moderation"
        left={
          <IconButton
            icon={<ArrowLeft size={20} strokeWidth={2} aria-hidden="true" />}
            label="Back"
            onClick={() => navigate(-1)}
          />
        }
      />

      {loading ? (
        <Spinner />
      ) : (
        <>
          <div className="pad">
            <h2 className="heading" style={{ fontSize: 17 }}>
              Pending events ({pendingEvents.length})
            </h2>
          </div>
          {pendingEvents.length === 0 ? (
            <p className="pad small">No pending events.</p>
          ) : (
            pendingEvents.map((ev) => (
              <Card key={ev.id} className="feed-card">
                <CardHeader
                  title={ev.title || 'Event'}
                  description={`By ${ev.authorName} (${ev.authorDept})`}
                  action={<Badge tone="warning">Pending</Badge>}
                />
                <CardContent>
                  <p>{ev.text}</p>
                </CardContent>
                <CardFooter className="feed-foot">
                  <Button
                    size="sm"
                    onClick={async () => {
                      await moderatePost(ev.id, 'live')
                      await load()
                    }}
                  >
                    Approve
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={async () => {
                      await moderatePost(ev.id, 'removed')
                      await load()
                    }}
                  >
                    Reject
                  </Button>
                </CardFooter>
              </Card>
            ))
          )}

          <div className="pad">
            <h2 className="heading" style={{ fontSize: 17 }}>
              Hidden / reported posts ({flaggedPosts.length})
            </h2>
          </div>
          {flaggedPosts.length === 0 ? (
            <p className="pad small">No hidden posts.</p>
          ) : (
            flaggedPosts.map((p) => (
              <Card key={p.id} className="feed-card">
                <CardHeader
                  title={p.title || p.text.slice(0, 60)}
                  description={`${p.reportCount} reports`}
                  action={<Badge tone="danger">Reported</Badge>}
                />
                <CardFooter className="feed-foot">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={async () => {
                      await moderatePost(p.id, 'live')
                      await load()
                    }}
                  >
                    Restore
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={async () => {
                      await moderatePost(p.id, 'removed')
                      await load()
                    }}
                  >
                    Remove
                  </Button>
                </CardFooter>
              </Card>
            ))
          )}

          <div className="pad">
            <h2 className="heading" style={{ fontSize: 17 }}>
              Open reports ({openReports.length})
            </h2>
          </div>
          {openReports.length === 0 ? (
            <p className="pad small">No open reports.</p>
          ) : (
            openReports.map((r) => (
              <Card key={r.id} className="feed-card">
                <CardHeader
                  title={`${r.targetType} · ${r.reason}`}
                  description={r.targetPath}
                  action={<Badge tone="info">Open</Badge>}
                />
                <CardFooter className="feed-foot">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={async () => {
                      await resolveReport(r.id)
                      await load()
                    }}
                  >
                    Mark resolved
                  </Button>
                </CardFooter>
              </Card>
            ))
          )}
        </>
      )}
    </div>
  )
}
