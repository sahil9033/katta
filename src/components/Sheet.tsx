import type { ReactNode } from 'react'
import { Dialog } from './ui/dialog-clean'

interface SheetProps {
  open: boolean
  onClose: () => void
  title?: string
  children: ReactNode
}

export function Sheet({ open, onClose, title, children }: SheetProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose()
      }}
      title={title ?? 'Dialog'}
    >
      {children}
    </Dialog>
  )
}
