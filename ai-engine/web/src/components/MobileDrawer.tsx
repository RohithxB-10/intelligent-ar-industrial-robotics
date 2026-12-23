import { useEffect, type ReactNode } from 'react'

interface MobileDrawerProps {
  open: boolean
  onClose: () => void
  children: ReactNode
}

export function MobileDrawer({ open, onClose, children }: MobileDrawerProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Robot structure">
      <button
        type="button"
        aria-label="Close structure"
        className="absolute inset-0 cursor-default bg-slate-900/20 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative flex min-h-[100dvh] w-[300px] max-w-[86vw] flex-col gap-4 rounded-r-[24px] border-r border-obsidian-border bg-[#fdfdfb] p-5 shadow-[20px_0_60px_rgba(23,23,23,0.12)]">
        <div className="flex items-center justify-between border-b border-obsidian-border pb-3">
          <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted">
            Robot Structure
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close structure"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-obsidian-border bg-white text-ink-light transition-colors hover:bg-[#f4f3ee]"
          >
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
