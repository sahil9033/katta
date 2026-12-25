import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BadgeCheck, Bookmark, Flag, MoreVertical, Share2 } from 'lucide-react'
import { DepartmentTag } from './DepartmentTag'
import { Sheet } from './Sheet'
import { formatShort, isUrgent, daysLeftLabel } from '../lib/date'
import type { Post } from '../data/types'

export function VerifiedTick({ name }: { name: string }) {
  return (
    <span className="row" style={{ gap: '0.25rem' }}>
      <BadgeCheck size={15} aria-hidden="true" style={{ color: 'var(--accent)' }} />
      <span className="visually-hidden">verified organiser</span>
      <span className="small" style={{ color: 'var(--muted)' }}>
        {name}
      </span>
    </span>
  )
}

interface PostCardProps {
  post: Post
  mainLabel?: string
  onMain?: () => void
  mainDisabled?: boolean
  saved?: boolean
  onSave?: () => void
  onShare?: () => void
  onReport?: () => void
}

/**
 * Large feed card. Poster first, then title, date and organiser.
 * Text posts show a large title instead of a poster.
 * Optional 3-dot menu for save / share / report without opening PostDetail.
 */
export function PostCard({
  post,
  mainLabel,
  onMain,
  mainDisabled,
  saved,
  onSave,
  onShare,
  onReport
}: PostCardProps) {
  const urgent = isUrgent(post.lastDate)
  const showEventDate = post.type === 'event' && post.eventDate
  const hasMenu = Boolean(onSave || onShare || onReport)
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <>
      <article className="card stack">
        <Link to={`/post/${post.id}`} style={{ color: 'inherit' }} className="stack">
          {post.posterUrl ? (
            <div style={{ position: 'relative' }}>
              <img className="poster" src={post.posterUrl} alt="" loading="lazy" />
              {hasMenu ? (
                <button
                  className="card-menu-btn"
                  style={{ position: 'absolute', top: '0.5rem', right: '0.5rem' }}
                  onClick={(e) => { e.preventDefault(); setMenuOpen(true) }}
                  aria-label="More options"
                >
                  <MoreVertical size={18} aria-hidden="true" />
                </button>
              ) : null}
            </div>
          ) : null}

          {!post.posterUrl ? (
            <div className="row between" style={{ alignItems: 'flex-start' }}>
              <h2 className="section-title" style={{ flex: 1 }}>{post.title}</h2>
              {hasMenu ? (
                <button
                  className="card-menu-btn"
                  onClick={(e) => { e.preventDefault(); setMenuOpen(true) }}
                  aria-label="More options"
                  style={{ marginTop: '0.125rem', marginLeft: 'var(--sp-1)' }}
                >
                  <MoreVertical size={18} aria-hidden="true" />
                </button>
              ) : null}
            </div>
          ) : (
            <p className="card-title">{post.title}</p>
          )}

          <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
            {showEventDate ? (
              <span className="small">{formatShort(post.eventDate)}</span>
            ) : null}
            {post.lastDate ? (
              <span
                className="small"
                style={{
                  color: urgent ? 'var(--urgent)' : 'var(--muted)',
                  fontWeight: urgent ? 600 : 400
                }}
              >
                {urgent ? daysLeftLabel(post.lastDate) : `Last date ${formatShort(post.lastDate)}`}
              </span>
            ) : null}
          </div>

          <div className="row between">
            <VerifiedTick name={post.organiserName} />
            {post.audience.all ? null : post.audience.departments.length ? (
              <span className="row" style={{ gap: '0.25rem' }}>
                {post.audience.departments.slice(0, 3).map((d) => (
                  <DepartmentTag key={d} id={d} small />
                ))}
              </span>
            ) : null}
          </div>
        </Link>

        {mainLabel && onMain ? (
          <button className="btn" onClick={onMain} disabled={mainDisabled}>
            {mainLabel}
          </button>
        ) : null}
      </article>

      {/* 3-dot overflow menu sheet */}
      {hasMenu ? (
        <Sheet
          open={menuOpen}
          onClose={() => setMenuOpen(false)}
          title={post.title.length > 48 ? post.title.slice(0, 48) + '…' : post.title}
        >
          <div className="list-group">
            {onSave ? (
              <button
                className="list-row"
                onClick={() => { onSave(); setMenuOpen(false) }}
              >
                <Bookmark
                  size={20}
                  aria-hidden="true"
                  fill={saved ? 'var(--accent)' : 'none'}
                  style={{ color: 'var(--accent)' }}
                />
                <span className="grow body">{saved ? 'Saved ✓' : 'Save'}</span>
              </button>
            ) : null}
            {onShare ? (
              <button
                className="list-row"
                onClick={() => { onShare(); setMenuOpen(false) }}
              >
                <Share2 size={20} aria-hidden="true" style={{ color: 'var(--accent)' }} />
                <span className="grow body">Share</span>
              </button>
            ) : null}
            {onReport ? (
              <button
                className="list-row"
                onClick={() => { onReport(); setMenuOpen(false) }}
              >
                <Flag size={20} aria-hidden="true" style={{ color: 'var(--danger)' }} />
                <span className="grow body" style={{ color: 'var(--danger)' }}>Report</span>
              </button>
            ) : null}
          </div>
        </Sheet>
      ) : null}
    </>
  )
}
