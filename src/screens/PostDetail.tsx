import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  CornerDownRight,
  Flag,
  Link as LinkIcon,
  MapPin,
  MessageCircle,
  Share2,
  ThumbsUp,
  Users,
  BellRing
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { Sheet } from '../components/Sheet'
import { Spinner } from '../components/EmptyState'
import { VerifiedTick } from '../components/PostCard'
import { DepartmentTag } from '../components/DepartmentTag'
import { Avatar } from '../components/Avatar'
import {
  addComment,
  fetchComments,
  getGoingCount,
  getHelpfulCount,
  getPollVote,
  getPost,
  getSavedIds,
  isGoing,
  isHelpful,
  reportContent,
  setAcceptedAnswer,
  setGoing,
  setHelpful,
  setPollVote,
  toggleSaved
} from '../lib/db'
import { daysLeftLabel, formatDate, formatShort, isUrgent, timeAgo } from '../lib/date'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import type { Comment, Post } from '../data/types'

const REPORT_REASONS = ['Spam', 'Not relevant', 'Offensive', 'Fake information', 'Other']

export function PostDetail() {
  const { id } = useParams<{ id: string }>()
  const { profile } = useAuth()
  const navigate = useNavigate()
  const { isIOS, installed } = useInstallPrompt()

  const [post, setPost] = useState<Post | null>(null)
  const [loading, setLoading] = useState(true)
  const [going, setGoingState] = useState(false)
  const [goingCount, setGoingCount] = useState(0)
  const [saved, setSaved] = useState(false)
  const [reminded, setReminded] = useState(false)
  const [helpfulOn, setHelpfulOn] = useState(false)
  const [helpfulCount, setHelpfulCount] = useState(0)
  const [pollVote, setPollVoteState] = useState<string | null>(null)
  const [comments, setComments] = useState<Comment[]>([])
  const [replyText, setReplyText] = useState('')
  const [replyTo, setReplyTo] = useState<Comment | null>(null)
  const [replying, setReplying] = useState(false)
  const [sheet, setSheet] = useState<'report' | 'ios-notify' | 'report-comment' | null>(null)
  const [reportCommentId, setReportCommentId] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    ;(async () => {
      if (!id) return
      setLoading(true)
      const found = await getPost(id)
      if (!active) return
      setPost(found)
      setLoading(false)
      if (!found) return
      const [goingTotal, helpfulTotal, list] = await Promise.all([
        getGoingCount(id),
        getHelpfulCount(id),
        fetchComments(id)
      ])
      if (!active) return
      setGoingCount(goingTotal)
      setHelpfulCount(helpfulTotal)
      setComments(list)
      if (profile) {
        const [isG, isSaved, isH, vote] = await Promise.all([
          isGoing(id, profile.uid),
          getSavedIds(profile.uid).then((s) => s.includes(id)),
          isHelpful(id, profile.uid),
          found.poll ? getPollVote(id, profile.uid) : Promise.resolve(null)
        ])
        if (!active) return
        setGoingState(isG)
        setSaved(isSaved)
        setHelpfulOn(isH)
        setPollVoteState(vote)
      }
    })()
    return () => {
      active = false
    }
  }, [id, profile])

  if (loading) return <Spinner label="Loading post…" />

  if (!post) {
    return (
      <div className="screen stack stack--3">
        <button className="iconbtn" onClick={() => navigate(-1)} aria-label="Back">
          <ArrowLeft size={22} aria-hidden="true" />
        </button>
        <p className="body">This post was removed.</p>
      </div>
    )
  }

  if (post.status === 'removed' || post.status === 'rejected') {
    return (
      <div className="screen stack stack--3">
        <button className="iconbtn" onClick={() => navigate(-1)} aria-label="Back">
          <ArrowLeft size={22} aria-hidden="true" />
        </button>
        <p className="body">This post was removed.</p>
      </div>
    )
  }

  const urgent = isUrgent(post.lastDate)
  const isAsker = Boolean(profile) && !post.masked && post.organiserId === profile?.uid
  const isEvent = post.type === 'event'
  const topLevel = comments.filter((c) => !c.parentId)
  const repliesOf = (parentId: string) => comments.filter((c) => c.parentId === parentId)
  const pollTotal = post.poll ? post.poll.options.reduce((sum, o) => sum + o.votes, 0) : 0

  const share = async () => {
    const url = window.location.href
    if (navigator.share) {
      try {
        await navigator.share({ title: post.title, url })
      } catch {
        /* user cancelled */
      }
    } else {
      await navigator.clipboard.writeText(url)
      setToast('Link copied')
    }
  }

  const toggleSave = async () => {
    if (!profile || !id) return
    await toggleSaved(profile.uid, id, !saved)
    setSaved((v) => !v)
  }

  const toggleGoing = async () => {
    if (!profile || !id) return
    await setGoing(id, profile.uid, !going)
    setGoingState((v) => !v)
    setGoingCount((c) => Math.max(0, c + (going ? -1 : 1)))
  }

  const toggleHelpful = async () => {
    if (!profile || !id) return
    await setHelpful(id, profile.uid, !helpfulOn)
    setHelpfulOn((v) => !v)
    setHelpfulCount((c) => Math.max(0, c + (helpfulOn ? -1 : 1)))
  }

  const votePoll = async (optionId: string) => {
    if (!profile || !id || !post || !post.poll || pollVote === optionId) return
    const previous = pollVote
    await setPollVote(id, optionId, profile.uid)
    setPollVoteState(optionId)
    setPost({
      ...post,
      poll: {
        ...post.poll,
        options: post.poll.options.map((o) => {
          let votes = o.votes
          if (o.id === previous) votes = Math.max(0, votes - 1)
          if (o.id === optionId) votes += 1
          return { ...o, votes }
        })
      }
    })
  }

  const remind = async () => {
    if (isIOS && !installed) {
      setSheet('ios-notify')
      return
    }
    if ('Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission()
    }
    setReminded(true)
  }

  const sendReply = async () => {
    if (!profile || !id || !replyText.trim()) return
    setReplying(true)
    try {
      await addComment(id, { uid: profile.uid, name: profile.name }, replyText, replyTo?.id ?? null)
      setComments(await fetchComments(id))
      setReplyText('')
      setReplyTo(null)
    } finally {
      setReplying(false)
    }
  }

  const accept = async (comment: Comment) => {
    if (!id) return
    const next = post.acceptedCommentId === comment.id ? null : comment.id
    await setAcceptedAnswer(id, next)
    setPost({ ...post, acceptedCommentId: next })
    setComments(await fetchComments(id))
    setToast(next ? 'Marked as the accepted answer.' : 'Acceptance removed.')
  }

  const report = async (reason: string) => {
    if (!profile) return
    const targetType = sheet === 'report-comment' ? 'comment' : 'post'
    const targetId = sheet === 'report-comment' ? reportCommentId ?? '' : id ?? ''
    await reportContent(targetType, targetId, reason, profile.uid)
    setSheet(null)
    setReportCommentId(null)
    setToast('Reported. A moderator will review it.')
  }

  const renderComment = (comment: Comment, nested = false) => {
    const isAccepted = post.acceptedCommentId === comment.id
    return (
      <div key={comment.id} className="stack" style={{ marginLeft: nested ? 'var(--sp-3)' : 0 }}>
        <div className="row" style={{ alignItems: 'flex-start', gap: '0.5rem' }}>
          <Avatar name={comment.authorName} />
          <div className="grow stack stack--1">
            <span className="row" style={{ gap: '0.375rem' }}>
              <span className="small" style={{ fontWeight: 600, color: 'var(--text)' }}>
                {comment.authorName || 'Student'}
              </span>
              <span className="caption">{timeAgo(comment.createdAt)}</span>
              {isAccepted ? (
                <span className="row caption" style={{ gap: '0.2rem', color: 'var(--success)', fontWeight: 700 }}>
                  <CheckCircle2 size={13} aria-hidden="true" /> Accepted
                </span>
              ) : null}
            </span>
            <p className="body" style={{ whiteSpace: 'pre-wrap' }}>{comment.body}</p>
            <div className="row" style={{ gap: '0.75rem' }}>
              <button
                className="btn btn--ghost btn--sm"
                onClick={() => {
                  setReplyTo(comment)
                  setReplyText('')
                }}
              >
                Reply
              </button>
              {isAsker && !nested ? (
                <button className="btn btn--ghost btn--sm" onClick={() => void accept(comment)}>
                  {isAccepted ? 'Unaccept' : 'Accept answer'}
                </button>
              ) : null}
              {profile && comment.authorUid !== profile.uid ? (
                <button
                  className="btn btn--ghost btn--sm"
                  onClick={() => {
                    setReportCommentId(comment.id)
                    setSheet('report-comment')
                  }}
                >
                  Report
                </button>
              ) : null}
            </div>
          </div>
        </div>
        {repliesOf(comment.id).map((child) => renderComment(child, true))}
      </div>
    )
  }

  const acceptedComment = post.acceptedCommentId
    ? comments.find((c) => c.id === post.acceptedCommentId)
    : null

  return (
    <>
      <header className="topbar">
        <button className="iconbtn" onClick={() => navigate(-1)} aria-label="Back">
          <ArrowLeft size={22} aria-hidden="true" />
        </button>
        <div className="row">
          <button className="iconbtn" onClick={toggleSave} aria-label={saved ? 'Remove from saved' : 'Save'}>
            <Bookmark size={22} fill={saved ? 'var(--accent)' : 'none'} aria-hidden="true" />
          </button>
          <button className="iconbtn" onClick={share} aria-label="Share">
            <Share2 size={22} aria-hidden="true" />
          </button>
          <button className="iconbtn" onClick={() => setSheet('report')} aria-label="Report">
            <Flag size={22} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="screen" style={{ paddingTop: 0, paddingBottom: isEvent ? '9rem' : '5.5rem' }}>
        <div className="stack stack--3">
          {post.posterUrl ? <img className="poster" src={post.posterUrl} alt="" /> : null}

          <div className="stack">
            <h1 className={post.posterUrl ? 'section-title' : 'large-title'}>{post.title}</h1>
            <VerifiedTick name={post.organiserName} />
            <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
              {post.masked ? <span className="chip">Asked anonymously</span> : null}
              {post.audience.all ? (
                <span className="chip">All college</span>
              ) : (
                post.audience.departments.map((d) => <DepartmentTag key={d} id={d} />)
              )}
              {!post.audience.all &&
                post.audience.years.map((y) => (
                  <span className="chip" key={y}>
                    {y}
                  </span>
                ))}
            </div>
          </div>

          {post.body ? <p className="body" style={{ whiteSpace: 'pre-wrap' }}>{post.body}</p> : null}

          {post.team ? (
            <div className="card stack" style={{ border: '1px solid var(--line)' }}>
              <div className="row between">
                <span className="small">Looking for</span>
                <span className="body">{post.team.slots} {post.team.slots === 1 ? 'teammate' : 'teammates'}</span>
              </div>
              {post.team.skills.length ? (
                <div className="row wrap" style={{ gap: '0.375rem' }}>
                  {post.team.skills.map((s) => (
                    <span key={s} className="chip">{s}</span>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          {post.poll && post.poll.options.length ? (
            <div className="card stack stack--2" style={{ border: '1px solid var(--line)' }}>
              <p className="body" style={{ fontWeight: 600 }}>{post.poll.question}</p>
              {post.poll.options.map((o) => {
                const chosen = pollVote === o.id
                const pct = pollTotal > 0 ? Math.round((o.votes / pollTotal) * 100) : 0
                return (
                  <button
                    key={o.id}
                    className="list-row"
                    aria-pressed={chosen}
                    disabled={!profile}
                    onClick={() => void votePoll(o.id)}
                    style={{
                      position: 'relative',
                      overflow: 'hidden',
                      borderRadius: 'var(--radius-field)',
                      border: chosen ? '2px solid var(--accent)' : '1px solid var(--line)'
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        left: 0,
                        top: 0,
                        bottom: 0,
                        width: `${pct}%`,
                        background: 'color-mix(in srgb, var(--accent) 12%, transparent)'
                      }}
                    />
                    <span
                      className="grow body"
                      style={{ position: 'relative', fontWeight: chosen ? 600 : 400 }}
                    >
                      {o.text}
                    </span>
                    <span className="small" style={{ position: 'relative' }}>{pct}%</span>
                  </button>
                )
              })}
              <p className="caption">
                {pollTotal} {pollTotal === 1 ? 'vote' : 'votes'}
                {pollVote ? ' · tap another option to change' : ''}
              </p>
            </div>
          ) : null}

          <div className="card stack" style={{ border: '1px solid var(--line)' }}>
            {post.eventDate ? (
              <div className="row between">
                <span className="small row" style={{ gap: '0.375rem' }}>
                  <MapPin size={15} aria-hidden="true" /> Event date
                </span>
                <span className="body">{formatDate(post.eventDate)}</span>
              </div>
            ) : null}
            {post.lastDate ? (
              <div className="row between">
                <span className="small">Last date</span>
                <span className="body" style={{ color: urgent ? 'var(--urgent)' : 'var(--text)', fontWeight: urgent ? 600 : 400 }}>
                  {formatShort(post.lastDate)} · {daysLeftLabel(post.lastDate)}
                </span>
              </div>
            ) : null}
            {goingCount > 0 ? (
              <div className="row between">
                <span className="small row" style={{ gap: '0.375rem' }}>
                  <Users size={15} aria-hidden="true" /> Going
                </span>
                <span className="body">{goingCount}</span>
              </div>
            ) : null}
          </div>

          {post.link ? (
            <a className="btn btn--outline" href={post.link} target="_blank" rel="noreferrer noopener">
              <LinkIcon size={18} aria-hidden="true" /> Register link
            </a>
          ) : null}

          {/* Helpful */}
          <button
            className={helpfulOn ? 'btn btn--tinted' : 'btn btn--outline'}
            onClick={() => void toggleHelpful()}
            disabled={!profile}
          >
            <ThumbsUp size={18} fill={helpfulOn ? 'currentColor' : 'none'} aria-hidden="true" />
            {helpfulOn ? 'Helpful ✓' : 'Helpful'}
            {helpfulCount > 0 ? ` · ${helpfulCount}` : ''}
          </button>

          {/* Accepted answer, shown first on an Ask */}
          {acceptedComment ? (
            <section className="stack stack--1">
              <p className="section-header">Accepted answer</p>
              <div className="card" style={{ border: '1px solid var(--success)' }}>
                {renderComment(acceptedComment)}
              </div>
            </section>
          ) : null}

          {/* Replies */}
          <section className="stack stack--2">
            <p className="section-header">
              {comments.length === 0
                ? 'No replies yet'
                : `${comments.length} ${comments.length === 1 ? 'reply' : 'replies'}`}
            </p>
            {topLevel.map((c) => renderComment(c))}
          </section>

          {/* Reply composer */}
          {profile ? (
            <div className="stack">
              {replyTo ? (
                <p className="small row" style={{ gap: '0.375rem' }}>
                  <CornerDownRight size={14} aria-hidden="true" /> Replying to {replyTo.authorName || 'Student'}
                  <button className="btn btn--ghost btn--sm" onClick={() => setReplyTo(null)}>
                    Cancel
                  </button>
                </p>
              ) : null}
              <textarea
                className="field"
                style={{ paddingTop: 'var(--sp-1)', minHeight: '3.5rem' }}
                placeholder="Write a reply"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                aria-label="Write a reply"
              />
              <button className="btn" onClick={() => void sendReply()} disabled={replying || !replyText.trim()}>
                <MessageCircle size={18} aria-hidden="true" />
                {replying ? 'Sending…' : 'Reply'}
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {/* Event actions stay at the bottom (events only) */}
      {isEvent ? (
        <div
          style={{
            position: 'fixed',
            left: 0,
            right: 0,
            bottom: 0,
            maxWidth: 640,
            margin: '0 auto',
            padding: 'var(--sp-2) var(--margin) calc(env(safe-area-inset-bottom) + var(--sp-2))',
            background: 'color-mix(in srgb, var(--bg) 85%, transparent)',
            backdropFilter: 'var(--bar-blur)',
            WebkitBackdropFilter: 'var(--bar-blur)'
          }}
        >
          <div className="row" style={{ gap: 'var(--sp-1)' }}>
            <button className="btn" onClick={() => void toggleGoing()} style={{ flex: 2 }}>
              {going ? 'Going ✓' : 'I’m going'}
            </button>
            <button
              className="btn btn--outline"
              onClick={() => void remind()}
              style={{ flex: 2, color: reminded ? 'var(--accent)' : undefined }}
            >
              {reminded ? (
                <>
                  <BellRing size={18} aria-hidden="true" /> Reminder set ✓
                </>
              ) : (
                'Remind me'
              )}
            </button>
          </div>
        </div>
      ) : null}

      {toast ? (
        <div
          role="status"
          className="notice"
          style={{
            position: 'fixed',
            left: 'var(--margin)',
            right: 'var(--margin)',
            bottom: '5.5rem',
            maxWidth: 600,
            margin: '0 auto',
            zIndex: 60
          }}
        >
          {toast}
        </div>
      ) : null}

      <Sheet open={sheet === 'report' || sheet === 'report-comment'} onClose={() => { setSheet(null); setReportCommentId(null) }} title="Report this">
        <div className="stack">
          {REPORT_REASONS.map((reason) => (
            <button key={reason} className="list-row" style={{ borderRadius: 'var(--radius-field)' }} onClick={() => void report(reason)}>
              {reason}
            </button>
          ))}
        </div>
      </Sheet>

      <Sheet open={sheet === 'ios-notify'} onClose={() => setSheet(null)} title="Reminders on iPhone">
        <p className="body">
          iPhone sends web notifications only after you add Katta to the Home Screen (iOS 16.4 or
          later). Tap Share, then “Add to Home Screen”, then turn on reminders.
        </p>
        <button className="btn" style={{ marginTop: 'var(--sp-2)' }} onClick={() => setSheet(null)}>
          Got it
        </button>
      </Sheet>
    </>
  )
}
