import { useEffect, type ReactNode } from 'react'

interface MobileInspectorSheetProps {
  open: boolean
  onClose: () => void
  label: string
  children: ReactNode
}

export function MobileInspectorSheet({
  open,
  onClose,
  label,
  children,
}: MobileInspectorSheetProps) {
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
    <div className="fixed inset-0 z-50 flex flex-col justify-end" role="dialog" aria-modal="true">
      <button
        type="button"
        aria-label="Close panel"
        className="absolute inset-0 cursor-default bg-slate-900/20 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative flex max-h-[86dvh] flex-col gap-4 overflow-y-auto rounded-t-[26px] border-t border-obsidian-border bg-[#fdfdfb] p-5 shadow-[0_-20px_60px_rgba(23,23,23,0.12)]">
        <div className="mx-auto h-1 w-10 shrink-0 rounded-full bg-[#e3e0d7]" />
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-muted">
            {label}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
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
