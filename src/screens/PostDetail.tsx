import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { TopBar } from '../components/TopBar'
import { PostRow } from '../components/PostRow'
import { Bench } from '../components/Bench'
import { Avatar } from '../components/Avatar'
import { EmptyState, Spinner } from '../components/EmptyState'
import { Sheet } from '../components/Sheet'
import { IconButton } from '../components/ui/icon-button-clean'
import { Button } from '../components/ui/button-clean'
import { Card, CardContent, CardHeader } from '../components/ui/card-clean'
import { TextArea } from '../components/ui/text-area-clean'
import {
  addReply,
  deletePost,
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
  const { profile, isModerator } = useAuth()
  const navigate = useNavigate()
  const [post, setPost] = useState<Post | null>(null)
  const [team, setTeam] = useState<Team | null>(null)
  const [replies, setReplies] = useState<Reply[]>([])
  const [repliesLoading, setRepliesLoading] = useState(true)
  const [replyText, setReplyText] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [retry, setRetry] = useState(0)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [replyError, setReplyError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let active = true
    setReplies([])
    setRepliesLoading(true)
    ;(async () => {
      setLoading(true)
      setLoadError(null)
      try {
        const fetchedPost = await fetchPostById(id)
        const fetchedTeam = fetchedPost?.teamId ? await fetchTeamById(fetchedPost.teamId) : null
        if (!active) return
        setPost(fetchedPost)
        setTeam(fetchedTeam)
      } catch (err) {
        if (!active) return
        console.error('[Katta] Post load failed:', err)
        setLoadError(err instanceof Error ? err.message : 'Could not load this post.')
      } finally {
        if (active) setLoading(false)
      }
    })()
    const unsub = subscribeReplies(id, (nextReplies) => {
      setReplies(nextReplies)
      setRepliesLoading(false)
    })
    return () => {
      active = false
      unsub()
    }
  }, [id, retry])

  const sendReply = async () => {
    if (!id || !profile || !replyText.trim()) return
    setBusy(true)
    setReplyError(null)
    try {
      await addReply(id, profile, replyText)
      setReplyText('')
    } catch (err) {
      console.error('[Katta] Reply send failed:', err)
      setReplyError(err instanceof Error ? err.message : 'Could not send your reply.')
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <Spinner />
  if (loadError) {
    return (
      <EmptyState
        title={loadError}
        actionLabel="Retry"
        onAction={() => setRetry((value) => value + 1)}
      />
    )
  }
  if (!post) return <EmptyState title="Post not found." actionLabel="Home" onAction={() => navigate('/')} />

  const isAuthor = profile?.uid === post.authorUid

  const handleDelete = async () => {
    if (!post || deleteBusy) return
    setDeleteBusy(true)
    try {
      await deletePost(post.id)
      navigate('/', { replace: true })
    } catch (err) {
      setReplyError(err instanceof Error ? err.message : 'Could not delete post.')
      setConfirmDelete(false)
    } finally {
      setDeleteBusy(false)
    }
  }

  return (
    <div>
      <TopBar
        title={post.type === 'doubt' ? 'Doubt' : 'Post'}
        left={
          <IconButton
            icon={<ArrowLeft size={20} strokeWidth={2} aria-hidden="true" />}
            label="Back"
            onClick={() => navigate(-1)}
          />
        }
      />

      <div className="feed-list">
        <PostRow
          post={post}
          onLike={async () => {
            if (!profile) return
            const nowLiked = await togglePostLike(post.id, profile.uid)
            setPost((prev) =>
              prev ? { ...prev, likeCount: Math.max(0, prev.likeCount + (nowLiked ? 1 : -1)) } : prev
            )
          }}
          onDelete={isAuthor || isModerator ? () => setConfirmDelete(true) : undefined}
        />
      </div>

      <Sheet open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete post">
        <div className="stack">
          <p className="small">Delete this post permanently? This cannot be undone.</p>
          <div className="row">
            <Button variant="secondary" onClick={() => setConfirmDelete(false)} disabled={deleteBusy}>
              Cancel
            </Button>
            <Button variant="destructive" loading={deleteBusy} onClick={() => void handleDelete()}>
              Delete post
            </Button>
          </div>
        </div>
      </Sheet>

      {team ? (
        <div className="feed-list">
          <Card>
            <CardContent>
              <Bench seats={team.seats} />
              <Link to={`/teams/${team.id}`} className="link-action">
                Open team
              </Link>
            </CardContent>
          </Card>
        </div>
      ) : null}

      <div className="pad stack">
        <h2 className="heading" style={{ fontSize: 16 }}>
          Replies ({replies.length})
        </h2>

        <div className="row">
          <div className="grow">
            <TextArea
              placeholder="Write a reply…"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void sendReply()}
              minRows={1}
              maxRows={4}
            />
          </div>
          <Button onClick={() => void sendReply()} disabled={busy || !replyText.trim()}>
            Reply
          </Button>
        </div>
        {replyError ? <p className="error-text">{replyError}</p> : null}

        {repliesLoading ? (
          <Spinner label="Loading replies…" />
        ) : replies.length === 0 ? (
          <p className="small">No replies yet.</p>
        ) : (
          replies.map((r) => {
            const accepted = post.acceptedReplyId === r.id
            return (
              <Card as="article" key={r.id}>
                <CardHeader
                  icon={<Avatar name={r.authorName} dept={r.authorDept} />}
                  title={
                    <Link to={`/user/${r.authorUid}`}>
                      {r.authorName} · {r.authorDept}
                    </Link>
                  }
                  description={formatShort(r.createdAt)}
                />
                <CardContent>
                  <p>{r.text}</p>
                  {accepted ? (
                    <p className="row small" style={{ color: 'var(--strong)', fontWeight: 600 }}>
                      <CheckCircle2 size={15} strokeWidth={2} aria-hidden="true" />
                      <span>Accepted answer</span>
                    </p>
                  ) : null}
                  {post.type === 'doubt' && isAuthor ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      style={{ alignSelf: 'flex-start' }}
                      onClick={async () => {
                        const next = accepted ? null : r.id
                        await markAcceptedReply(post.id, next)
                        setPost((prev) => (prev ? { ...prev, acceptedReplyId: next } : prev))
                      }}
                    >
                      {accepted ? 'Unmark accepted' : 'Mark as accepted answer'}
                    </Button>
                  ) : null}
                </CardContent>
              </Card>
            )
          })
        )}
      </div>
    </div>
  )
}
