import type { ComponentId, RobotComponent } from '../data/components'
import { ROBOT_DISPLAY_NAME } from '../data/components'
import { cn } from '../lib/cn'
import { ChevronDownIcon, CubeIcon, FolderIcon } from './icons'

interface RobotTreeProps {
  components: RobotComponent[]
  selectedId: ComponentId
  onSelect: (id: ComponentId) => void
}

export function RobotTree({ components, selectedId, onSelect }: RobotTreeProps) {
  return (
    <>
      <div className="flex items-center gap-2 px-2 text-[12px] font-semibold text-ink-light">
        <ChevronDownIcon className="h-3.5 w-3.5 text-ink-muted" />
        <FolderIcon className="h-4 w-4 text-ink-muted" />
        <span>{ROBOT_DISPLAY_NAME}</span>
        <span className="ml-auto rounded-full bg-white px-2 py-0.5 font-mono text-[10px] text-ink-muted">
          {components.length}
        </span>
      </div>

      <ul
        role="tree"
        aria-label="Robot kinematic hierarchy"
        className="flex flex-col gap-0.5"
      >
        {components.map((component) => {
          const selected = component.id === selectedId
          return (
            <li key={component.id} role="treeitem" aria-selected={selected}>
              <button
                type="button"
                onClick={() => onSelect(component.id)}
                className={cn(
                  'group flex w-full cursor-pointer items-center justify-between gap-2 rounded-[10px] px-3 py-2 text-left transition-colors',
                  selected
                    ? 'bg-[#efede6] font-medium text-ink-light'
                    : 'text-ink-muted hover:bg-white hover:text-ink-light',
                )}
              >
                <span className="flex items-center gap-2.5">
                  <span
                    className={cn(
                      'flex h-5 w-5 items-center justify-center rounded-md transition-colors',
                      selected
                        ? 'bg-amber-accent text-white'
                        : 'bg-white text-ink-muted group-hover:text-ink-light',
                    )}
                  >
                    <CubeIcon className="h-3 w-3 shrink-0" />
                  </span>
                  <span className="text-[13px]">{component.treeName}</span>
                </span>
                <span
                  className={cn(
                    'font-mono text-[11px] tabular-nums',
                    selected ? 'text-ink-muted' : 'text-ink-muted/70',
                  )}
                >
                  {component.id}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </>
  )
}
