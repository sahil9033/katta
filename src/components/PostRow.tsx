import { Link } from 'react-router-dom'
import { Bookmark, ExternalLink, Flag, Heart, MessageCircle, Share2 } from 'lucide-react'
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
  return (
    <article className="feed-row">
      <div className="feed-row__meta">
        <Link to={`/user/${post.authorUid}`} className="feed-row__author">
          <Avatar name={post.authorName} dept={post.authorDept} />
          <div style={{ minWidth: 0 }}>
            <div className="row" style={{ gap: 6 }}>
              <span style={{ fontWeight: 600 }}>{post.authorName || 'Student'}</span>
              <DepartmentTag id={post.authorDept} />
            </div>
            <p className="small">
              {TYPE_LABEL[post.type]} · {formatShort(post.createdAt)}
              {post.audience === 'katta' ? ' · Katta only' : ''}
            </p>
          </div>
        </Link>

        {onReport ? (
          <button className="action-btn" onClick={onReport} aria-label="Report post">
            <Flag size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <Link to={`/post/${post.id}`} className="stack--1">
        {post.title ? (
          <h2 className="heading" style={{ fontSize: 17 }}>
            {post.title}
          </h2>
        ) : null}
        {post.text ? <p>{post.text}</p> : null}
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

      <div className="feed-row__actions">
        <button
          className="action-btn"
          aria-pressed={Boolean(liked)}
          onClick={onLike}
          aria-label="Like"
        >
          <Heart
            size={17}
            strokeWidth={2}
            fill={liked ? 'currentColor' : 'none'}
            aria-hidden="true"
          />
          <span>{post.likeCount}</span>
        </button>

        <Link to={`/post/${post.id}`} className="action-btn" aria-label="Replies">
          <MessageCircle size={17} strokeWidth={2} aria-hidden="true" />
          <span>{post.replyCount}</span>
        </Link>

        <button
          className="action-btn"
          aria-pressed={Boolean(saved)}
          onClick={onSave}
          aria-label="Save"
        >
          <Bookmark
            size={17}
            strokeWidth={2}
            fill={saved ? 'currentColor' : 'none'}
            aria-hidden="true"
          />
        </button>

        <button className="action-btn" onClick={onShare} aria-label="Share link">
          <Share2 size={17} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
    </article>
  )
}
