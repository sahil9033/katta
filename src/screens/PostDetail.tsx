import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { TopBar } from '../components/TopBar'
import { PostRow } from '../components/PostRow'
import { Bench } from '../components/Bench'
import { EmptyState, Spinner } from '../components/EmptyState'
import {
  addReply,
  fetchPostById,
  fetchTeamById,
  markAcceptedReply,
  subscribeReplies,
  togglePostLike
} from '../lib/firestore'
import { formatShort } from '../lib/date'
import type { Post, Reply, Team } from '../data/types'

export function PostDetail() {
  const { id } = useParams<{ id: string }>()
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [post, setPost] = useState<Post | null>(null)
  const [team, setTeam] = useState<Team | null>(null)
  const [replies, setReplies] = useState<Reply[]>([])
  const [replyText, setReplyText] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!id) return
    let active = true
    ;(async () => {
      setLoading(true)
      const p = await fetchPostById(id)
      if (!active) return
      setPost(p)
      if (p?.teamId) {
        setTeam(await fetchTeamById(p.teamId))
      }
      setLoading(false)
    })()
    const unsub = subscribeReplies(id, setReplies)
    return () => {
      active = false
      unsub()
    }
  }, [id])

  const sendReply = async () => {
    if (!id || !profile || !replyText.trim()) return
    setBusy(true)
    try {
      await addReply(id, profile, replyText)
      setReplyText('')
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <Spinner />
  if (!post) return <EmptyState title="Post not found." actionLabel="Home" onAction={() => navigate('/')} />

  const isAuthor = profile?.uid === post.authorUid

  return (
    <div>
      <TopBar
        title={post.type === 'doubt' ? 'Doubt' : 'Post'}
        left={
          <button className="iconbtn" onClick={() => navigate(-1)} aria-label="Back">
            <ArrowLeft size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        }
      />

      <PostRow
        post={post}
        onLike={async () => {
          if (!profile) return
          const nowLiked = await togglePostLike(post.id, profile.uid)
          setPost((prev) =>
            prev ? { ...prev, likeCount: Math.max(0, prev.likeCount + (nowLiked ? 1 : -1)) } : prev
          )
        }}
      />

      {team ? (
        <div className="feed-row">
          <Bench seats={team.seats} />
          <Link to={`/teams/${team.id}`} className="btn btn--secondary btn--sm" style={{ alignSelf: 'flex-start' }}>
            Open team
          </Link>
        </div>
      ) : null}

      <div className="pad stack">
        <h2 className="heading" style={{ fontSize: 16 }}>
          Replies ({replies.length})
        </h2>

        <div className="row">
          <input
            className="field"
            placeholder="Write a reply…"
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void sendReply()}
          />
          <button className="btn" onClick={() => void sendReply()} disabled={busy || !replyText.trim()}>
            Reply
          </button>
        </div>

        {replies.length === 0 ? (
          <p className="small">No replies yet.</p>
        ) : (
          replies.map((r) => {
            const accepted = post.acceptedReplyId === r.id
            return (
              <div key={r.id} className="feed-row" style={{ paddingLeft: 0, paddingRight: 0 }}>
                <div className="row between">
                  <Link to={`/user/${r.authorUid}`} style={{ fontWeight: 700 }}>
                    {r.authorName} · {r.authorDept}
                  </Link>
                  <span className="small">{formatShort(r.createdAt)}</span>
                </div>
                <p>{r.text}</p>
                {accepted ? (
                  <p className="row small" style={{ color: 'var(--it)', fontWeight: 700 }}>
                    <CheckCircle2 size={15} strokeWidth={2} aria-hidden="true" />
                    <span>Accepted answer</span>
                  </p>
                ) : null}
                {post.type === 'doubt' && isAuthor ? (
                  <button
                    className="btn btn--secondary btn--sm"
                    style={{ alignSelf: 'flex-start' }}
                    onClick={async () => {
                      const next = accepted ? null : r.id
                      await markAcceptedReply(post.id, next)
                      setPost((prev) => (prev ? { ...prev, acceptedReplyId: next } : prev))
                    }}
                  >
                    {accepted ? 'Unmark accepted' : 'Mark as accepted answer'}
                  </button>
                ) : null}
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
