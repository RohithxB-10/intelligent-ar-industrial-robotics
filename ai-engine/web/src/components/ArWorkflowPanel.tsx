import { useRef } from 'react'
import type { RobotComponent } from '../data/components'
import type { ArStep, ArWorkflowState } from '../lib/arWorkflow'
import { ISSUE_TYPES } from '../lib/arWorkflow'
import type { ArRepairGuide } from '../lib/arRepairGuide'
import { cn } from '../lib/cn'
import { AlertIcon, CameraIcon, CheckIcon, TargetIcon } from './icons'

interface ArWorkflowPanelProps {
  component: RobotComponent
  guide: ArRepairGuide
  state: ArWorkflowState
  onStepChange: (step: ArStep) => void
  onIssueTypeChange: (issueType: string) => void
  onRepairStepChange: (step: number) => void
  onCapture: () => void
  onUploadIssue: (dataUrl: string) => void
  onUploadVerify: (dataUrl: string) => void
  onReset: () => void
  onNext: () => void
  onBack: () => void
}

const STEP_LABELS = ['1. Scan', '2. Upload', '3. Fix', '4. Verify']

function readFile(file: File, onLoad: (dataUrl: string) => void) {
  const reader = new FileReader()
  reader.onload = () => onLoad(String(reader.result ?? ''))
  reader.readAsDataURL(file)
}

export function ArWorkflowPanel({
  component,
  guide,
  state,
  onStepChange,
  onIssueTypeChange,
  onRepairStepChange,
  onCapture,
  onUploadIssue,
  onUploadVerify,
  onReset,
  onNext,
  onBack,
}: ArWorkflowPanelProps) {
  const issueInputRef = useRef<HTMLInputElement>(null)
  const verifyInputRef = useRef<HTMLInputElement>(null)
  const activeRepairStep = guide.steps[Math.min(state.repairStep, guide.steps.length - 1)]
  const isLastRepairStep = state.repairStep >= guide.steps.length - 1

  return (
    <div className="pointer-events-auto flex flex-col gap-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-obsidian-border bg-[#f7f6f2] text-ink-light">
            <CameraIcon className="h-[18px] w-[18px]" />
          </span>
          <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-ink-light">
            AR Issue Repair
          </h2>
        </div>
        <span className="rounded-full bg-amber-tint px-2.5 py-1 font-mono text-[10px] font-medium text-amber-accent">
          STEP {state.step}/4
        </span>
      </div>

      <div className="grid grid-cols-4 gap-1 rounded-full border border-obsidian-border bg-[#f7f6f2] p-1">
        {STEP_LABELS.map((label, index) => {
          const step = (index + 1) as ArStep
          const active = state.step === step
          return (
            <button
              key={label}
              type="button"
              onClick={() => onStepChange(step)}
              className={cn(
                'ar-step-pill cursor-pointer rounded-full py-1.5 font-mono text-[11px] transition-colors',
                active
                  ? 'bg-[#171717] font-medium text-white'
                  : 'text-ink-muted hover:text-ink-light',
              )}
            >
              {label}
            </button>
          )
        })}
      </div>

      <input
        ref={issueInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) readFile(file, onUploadIssue)
          event.target.value = ''
        }}
      />
      <input
        ref={verifyInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) readFile(file, onUploadVerify)
          event.target.value = ''
        }}
      />

      <div className="flex flex-col gap-3">
        {state.step === 1 && (
          <>
            <div className="flex flex-col gap-2 rounded-2xl border border-obsidian-border bg-[#f7f6f2] p-3">
              <div className="flex items-center justify-between font-mono text-mono-sm">
                <span className="text-ink-muted">TARGET AREA</span>
                <span className="text-amber-accent">{component.title}</span>
              </div>
              <p className="text-body-sm text-ink-muted">
                Drag in the AR viewport or tap a camera preset (
                <strong className="text-ink-light">J3 Elbow</strong>,{' '}
                <strong className="text-ink-light">J5 Wrist</strong>) to frame the damaged area
                inside the reticle.
              </p>
            </div>
            <label className="flex flex-col gap-1.5">
              <span className="font-mono text-mono-sm text-ink-muted">ISSUE CATEGORY</span>
              <select
                value={state.issueType}
                onChange={(event) => onIssueTypeChange(event.target.value)}
                className="rounded-2xl border border-obsidian-border bg-[#f7f6f2] px-3 py-2 text-body-sm text-ink-light focus:border-amber-accent focus:ring-0"
              >
                {ISSUE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}

        {state.step === 2 && (
          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onCapture}
                className="btn-creative cursor-pointer px-3 py-2.5 text-label-md text-ink-light hover:text-amber-accent"
              >
                Snap AR Frame
              </button>
              <button
                type="button"
                onClick={() => issueInputRef.current?.click()}
                className="btn-creative cursor-pointer px-3 py-2.5 text-label-md text-ink-light hover:text-amber-accent"
              >
                Upload Photo
              </button>
            </div>
            {state.capturedDataUrl ? (
              <div className="overflow-hidden rounded-2xl border border-obsidian-border bg-white">
                <img
                  src={state.capturedDataUrl}
                  alt="Captured issue area"
                  className="h-32 w-full object-cover"
                />
                <div className="flex justify-between px-2.5 py-1.5 font-mono text-mono-sm">
                  <span className="text-amber-accent">
                    {component.id} · {state.issueType}
                  </span>
                  <span className="text-status-ok">ATTACHED</span>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-obsidian-border bg-[#f7f6f2]/60 p-4 text-center text-body-sm text-ink-muted">
                No issue frame attached yet. Snap the AR view or upload a photo of the area.
              </div>
            )}
            <div
              className={cn(
                'flex items-start gap-2 rounded-xl border p-2.5 text-body-sm',
                state.visionStatus === 'ready'
                  ? 'border-red-300 bg-red-50 text-red-950'
                  : 'border-obsidian-border bg-[#f7f6f2] text-ink-muted',
              )}
            >
              {state.visionStatus === 'ready' ? (
                <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              ) : (
                <TargetIcon className="mt-0.5 h-4 w-4 shrink-0 text-amber-accent" />
              )}
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.12em]">
                  {state.visionStatus === 'analyzing'
                    ? 'On-device vision scan in progress'
                    : state.visionStatus === 'ready'
                      ? `Visual candidate · ${state.visionFinding?.confidence ?? 0}%`
                      : state.visionStatus === 'no-candidate'
                        ? 'No strong visual candidate'
                        : state.visionStatus === 'error'
                          ? 'Vision scan unavailable'
                          : 'Awaiting issue image'}
                </div>
                <p className="mt-0.5 text-[12px] leading-4">
                  {state.visionStatus === 'ready'
                    ? state.visionFinding?.summary
                    : 'The repair guide anchors to the selected joint when the frame does not yield a reliable candidate.'}
                </p>
              </div>
            </div>
          </div>
        )}

        {state.step === 3 && (
          <div className="flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50/50 p-3">
            <div className="flex items-center justify-between font-mono text-mono-sm">
              <span className="inline-flex items-center gap-1 text-red-700">
                <AlertIcon className="h-3.5 w-3.5" /> AR DISASSEMBLY GUIDE
              </span>
              <span className="text-red-800">
                {state.repairStep + 1}/{guide.steps.length}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1">
              {guide.steps.map((step, index) => (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => onRepairStepChange(index)}
                  className={cn(
                    'h-1.5 cursor-pointer rounded-full transition-colors',
                    index === state.repairStep
                      ? 'bg-red-600'
                      : index < state.repairStep
                        ? 'bg-red-300'
                        : 'bg-red-100',
                  )}
                  aria-label={`Show AR repair step ${index + 1}: ${step.title}`}
                />
              ))}
            </div>

            <div className="rounded-xl border border-red-200 bg-white/80 p-2.5">
              <div className="flex items-start gap-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-red-600 font-mono text-[11px] text-white">
                  {state.repairStep + 1}
                </span>
                <div>
                  <h3 className="text-body-sm font-semibold text-red-950">{activeRepairStep.title}</h3>
                  <p className="mt-1 text-[12px] leading-4 text-red-900/80">
                    {activeRepairStep.instruction}
                  </p>
                </div>
              </div>
            </div>

            <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-red-700">
              <TargetIcon className="h-3.5 w-3.5" />
              Red glow + arrow are active on the 3D arm
            </p>
          </div>
        )}

        {state.step === 4 && (
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => verifyInputRef.current?.click()}
              className="btn-creative w-full cursor-pointer px-3 py-2.5 text-label-md text-ink-light hover:text-amber-accent"
            >
              {state.verifyDataUrl ? 'Replace Verification Photo' : 'Upload Post-Fix Photo (Optional)'}
            </button>
            {state.verifyDataUrl && (
              <div className="overflow-hidden rounded-2xl border border-status-ok/70">
                <img
                  src={state.verifyDataUrl}
                  alt="Post-fix verification"
                  className="h-24 w-full object-cover"
                />
              </div>
            )}
            <div className="flex items-center justify-between rounded-2xl border border-obsidian-border bg-[#f7f6f2] p-3 font-mono text-mono-sm">
              <span className="text-ink-muted">REPAIR STATUS</span>
              <span className={state.fixed ? 'text-status-ok' : 'text-amber-accent'}>
                {state.fixed ? 'RESOLVED · NOMINAL' : 'READY TO CLEAR'}
              </span>
            </div>
            {state.fixed && (
              <button
                type="button"
                onClick={onReset}
                className="btn-creative mt-1 inline-flex cursor-pointer items-center justify-center gap-2 px-3 py-2.5 text-label-md text-ink-light hover:text-amber-accent"
              >
                <CheckIcon className="h-4 w-4 text-status-ok" />
                Start New Report
              </button>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-obsidian-border pt-2">
        <button
          type="button"
          onClick={onBack}
          disabled={state.step === 1}
          className={cn(
            'btn-creative cursor-pointer px-4 py-2 text-label-md text-ink-muted hover:text-amber-accent',
            state.step === 1 && 'cursor-not-allowed opacity-40',
          )}
        >
          {state.step === 3 && state.repairStep > 0 ? 'Previous Arrow' : 'Back'}
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={state.step === 4 && state.fixed}
          className={cn(
            'btn-creative btn-creative-active cursor-pointer px-5 py-2 text-label-md',
            state.step === 4 && state.fixed && 'cursor-default opacity-80',
          )}
        >
          {state.step === 1 && 'Next: Upload →'}
          {state.step === 2 && 'Next: Diagnose →'}
          {state.step === 3 && (isLastRepairStep ? 'Next: Verify →' : 'Next Arrow →')}
          {state.step === 4 && (state.fixed ? 'Issue Cleared ✓' : 'Mark Fixed ✓')}
        </button>
      </div>
    </div>
  )
}
