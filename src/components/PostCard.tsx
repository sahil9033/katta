import { Link } from 'react-router-dom'
import { BadgeCheck } from 'lucide-react'
import { DepartmentTag } from './DepartmentTag'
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
}

/**
 * Large feed card. Poster first, then title, date and organiser.
 * Text posts show a large title instead of a poster.
 */
export function PostCard({ post, mainLabel, onMain, mainDisabled }: PostCardProps) {
  const urgent = isUrgent(post.lastDate)
  const showEventDate = post.type === 'event' && post.eventDate

  return (
    <article className="card stack">
      <Link to={`/post/${post.id}`} style={{ color: 'inherit' }} className="stack">
        {post.posterUrl ? (
          <img className="poster" src={post.posterUrl} alt="" loading="lazy" />
        ) : null}

        {!post.posterUrl ? (
          <h2 className="section-title">{post.title}</h2>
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
              style={{ color: urgent ? 'var(--urgent)' : 'var(--muted)', fontWeight: urgent ? 600 : 400 }}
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
  )
}
