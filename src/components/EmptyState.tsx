import type { ReactNode } from 'react'
import { EmptyState as AuiEmptyState } from './ui/empty-state'
import { Spinner as AuiSpinner } from './ui/spinner'
import { Button } from './ui/button'

export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="empty" role="status">
      <AuiSpinner size={22} />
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
    <AuiEmptyState
      bare
      title={title}
      text={extra}
      action={
        actionLabel && onAction ? (
          <Button variant="secondary" size="sm" onClick={onAction}>
            {actionLabel}
          </Button>
        ) : undefined
      }
    />
  )
}
