import type { ReactNode } from 'react'
import { cn } from '../lib/cn'
import {
  CubeIcon,
  EyeIcon,
  ResetIcon,
  RulerIcon,
  SearchIcon,
} from './icons'

interface ActionDockProps {
  exploded: boolean
  xray: boolean
  measureMode: boolean
  onInspect: () => void
  onReset: () => void
  onToggleExplode: () => void
  onToggleXray: () => void
  onToggleMeasure: () => void
}

interface DockButtonProps {
  icon: ReactNode
  label: string
  onClick: () => void
  active?: boolean
  pressed?: boolean
  primary?: boolean
}

function DockButton({
  icon,
  label,
  onClick,
  active = false,
  pressed,
  primary = false,
}: DockButtonProps) {
  const highlighted = primary || active
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      className={cn(
        'dock-btn inline-flex min-w-0 cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 text-[12px] font-medium transition-colors',
        highlighted
          ? 'bg-[#171717] text-white hover:bg-[#2b2b2b]'
          : 'text-ink-muted hover:bg-[#f2f1ec] hover:text-ink-light',
      )}
    >
      <span className={highlighted ? 'text-white' : 'text-ink-muted'}>{icon}</span>
      <span>{label}</span>
    </button>
  )
}

export function ActionDock({
  exploded,
  xray,
  measureMode,
  onInspect,
  onReset,
  onToggleExplode,
  onToggleXray,
  onToggleMeasure,
}: ActionDockProps) {
  return (
    <div className="glass-panel grid w-full max-w-4xl grid-cols-4 items-center gap-1 rounded-2xl p-1.5 md:flex md:flex-wrap md:justify-center">
      <DockButton
        icon={<SearchIcon className="h-4 w-4" />}
        label="Inspect"
        onClick={onInspect}
        primary
      />
      <DockButton
        icon={<ResetIcon className="h-4 w-4" />}
        label="Reset"
        onClick={onReset}
      />
      <DockButton
        icon={<CubeIcon className="h-4 w-4" />}
        label="Explode"
        onClick={onToggleExplode}
        active={exploded}
        pressed={exploded}
      />
      <DockButton
        icon={<EyeIcon className="h-4 w-4" />}
        label="X-Ray"
        onClick={onToggleXray}
        active={xray}
        pressed={xray}
      />
      <DockButton
        icon={<RulerIcon className="h-4 w-4" />}
        label="Measure"
        onClick={onToggleMeasure}
        active={measureMode}
        pressed={measureMode}
      />
    </div>
  )
}
