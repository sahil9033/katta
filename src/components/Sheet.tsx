import { useEffect, type ReactNode } from 'react'
import { X } from 'lucide-react'

interface SheetProps {
  open: boolean
  onClose: () => void
  title?: string
  children: ReactNode
}

export function Sheet({ open, onClose, title, children }: SheetProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <>
      <div className="scrim" onClick={onClose} aria-hidden="true" />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title ?? 'Dialog'}>
        <div className="sheet__grip" aria-hidden="true" />
        {title ? (
          <div className="row between" style={{ marginBottom: 12 }}>
            <h2 className="heading" style={{ fontSize: 18 }}>
              {title}
            </h2>
            <button className="iconbtn" onClick={onClose} aria-label="Close">
              <X size={20} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        ) : null}
        {children}
      </div>
    </>
  )
}
