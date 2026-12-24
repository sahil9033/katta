import type { ReactNode } from 'react'

interface TopBarProps {
  eyebrow?: string
  title: string
  actions?: ReactNode
}

export function TopBar({ eyebrow, title, actions }: TopBarProps) {
  return (
    <header className="topbar">
      <div className="grow">
        {eyebrow ? <p className="topbar__date">{eyebrow}</p> : null}
        <h1 className="large-title">{title}</h1>
      </div>
      {actions ? <div className="row">{actions}</div> : null}
    </header>
  )
}
