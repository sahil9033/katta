import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Check, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { EmptyState, Spinner } from '../components/EmptyState'
import {
  resolveReport,
  setPostStatus,
  setUserBlocked,
  subscribePendingPosts,
  subscribeReports
} from '../lib/firestore'
import { formatDate, timeAgo } from '../lib/date'
import type { Post, Report } from '../data/types'

export function Moderation() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [pending, setPending] = useState<Post[]>([])
  const [reports, setReports] = useState<Report[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!profile?.isModerator) return
    const unsubPending = subscribePendingPosts((list) => {
      setPending(list)
      setLoading(false)
    })
    const unsubReports = subscribeReports((list) => setReports(list))
    return () => {
      unsubPending()
      unsubReports()
    }
  }, [profile?.isModerator])

  if (!profile?.isModerator) {
    return (
      <div className="screen stack stack--3">
        <button className="iconbtn" onClick={() => navigate(-1)} aria-label="Back">
          <ArrowLeft size={22} aria-hidden="true" />
        </button>
        <p className="body">Only moderators can open this screen.</p>
        <Link to="/today" className="btn">
          Back to Today
        </Link>
      </div>
    )
  }

  return (
    <>
      <header className="topbar">
        <button className="iconbtn" onClick={() => navigate(-1)} aria-label="Back">
          <ArrowLeft size={22} aria-hidden="true" />
        </button>
        <h1 className="section-title">Moderation</h1>
        <span style={{ width: '2.75rem' }} />
      </header>

      <div className="screen" style={{ paddingTop: 0 }}>
        <div className="stack stack--3">
          <section>
            <p className="week-label">Pending queue</p>
            {loading ? (
              <Spinner />
            ) : pending.length === 0 ? (
              <EmptyState title="Queue is clear." />
            ) : (
              <div className="stack stack--3">
                {pending.map((post) => (
                  <div key={post.id} className="card stack">
                    <p className="card-title">{post.title}</p>
                    <p className="small">
                      {post.organiserName} · {timeAgo(post.createdAt)}
                    </p>
                    {post.body ? <p className="body">{post.body}</p> : null}
                    {post.posterUrl ? <img className="poster" src={post.posterUrl} alt="" /> : null}
                    <div className="row" style={{ gap: 'var(--sp-1)' }}>
                      <button
                        className="btn"
                        style={{ flex: 1 }}
                        onClick={() => setPostStatus(post.id, 'approved')}
                      >
                        <Check size={18} aria-hidden="true" /> Approve
                      </button>
                      <button
                        className="btn btn--outline"
                        style={{ flex: 1 }}
                        onClick={() => setPostStatus(post.id, 'rejected')}
                      >
                        <X size={18} aria-hidden="true" /> Reject
                      </button>
                    </div>
                    <button
                      className="btn btn--danger"
                      onClick={() => setUserBlocked(post.organiserId, true)}
                    >
                      Block this user
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section>
            <p className="week-label">Reports</p>
            {reports.length === 0 ? (
              <EmptyState title="No open reports." />
            ) : (
              <div className="list-group">
                {reports.map((report) => (
                  <div key={report.id} className="list-row" style={{ alignItems: 'flex-start' }}>
                    <span className="grow stack" style={{ gap: '0.125rem' }}>
                      <span className="body" style={{ fontWeight: 500 }}>
                        {report.reason}
                      </span>
                      <span className="small">
                        {report.targetType} · {formatDate(report.createdAt)}
                      </span>
                      <span className="row" style={{ gap: 'var(--sp-1)', marginTop: '0.25rem' }}>
                        <button
                          className="chip"
                          onClick={() => setPostStatus(report.targetId, 'removed')}
                        >
                          Remove post
                        </button>
                        <button className="chip" onClick={() => resolveReport(report.id)}>
                          Dismiss
                        </button>
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </>
  )
}
