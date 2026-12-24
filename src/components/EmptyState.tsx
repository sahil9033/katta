import type { ReactNode } from 'react'

interface EmptyStateProps {
  title: string
  children?: ReactNode
  action?: ReactNode
}

export function EmptyState({ title, children, action }: EmptyStateProps) {
  return (
    <div className="empty">
      <p className="body" style={{ color: 'var(--text)', fontWeight: 600 }}>
        {title}
      </p>
      {children}
      {action}
    </div>
  )
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div role="status" aria-live="polite">
      <div className="spinner" />
      {label ? <p className="small center">{label}</p> : null}
    </div>
  )
}
