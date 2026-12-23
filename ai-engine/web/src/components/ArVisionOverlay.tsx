import type { ArSceneGuidance } from '../lib/arRepairGuide'
import type { VisionStatus } from '../lib/arWorkflow'
import type { VisionFinding } from '../lib/visionInspection'
import { AlertIcon, TargetIcon } from './icons'

interface ArVisionOverlayProps {
  finding: VisionFinding | null
  status: VisionStatus
  guidance: ArSceneGuidance | null
}

const DIRECTION_ARROW = {
  clockwise: '↻',
  outward: '→',
  upward: '↑',
  inward: '←',
} as const

export function ArVisionOverlay({ finding, status, guidance }: ArVisionOverlayProps) {
  if (!guidance && status === 'idle') return null

  return (
    <div className="pointer-events-none absolute inset-0 z-[25] overflow-hidden" aria-live="polite">
      {finding && (
        <div
          className="ar-vision-hotspot"
          style={{
            left: `${finding.hotspot.x * 100}%`,
            top: `${finding.hotspot.y * 100}%`,
            width: `${finding.hotspot.width * 100}%`,
            height: `${finding.hotspot.height * 100}%`,
          }}
        >
          <div className="ar-vision-corner ar-vision-corner-tl" />
          <div className="ar-vision-corner ar-vision-corner-tr" />
          <div className="ar-vision-corner ar-vision-corner-bl" />
          <div className="ar-vision-corner ar-vision-corner-br" />
          <span className="ar-vision-hotspot-label">
            <AlertIcon className="h-3 w-3" />
            Visual candidate · {finding.confidence}%
          </span>
        </div>
      )}

      <div className="absolute bottom-14 left-1/2 hidden -translate-x-1/2 items-center gap-2 rounded-full border border-red-400/70 bg-[#210c0c]/90 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-red-100 shadow-lg sm:flex">
        {status === 'analyzing' ? (
          <>
            <span className="h-2 w-2 animate-pulse rounded-full bg-red-400" />
            Analysing frame on device…
          </>
        ) : finding ? (
          <>
            <TargetIcon className="h-3.5 w-3.5 text-red-300" />
            Candidate only · technician confirmation required
          </>
        ) : status === 'no-candidate' ? (
          <>
            <TargetIcon className="h-3.5 w-3.5 text-red-300" />
            No visual candidate · using selected joint
          </>
        ) : (
          <>
            <TargetIcon className="h-3.5 w-3.5 text-red-300" />
            Vision scan unavailable · using selected joint
          </>
        )}
      </div>

      {guidance && (
        <div className="absolute bottom-[5.75rem] right-5 hidden max-w-[220px] items-center gap-2 rounded-2xl border border-red-400/70 bg-[#210c0c]/90 p-2.5 text-red-50 shadow-lg md:flex">
          <span className="ar-guidance-arrow">{DIRECTION_ARROW[guidance.direction]}</span>
          <div>
            <div className="font-mono text-[9px] uppercase tracking-[0.14em] text-red-300">
              AR repair direction
            </div>
            <p className="mt-0.5 text-[11px] font-medium leading-4">{guidance.label}</p>
          </div>
        </div>
      )}
    </div>
  )
}
