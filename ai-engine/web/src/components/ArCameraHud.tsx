import type { CameraPreset } from '../types'
import { cn } from '../lib/cn'
import { CameraIcon, TargetIcon } from './icons'

const PRESETS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'front', label: 'Front' },
  { id: 'elbow', label: 'J3 Elbow' },
  { id: 'wrist', label: 'J5 Wrist' },
  { id: 'base', label: 'Base' },
]

interface ArCameraHudProps {
  cameraActive: boolean
  statusText: string
  onToggleCamera: () => void
  onCapture: () => void
  onPreset: (preset: CameraPreset) => void
}

export function ArCameraHud({
  cameraActive,
  statusText,
  onToggleCamera,
  onCapture,
  onPreset,
}: ArCameraHudProps) {
  return (
    <div className="pointer-events-none absolute inset-6 z-20 flex flex-col justify-between">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="glass-panel pointer-events-auto flex items-center gap-2 rounded-full px-3.5 py-1.5 font-mono text-mono-sm">
          <span
            className={cn(
              'h-2 w-2 rounded-full',
              cameraActive ? 'animate-pulse bg-status-ok' : 'bg-amber-accent',
            )}
          />
          <span className="text-ink-light">{statusText}</span>
        </div>
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleCamera}
            className="btn-creative inline-flex cursor-pointer items-center gap-2 rounded-full px-3.5 py-2 text-label-md text-ink-light"
          >
            <CameraIcon className="h-3.5 w-3.5 text-ink-muted" />
            <span>{cameraActive ? 'Stop Device Cam' : 'Use Device Cam'}</span>
          </button>
          <button
            type="button"
            onClick={onCapture}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#171717] px-4 py-2 text-label-md font-medium text-white transition-colors hover:bg-[#2b2b2b]"
          >
            <TargetIcon className="h-3.5 w-3.5" />
            <span>Capture Area</span>
          </button>
        </div>
      </div>

      <div className="flex w-32 flex-col items-center gap-2 self-center">
        <div className="flex h-28 w-28 items-center justify-center rounded-full border border-dashed border-amber-accent/50 bg-white/20">
          <div className="flex h-9 w-9 items-center justify-center rounded-full border border-white bg-white/60">
            <div className="h-2 w-2 rounded-full bg-amber-accent" />
          </div>
        </div>
        <span className="rounded-full bg-white/70 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
          Align target
        </span>
      </div>

      <div className="pointer-events-auto flex flex-wrap items-center gap-1 self-center rounded-full border border-obsidian-border bg-white/95 p-1.5 pl-3 shadow-sm">
        <span className="pr-1 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted">
          Move cam
        </span>
        {PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => onPreset(preset.id)}
            className="cursor-pointer rounded-full px-3 py-1.5 text-body-sm font-medium text-ink-light transition-colors hover:bg-[#f2f1ec]"
          >
            {preset.label}
          </button>
        ))}
      </div>
    </div>
  )
}
