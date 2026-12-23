import { useState } from 'react'
import type { ComponentBasis, DetailedComponentMeta, JointId, RobotComponent } from '../data/components'
import { COMPONENT_DETAIL_BY_NAME, ROBOT_COMPONENTS_DOC, ROBOT_META } from '../data/components'
import type { InspectorTab } from '../types'
import { cn } from '../lib/cn'
import { BoxIcon, EyeIcon } from './icons'

const TABS: Array<{ id: InspectorTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'interior', label: 'Interior' },
  { id: 'specs', label: 'Specs' },
  { id: 'maintenance', label: 'Maintenance' },
]

interface InspectorPanelProps {
  component: RobotComponent
  activeTab: InspectorTab
  xray: boolean
  selectedDetail: string | null
  jointAngle: number
  onTabChange: (tab: InspectorTab) => void
  onToggleXray: () => void
  onSelectDetail: (detailName: string) => void
  onJointAngleChange: (id: JointId, degrees: number) => void
  onResetPose: () => void
}

function BasisBadge({ basis }: { basis: ComponentBasis }) {
  return (
    <span
      className={cn(
        'shrink-0 rounded-full px-2 py-0.5 font-mono text-[9px] font-medium uppercase tracking-wide',
        basis === 'manual' ? 'bg-emerald-50 text-status-ok' : 'bg-[#f1efe8] text-ink-muted',
      )}
    >
      {basis}
    </span>
  )
}

function formatDetailMeta(item: DetailedComponentMeta): string {
  const parts: string[] = []
  if (item.spec) parts.push(item.spec)
  if (item.material) parts.push(item.material.replace(/\+/g, ' · '))
  if (item.fastener && !item.spec && item.count) parts.push(`${item.count}× fastener`)
  return parts.join(' · ') || 'Internal assembly'
}

function Overview({ component }: { component: RobotComponent }) {
  return (
    <>
      <div className="grid grid-cols-[104px_1fr] items-center gap-4">
        <div className="flex h-[104px] items-center justify-center rounded-2xl border border-obsidian-border bg-[#f7f6f2]">
          <svg
            viewBox="0 0 100 90"
            className="h-[82px] w-[82px] text-ink-muted"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.3}
            aria-hidden="true"
          >
            <rect x="14" y="72" width="44" height="10" rx="2" />
            <circle cx="36" cy="58" r="10" />
            <circle cx="36" cy="58" r="4" stroke="#2563EB" />
            <path d="M32 48 L48 24 L76 36 L68 46 L46 36" />
            <circle cx="52" cy="26" r="8" />
            <circle cx="76" cy="40" r="6" />
          </svg>
        </div>
        <div className="flex flex-col text-body-sm">
          {[
            ['Type', component.type],
            ['Parent', component.parent],
            ['Axis', component.axis === 'FIXED' ? 'FIXED' : `${component.axis} (${component.frame})`],
            ['Range', component.range],
          ].map(([label, value]) => (
            <div
              key={label}
              className="flex items-center justify-between border-b border-obsidian-border py-1.5 last:border-b-0"
            >
              <span className="text-ink-muted">{label}</span>
              <span className="font-mono text-[12px] font-medium tabular-nums text-ink-light">
                {value}
              </span>
            </div>
          ))}
        </div>
      </div>
      <p className="border-t border-obsidian-border pt-3 text-body-sm leading-relaxed text-ink-muted">
        {component.description}
      </p>
    </>
  )
}

function Interior({
  component,
  xray,
  selectedDetail,
  onToggleXray,
  onSelectDetail,
}: {
  component: RobotComponent
  xray: boolean
  selectedDetail: string | null
  onToggleXray: () => void
  onSelectDetail: (detailName: string) => void
}) {
  const [basisFilter, setBasisFilter] = useState<'all' | ComponentBasis>('all')
  const items = component.detailedComponents
  const manualCount = items.filter((item) => item.basis === 'manual').length
  const schematicCount = items.length - manualCount
  const visibleItems =
    basisFilter === 'all' ? items : items.filter((item) => item.basis === basisFilter)
  const picked = selectedDetail ? COMPONENT_DETAIL_BY_NAME.get(selectedDetail) : undefined

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-obsidian-border bg-[#f7f6f2] px-3 py-2">
        <div className="min-w-0">
          <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted">
            CUTAWAY SHELLS
          </div>
          <div className="text-[12px] text-ink-light">
            {xray ? 'Translucent X-Ray shells active' : 'Solid exterior shells'}
          </div>
        </div>
        <button
          type="button"
          onClick={onToggleXray}
          aria-pressed={xray}
          className={cn(
            'inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-1.5 font-mono text-[11px] font-medium transition-colors',
            xray
              ? 'bg-[#171717] text-white'
              : 'border border-obsidian-border bg-white text-ink-light hover:border-amber-accent',
          )}
        >
          <EyeIcon className="h-3.5 w-3.5" />
          <span>{xray ? 'X-Ray On' : 'X-Ray'}</span>
        </button>
      </div>

      {picked && (
        <div className="flex flex-col gap-1 rounded-2xl border border-amber-accent/60 bg-amber-tint/50 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-mono text-[11px] font-semibold text-amber-accent">
              {picked.name}
            </span>
            <BasisBadge basis={picked.basis} />
          </div>
          <div className="font-mono text-[10px] text-ink-light">{formatDetailMeta(picked)}</div>
          <p className="text-[12px] leading-snug text-ink-muted">{picked.note}</p>
        </div>
      )}

      <div className="grid grid-cols-3 gap-1 rounded-xl border border-obsidian-border bg-[#f7f6f2] p-1 font-mono text-[10px]">
        {(
          [
            ['all', `All (${items.length})`],
            ['manual', `Manual (${manualCount})`],
            ['schematic', `Schematic (${schematicCount})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setBasisFilter(key)}
            className={cn(
              'cursor-pointer rounded-lg py-1 transition-colors',
              basisFilter === key
                ? 'bg-white font-medium text-ink-light shadow-sm'
                : 'text-ink-muted hover:text-ink-light',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <p className="text-[11px] leading-snug text-ink-muted">
        <strong className="font-medium text-status-ok">Manual:</strong>{' '}
        {ROBOT_COMPONENTS_DOC.basis_legend.manual}
      </p>

      <div className="flex flex-col gap-2">
        {visibleItems.map((item) => {
          const active = selectedDetail === item.name
          return (
            <button
              key={item.name}
              type="button"
              onClick={() => onSelectDetail(item.name)}
              className={cn(
                'flex w-full cursor-pointer flex-col gap-1 rounded-2xl border p-2.5 text-left transition-colors',
                active
                  ? 'border-amber-accent bg-amber-tint/50'
                  : 'border-obsidian-border bg-white hover:border-ink-muted/40 hover:bg-[#faf9f5]',
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-mono text-[11px] font-semibold text-ink-light">
                  {item.name}
                </span>
                <BasisBadge basis={item.basis} />
              </div>
              <div className="font-mono text-[10px] text-amber-accent">
                {formatDetailMeta(item)}
              </div>
              <p className="text-[11px] leading-snug text-ink-muted">{item.note}</p>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function Specs({ component }: { component: RobotComponent }) {
  const pivotLabel = component.pivot.map((v) => v.toFixed(3).replace(/\.?0+$/, '') || '0').join(', ')
  const items = [
    ['AXIS ID', `${component.id} · ${component.parent}`],
    ['AXIS / FRAME', component.axis === 'FIXED' ? 'FIXED' : `${component.axis} · ${component.frame}`],
    ['PIVOT (M)', `[${pivotLabel}]`],
    ['PAYLOAD / REACH', `${ROBOT_META.robot.payload_kg} kg · ${ROBOT_META.robot.reach_mm} mm`],
    ['SPEED', component.speed],
    ['TORQUE', component.torque],
  ]
  return (
    <>
      <div className="grid grid-cols-2 overflow-hidden rounded-2xl border border-obsidian-border">
        {items.map(([label, value], index) => (
          <div
            key={label}
            className={cn(
              'p-3',
              index % 2 === 0 && 'border-r border-obsidian-border',
              index < items.length - 2 && 'border-b border-obsidian-border',
            )}
          >
            <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted">
              {label}
            </div>
            <div
              className={cn(
                'mt-1 font-mono text-[13px] tabular-nums',
                label === 'AXIS / FRAME' ? 'text-amber-accent' : 'text-ink-light',
              )}
            >
              {value}
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-1.5">
        <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted">
          DOCUMENTS &amp; SOURCES
        </div>
        {component.docs.map((doc) => (
          <div
            key={doc}
            className="flex items-center justify-between gap-3 rounded-xl border border-obsidian-border bg-white px-3 py-2 text-body-sm"
          >
            <span className="truncate text-ink-light">{doc}</span>
            <span className="shrink-0 font-mono text-[10px] font-medium text-amber-accent">
              REF
            </span>
          </div>
        ))}
        {ROBOT_COMPONENTS_DOC.sources.map((src) => {
          const [label, url] = src.split(' - ')
          return (
            <a
              key={src}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-3 rounded-xl border border-obsidian-border bg-[#f7f6f2] px-3 py-2 text-body-sm transition-colors hover:border-amber-accent"
            >
              <span className="truncate text-ink-light">{label}</span>
              <span className="shrink-0 font-mono text-[10px] font-medium text-amber-accent">
                OPEN ↗
              </span>
            </a>
          )
        })}
      </div>
    </>
  )
}

function Maintenance({ component }: { component: RobotComponent }) {
  return (
    <>
      <div className="flex flex-col gap-3 rounded-2xl border border-obsidian-border bg-[#f7f6f2] p-4 font-mono text-mono-sm">
        <div className="flex justify-between">
          <span className="text-ink-muted">LAST CHECK</span>
          <span className="tabular-nums text-ink-light">{component.lastInsp}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-ink-muted">NEXT DUE</span>
          <span className="tabular-nums text-ink-light">{component.nextDue}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-ink-muted">WEAR HEALTH</span>
          <span className="tabular-nums text-ink-light">{component.health}%</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white">
          <div
            className="h-full rounded-full bg-amber-accent transition-[width] duration-500"
            style={{ width: `${component.health}%` }}
          />
        </div>
      </div>
      <p className="text-body-sm leading-relaxed text-ink-muted">
        Verify harmonic drive backlash and torque seal before clearing maintenance flag.
      </p>
    </>
  )
}

export function InspectorPanel({
  component,
  activeTab,
  xray,
  selectedDetail,
  jointAngle,
  onTabChange,
  onToggleXray,
  onSelectDetail,
  onJointAngleChange,
  onResetPose,
}: InspectorPanelProps) {
  const due = component.status === 'MAINT DUE'
  return (
    <div className="pointer-events-auto flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-obsidian-border bg-[#f7f6f2] text-ink-light">
            <BoxIcon className="h-[18px] w-[18px]" />
          </span>
          <h2 className="truncate text-[18px] font-semibold tracking-[-0.02em] text-ink-light">
            {component.title}
          </h2>
        </div>
        <span
          className={cn(
            'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-wide',
            due ? 'bg-amber-50 text-status-warn' : 'bg-emerald-50 text-status-ok',
          )}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-current" />
          {component.status}
        </span>
      </div>

      <div className="flex items-center gap-4 border-b border-obsidian-border" role="tablist">
        {TABS.map((tab) => {
          const active = tab.id === activeTab
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onTabChange(tab.id)}
              className={cn(
                'relative cursor-pointer pb-2.5 text-[13px] font-medium transition-colors',
                active ? 'text-ink-light' : 'text-ink-muted hover:text-ink-light',
              )}
            >
              {tab.label}
              {active && (
                <span className="absolute inset-x-0 -bottom-px h-[2px] rounded-full bg-amber-accent" />
              )}
            </button>
          )
        })}
      </div>

      {component.id !== 'BASE' && (
        <div className="flex flex-col gap-1.5 rounded-2xl border border-obsidian-border bg-[#f7f6f2] px-3 py-2.5">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.12em]">
            <span className="text-ink-muted">
              JOG {component.id} · {component.axis}-AXIS
            </span>
            <div className="flex items-center gap-2">
              <span className="tabular-nums text-amber-accent">{component.angle}</span>
              <button
                type="button"
                onClick={onResetPose}
                className="cursor-pointer rounded-md border border-obsidian-border bg-white px-1.5 py-0.5 text-[9px] text-ink-muted hover:text-ink-light"
              >
                Zero
              </button>
            </div>
          </div>
          <input
            type="range"
            min={-135}
            max={135}
            step={1}
            value={jointAngle}
            aria-label={`Jog ${component.title} angle`}
            onChange={(event) => onJointAngleChange(component.id as JointId, Number(event.target.value))}
            className="h-1.5 w-full cursor-pointer accent-amber-accent"
          />
        </div>
      )}

      <div role="tabpanel" className="flex flex-col gap-3.5">
        {activeTab === 'overview' && <Overview component={component} />}
        {activeTab === 'interior' && (
          <Interior
            component={component}
            xray={xray}
            selectedDetail={selectedDetail}
            onToggleXray={onToggleXray}
            onSelectDetail={onSelectDetail}
          />
        )}
        {activeTab === 'specs' && <Specs component={component} />}
        {activeTab === 'maintenance' && <Maintenance component={component} />}
      </div>
    </div>
  )
}
