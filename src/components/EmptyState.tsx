import type { ReactNode } from 'react'

export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="empty" role="status" aria-label={label}>
      <div className="spinner" />
      <p className="small">{label}</p>
    </div>
  )
}

export function EmptyState({
  title,
  actionLabel,
  onAction,
  extra
}: {
  title: string
  actionLabel?: string
  onAction?: () => void
  extra?: ReactNode
}) {
  return (
    <div className="empty">
      <p>{title}</p>
      {actionLabel && onAction ? (
        <button className="btn btn--sm" onClick={onAction}>
          {actionLabel}
        </button>
      ) : null}
      {extra}
    </div>
  )
}
