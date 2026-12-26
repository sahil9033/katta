import { Link, useNavigate } from 'react-router-dom'
import { Bookmark, ExternalLink, Flag } from 'lucide-react'
import { Card, CardContent, CardFooter, CardHeader } from './ui/card'
import { IconButton } from './ui/icon-button'
import { ReactionBar, type ReactionKey } from './ui/reaction-bar'
import { Avatar } from './Avatar'
import { DepartmentTag } from './DepartmentTag'
import { formatShort } from '../lib/date'
import type { Post } from '../data/types'

interface PostRowProps {
  post: Post
  liked?: boolean
  saved?: boolean
  onLike?: () => void
  onSave?: () => void
  onShare?: () => void
  onReport?: () => void
}

const TYPE_LABEL: Record<Post['type'], string> = {
  post: 'Post',
  doubt: 'Doubt',
  event: 'Event',
  team: 'Team',
  notes: 'Notes',
  notice: 'Notice'
}

export function PostRow({
  post,
  liked,
  saved,
  onLike,
  onSave,
  onShare,
  onReport
}: PostRowProps) {
  const navigate = useNavigate()

  const handleReact = (key: ReactionKey) => {
    if (key === 'like') onLike?.()
    else if (key === 'share') onShare?.()
    else if (key === 'comment') navigate(`/post/${post.id}`)
  }

  return (
    <Card as="article" className="feed-card">
      <CardHeader
        icon={
          <Link to={`/user/${post.authorUid}`} aria-label={`Open ${post.authorName || 'student'} profile`}>
            <Avatar name={post.authorName} dept={post.authorDept} />
          </Link>
        }
        title={<Link to={`/user/${post.authorUid}`}>{post.authorName || 'Student'}</Link>}
        description={
          <span className="feed-meta">
            {TYPE_LABEL[post.type]} · {formatShort(post.createdAt)}
            {post.audience === 'katta' ? ' · Katta only' : ''}
            {post.authorDept ? <DepartmentTag id={post.authorDept} /> : null}
          </span>
        }
        action={
          onReport ? (
            <IconButton icon={<Flag size={16} strokeWidth={2} />} label="Report post" size="sm" onClick={onReport} />
          ) : undefined
        }
      />

      <CardContent>
        <Link to={`/post/${post.id}`} className="feed-body">
          {post.title ? <h3 className="feed-title">{post.title}</h3> : null}
          {post.text ? <p className="feed-text">{post.text}</p> : null}
          {post.subject ? (
            <p className="small">
              Subject: {post.subject}
              {post.semester ? ` · Sem ${post.semester}` : ''}
            </p>
          ) : null}
          {post.eventDate || post.lastDate ? (
            <p className="small">
              {post.eventDate ? `Event: ${formatShort(post.eventDate)}` : ''}
              {post.eventDate && post.lastDate ? ' · ' : ''}
              {post.lastDate ? `Last date: ${formatShort(post.lastDate)}` : ''}
            </p>
          ) : null}
        </Link>

        {post.imageUrl ? (
          <Link to={`/post/${post.id}`}>
            <img className="post-image" src={post.imageUrl} alt={post.title ?? 'Post attachment'} loading="lazy" />
          </Link>
        ) : null}

        {post.link ? (
          <a
            href={post.link}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn--secondary btn--sm"
            style={{ alignSelf: 'flex-start' }}
          >
            <ExternalLink size={15} strokeWidth={2} aria-hidden="true" />
            <span>{post.type === 'notes' ? 'Open notes link' : 'Open link'}</span>
          </a>
        ) : null}
      </CardContent>

      <CardFooter className="feed-foot">
        <ReactionBar
          actions={['like', 'comment', 'share']}
          reactions={{
            like: { count: post.likeCount, active: Boolean(liked) },
            comment: { count: post.replyCount }
          }}
          onReact={handleReact}
        />
        <IconButton
          className="feed-save"
          icon={<Bookmark size={17} strokeWidth={2} />}
          label={saved ? 'Saved' : 'Save post'}
          pressed={Boolean(saved)}
          onClick={onSave}
        />
      </CardFooter>
    </Card>
  )
}
