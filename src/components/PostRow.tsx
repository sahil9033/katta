import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Bookmark, Download, ExternalLink, Flag, Heart, MessageCircle, MoreHorizontal, Share2, Trash2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { Card, CardContent, CardFooter, CardHeader } from './ui/card-clean'
import { IconButton } from './ui/icon-button-clean'
import { Button } from './ui/button-clean'
import { Badge } from './ui/badge-clean'
import { DropdownMenu } from './ui/dropdown-menu-clean'
import { Avatar } from './Avatar'
import { DepartmentTag } from './DepartmentTag'
import { formatShort } from '../lib/date'
import { notesDownloadUrl } from '../lib/notesDownload'
import type { Post } from '../data/types'

interface PostRowProps {
  post: Post
  liked?: boolean
  saved?: boolean
  onLike?: () => void
  onSave?: () => void
  onShare?: () => void
  onReport?: () => void
  onDelete?: () => void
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
  onReport,
  onDelete
}: PostRowProps) {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const textRef = useRef<HTMLParagraphElement>(null)
  const [truncated, setTruncated] = useState(false)
  useEffect(() => {
    const element = textRef.current
    if (!element) return
    const measure = () => setTruncated(element.scrollHeight > element.clientHeight + 1)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    void document.fonts.ready.then(measure)
    return () => observer.disconnect()
  }, [post.text])
  const authorPhoto =
    post.authorPhotoUrl || (profile?.uid === post.authorUid ? profile.photoUrl : null)
  const downloadUrl = post.type === 'notes' ? notesDownloadUrl(post.link) : null
  const menuItems = [
    ...(onDelete
      ? [{ label: 'Delete post', icon: <Trash2 size={16} aria-hidden="true" />, danger: true, onSelect: onDelete }]
      : []),
    ...(onReport
      ? [{ label: 'Report post', icon: <Flag size={16} aria-hidden="true" />, onSelect: onReport }]
      : [])
  ]
  const moreMenu = menuItems.length > 0 ? (
    <DropdownMenu
      align="end"
      title="Post actions"
      items={menuItems}
      trigger={({ triggerProps }) => (
        <IconButton
          icon={<MoreHorizontal size={17} aria-hidden="true" />}
          label="More post actions"
          size="sm"
          {...triggerProps}
        />
      )}
    />
  ) : null

  return (
    <Card as="article" className="feed-post">
      <CardHeader
        icon={
          <Link to={`/user/${post.authorUid}`} aria-label={`Open ${post.authorName || 'student'} profile`}>
            <Avatar name={post.authorName} src={authorPhoto} dept={post.authorDept} />
          </Link>
        }
        title={<Link to={`/user/${post.authorUid}`}>{post.authorName || 'Student'}</Link>}
        description={
          <span className="feed-meta">
            <Badge tone="neutral">{TYPE_LABEL[post.type]}</Badge>
            <span>{formatShort(post.createdAt)}</span>
            {post.audience === 'katta' ? ' · Katta only' : ''}
            {post.authorDept ? <DepartmentTag id={post.authorDept} /> : null}
          </span>
        }
        action={moreMenu}
      />

      <CardContent>
        <Link to={`/post/${post.id}`} className="feed-body">
          {post.title ? <h3 className="feed-title">{post.title}</h3> : null}
          {post.text ? <p ref={textRef} className="feed-text">{post.text}</p> : null}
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
        {truncated ? <Link className="feed-read-more" to={`/post/${post.id}`}>Read more</Link> : null}

        {post.imageUrl ? (
          <Link to={`/post/${post.id}`}>
            <img className="post-image" src={post.imageUrl} alt={post.title ?? 'Post attachment'} loading="lazy" />
          </Link>
        ) : null}

        {post.link ? (
          <div className="feed-link-actions">
            <a href={post.link} target="_blank" rel="noopener noreferrer" className="feed-link">
              <ExternalLink size={15} aria-hidden="true" />
              {post.type === 'notes' ? 'View notes' : 'Open link'}
            </a>
            {downloadUrl ? (
              <a href={downloadUrl} target="_blank" rel="noopener noreferrer" className="feed-link">
                <Download size={15} aria-hidden="true" />
                Download
              </a>
            ) : null}
          </div>
        ) : null}
      </CardContent>

      <CardFooter className="feed-foot">
        <div className="post-actions">
          <Button
            variant="ghost"
            size="sm"
            icon={<Heart size={16} aria-hidden="true" />}
            aria-pressed={Boolean(liked)}
            onClick={onLike}
          >
            {post.likeCount || 'Like'}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            icon={<MessageCircle size={16} aria-hidden="true" />}
            onClick={() => navigate(`/post/${post.id}`)}
          >
            {post.replyCount || 'Comment'}
          </Button>
          <IconButton
            icon={<Share2 size={16} aria-hidden="true" />}
            label="Share post"
            size="sm"
            onClick={onShare}
          />
          <IconButton
            className="feed-save"
            icon={<Bookmark size={16} aria-hidden="true" />}
            label={saved ? 'Saved' : 'Save post'}
            pressed={Boolean(saved)}
            size="sm"
            onClick={onSave}
          />
        </div>
      </CardFooter>
    </Card>
  )
}
