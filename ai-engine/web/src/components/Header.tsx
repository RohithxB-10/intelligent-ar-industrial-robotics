import { LiveAR } from './LiveAR'
import { ROBOT_DISPLAY_NAME } from '../data/components'
import type { WorkspaceMode } from '../types'
import { cn } from '../lib/cn'
import {
  BookIcon,
  BrandIcon,
  CameraIcon,
  LayersIcon,
  PlayIcon,
} from './icons'

const MODES: Array<{
  id: WorkspaceMode
  label: string
  Icon: typeof PlayIcon
}> = [
  { id: 'live', label: 'Live', Icon: PlayIcon },
  { id: 'camera', label: 'AR Camera', Icon: CameraIcon },
  { id: 'training', label: 'Training', Icon: BookIcon },
  { id: 'simulation', label: 'Simulation', Icon: LayersIcon },
]

interface HeaderProps {
  onFieldChange: (active: boolean) => void
  mode: WorkspaceMode
  onModeChange: (mode: WorkspaceMode) => void
}

export function Header({ onFieldChange, mode, onModeChange }: HeaderProps) {
  return (
    <header className="relative z-20 flex items-center justify-between gap-4 border-b border-obsidian-border bg-[#fdfdfb]/95 px-4 py-3.5 lg:px-7">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-[#171717] text-white">
          <BrandIcon />
        </div>
        <div className="flex flex-col">
          <span className="text-[20px] font-bold leading-none tracking-[-0.03em] text-ink-light">
            RoboViz <span className="text-amber-accent">AR</span>
          </span>
          <span className="mt-1 hidden font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted md:block">
            {ROBOT_DISPLAY_NAME} · CELL 04
          </span>
        </div>
      </div>

      <nav aria-label="Workspace modes" className="hidden items-center gap-3 md:flex xl:gap-7">
        {MODES.map(({ id, label, Icon }) => {
          const active = mode === id
          return (
            <button
              key={id}
              type="button"
              data-mode={id}
              aria-pressed={active}
              onClick={() => onModeChange(id)}
              className={cn(
                'inline-flex cursor-pointer items-center gap-1.5 border-b-2 px-0.5 pb-1 pt-0.5 text-[13px] font-medium transition-colors',
                active
                  ? 'border-amber-accent text-ink-light'
                  : 'border-transparent text-ink-muted hover:border-obsidian-border hover:text-ink-light',
              )}
            >
              <Icon className={cn('h-3.5 w-3.5', active ? 'text-amber-accent' : 'text-ink-muted')} />
              <span>{label}</span>
            </button>
          )
        })}
      </nav>

      <div className="flex items-center gap-3">
        <LiveAR onFieldChange={onFieldChange} />
      </div>
    </header>
  )
}
