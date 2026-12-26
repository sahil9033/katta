import type { ReactNode } from 'react'

interface TopBarProps {
  title: string
  left?: ReactNode
  actions?: ReactNode
}

export function TopBar({ title, left, actions }: TopBarProps) {
  return (
    <header className="topbar">
      <div className="row" style={{ minWidth: 0 }}>
        {left}
        <h1 className="topbar__title">{title}</h1>
      </div>
      {actions ? (
        <div className="row" style={{ gap: 4 }}>
          {actions}
        </div>
      ) : null}
    </header>
  )
}
