import type { ReactNode } from 'react'
import { EmptyState as AuiEmptyState } from './ui/empty-state-clean'
import { Spinner as AuiSpinner } from './ui/spinner-clean'
import { Skeleton } from './ui/skeleton-clean'
import { Button } from './ui/button-clean'
import { Card, CardContent } from './ui/card-clean'

export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="empty" role="status">
      <AuiSpinner size={22} />
      <p className="small">{label}</p>
    </div>
  )
}

export function FeedSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="feed-list" role="status" aria-label="Loading posts" aria-busy="true">
      {Array.from({ length: count }, (_, index) => (
        <Card key={index}>
          <CardContent>
            <div className="feed-skeleton">
              <div className="feed-skeleton__header">
                <Skeleton width={36} height={36} radius="50%" />
                <div className="feed-skeleton__author">
                  <Skeleton width="42%" height={12} />
                  <Skeleton width="28%" height={10} />
                </div>
              </div>
              <Skeleton width="34%" height={12} />
              <Skeleton height={16} />
              <Skeleton width="88%" height={12} />
              <Skeleton width="72%" height={12} />
            </div>
          </CardContent>
        </Card>
      ))}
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
