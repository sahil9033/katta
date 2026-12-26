import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { TopBar } from '../components/TopBar'
import { EmptyState, Spinner } from '../components/EmptyState'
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
          <button className="iconbtn" onClick={() => navigate(-1)} aria-label="Back">
            <ArrowLeft size={20} strokeWidth={2} aria-hidden="true" />
          </button>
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
              <div key={ev.id} className="feed-row">
                <p style={{ fontWeight: 700 }}>{ev.title || 'Event'}</p>
                <p>{ev.text}</p>
                <p className="small">By {ev.authorName} ({ev.authorDept})</p>
                <div className="row">
                  <button
                    className="btn btn--sm"
                    onClick={async () => {
                      await moderatePost(ev.id, 'live')
                      await load()
                    }}
                  >
                    Approve
                  </button>
                  <button
                    className="btn btn--danger btn--sm"
                    onClick={async () => {
                      await moderatePost(ev.id, 'removed')
                      await load()
                    }}
                  >
                    Reject
                  </button>
                </div>
              </div>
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
              <div key={p.id} className="feed-row">
                <p style={{ fontWeight: 700 }}>{p.title || p.text.slice(0, 60)}</p>
                <p className="small">{p.reportCount} reports</p>
                <div className="row">
                  <button
                    className="btn btn--secondary btn--sm"
                    onClick={async () => {
                      await moderatePost(p.id, 'live')
                      await load()
                    }}
                  >
                    Restore
                  </button>
                  <button
                    className="btn btn--danger btn--sm"
                    onClick={async () => {
                      await moderatePost(p.id, 'removed')
                      await load()
                    }}
                  >
                    Remove
                  </button>
                </div>
              </div>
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
              <div key={r.id} className="feed-row">
                <p style={{ fontWeight: 700 }}>
                  {r.targetType} · {r.reason}
                </p>
                <p className="small">{r.targetPath}</p>
                <button
                  className="btn btn--secondary btn--sm"
                  style={{ alignSelf: 'flex-start' }}
                  onClick={async () => {
                    await resolveReport(r.id)
                    await load()
                  }}
                >
                  Mark resolved
                </button>
              </div>
            ))
          )}
        </>
      )}
    </div>
  )
}
