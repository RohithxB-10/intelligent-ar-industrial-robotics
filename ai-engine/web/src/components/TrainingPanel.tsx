import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { ComponentId, JointId } from '../data/components'
import { INITIAL_COMPONENTS } from '../data/components'
import type {
  DiagnosticCheck,
  FaultCandidate,
  TrainingScenario,
  TrainingStage,
  TrainingStep,
  TrainingStepKind,
} from '../data/training'
import { TRAINING_SCENARIOS } from '../data/training'
import {
  completedStepCount,
  computeDisassemblyVisuals,
  EMPTY_DISASSEMBLY_VISUALS,
  flattenSteps,
  getCurrentStep,
  getPhaseIndex,
  getProgressPercent,
  isDiagnosisUnlocked,
  isStepQuizLocked,
  isTrainingFinished,
  loadActiveScenarioId,
  loadTrainingState,
  PHASE_LABELS,
  saveActiveScenarioId,
  saveTrainingState,
  STAGE_LABELS,
  trainingReducer,
  TRAINING_STAGES,
} from '../lib/trainingEngine'
import type { DisassemblyVisuals, TrainingState } from '../lib/trainingEngine'
import { cn } from '../lib/cn'
import { beginnerDifficulty, toBeginnerText } from '../lib/beginnerTraining'
import {
  AlertIcon,
  BookIcon,
  CameraIcon,
  CheckIcon,
  ChevronDownIcon,
  ResetIcon,
  SearchIcon,
} from './icons'

export interface TrainingPanelProps {
  onFocusDetail: (detailName: string) => void
  onExplodeChange: (exploded: boolean) => void
  onDisassemblyChange: (visuals: DisassemblyVisuals) => void
  onJog: (id: JointId, degrees: number) => void
  onResetJoints: () => void
  onOpenCamera: () => void
  onNotify: (message: string) => void
}

const KIND_LABELS: Record<TrainingStepKind, string> = {
  prepare: 'Get ready',
  unscrew: 'Loosen',
  remove: 'Take off',
  inspect: 'Look closely',
  replace: 'Replace',
  apply: 'Add',
  reassemble: 'Put back',
  verify: 'Check',
}

const KIND_TONES: Record<TrainingStepKind, string> = {
  prepare: 'bg-[#f0eee8] text-ink-light',
  unscrew: 'bg-[#fff1de] text-[#9a5b0b]',
  remove: 'bg-[#eef2f8] text-[#3f4a5c]',
  inspect: 'bg-amber-tint text-amber-accent',
  replace: 'bg-[#e7f5ea] text-status-ok',
  apply: 'bg-[#e7f5ea] text-status-ok',
  reassemble: 'bg-[#fff1de] text-[#9a5b0b]',
  verify: 'bg-[#171717] text-white',
}

const STAGE_INTROS: Record<TrainingStage, string> = {
  disassembly:
    'Make the robot safe first. Then take off one piece at a time and watch it light up in the 3D view.',
  repair:
    'With the part on the bench, find the damaged piece and replace or clean it.',
  reassembly:
    'Put the parts back in reverse order. Use new seals and washers, then follow the manual for tightening.',
  verify:
    'Use slow manual mode. Repeat the checks, make sure the problem is gone, then write down what happened.',
}

function Pill({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'rounded-full px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.12em]',
        className,
      )}
    >
      {children}
    </span>
  )
}

function LibraryView({
  onOpen,
  onFocusDetail,
}: {
  onOpen: (scenarioId: string) => void
  onFocusDetail: (detailName: string) => void
}) {
  const [view, setView] = useState<'labs' | 'parts'>('labs')
  const [guideJoint, setGuideJoint] = useState<ComponentId>('J1')
  const jointRecord = INITIAL_COMPONENTS.find((c) => c.id === guideJoint) ?? INITIAL_COMPONENTS[0]
  const matchingLab = TRAINING_SCENARIOS.find((s) => s.joint === guideJoint)

  return (
    <div className="pointer-events-auto flex flex-col gap-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-obsidian-border bg-[#f7f6f2] text-ink-light">
            <BookIcon className="h-[18px] w-[18px]" />
          </span>
          <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-ink-light">
            Learning Mode
          </h2>
        </div>
        <Pill className="bg-amber-tint text-amber-accent">
          {view === 'labs' ? `${TRAINING_SCENARIOS.length} lessons` : '7 moving parts'}
        </Pill>
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-xl border border-obsidian-border bg-[#f7f6f2] p-1 font-mono text-[10px]">
        <button
          type="button"
          onClick={() => setView('labs')}
          className={cn(
            'cursor-pointer rounded-lg py-1.5 font-medium uppercase tracking-[0.08em] transition-colors',
            view === 'labs'
              ? 'bg-white text-ink-light shadow-sm'
              : 'text-ink-muted hover:text-ink-light',
          )}
        >
          Lessons ({TRAINING_SCENARIOS.length})
        </button>
        <button
          type="button"
          onClick={() => setView('parts')}
          className={cn(
            'cursor-pointer rounded-lg py-1.5 font-medium uppercase tracking-[0.08em] transition-colors',
            view === 'parts'
              ? 'bg-white text-ink-light shadow-sm'
              : 'text-ink-muted hover:text-ink-light',
          )}
        >
          Parts (7)
        </button>
      </div>

      {view === 'parts' ? (
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-wrap gap-1">
            {INITIAL_COMPONENTS.map((comp) => (
              <button
                key={comp.id}
                type="button"
                onClick={() => setGuideJoint(comp.id)}
                className={cn(
                  'cursor-pointer rounded-full border px-2.5 py-1 font-mono text-[10px] font-medium transition-colors',
                  guideJoint === comp.id
                    ? 'border-[#171717] bg-[#171717] text-white'
                    : 'border-obsidian-border bg-white text-ink-muted hover:text-ink-light',
                )}
              >
                {comp.id}
              </button>
            ))}
          </div>

          <div className="rounded-2xl border border-obsidian-border bg-[#f7f6f2] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13.5px] font-semibold text-ink-light">
              {toBeginnerText(jointRecord.title)}
              </span>
              <Pill className="bg-white text-ink-muted">
              {jointRecord.axis === 'FIXED' ? 'Does not move' : `Moves around ${jointRecord.axis}`}
              </Pill>
            </div>
            <p className="mt-1 text-[12px] leading-relaxed text-ink-muted">
              {toBeginnerText(jointRecord.description)}
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#e6e3da] pt-2 font-mono text-[9.5px] text-ink-muted">
              <span>
                Connected to: {jointRecord.parent} · turn point [{jointRecord.pivot.join(', ')}] m
              </span>
              {matchingLab && (
                <button
                  type="button"
                  onClick={() => onOpen(matchingLab.id)}
                  className="cursor-pointer font-semibold uppercase tracking-[0.08em] text-amber-accent hover:underline"
                >
                  Open {jointRecord.id} lesson →
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
              Tap a part to see it in 3D
            </span>
            <span className="font-mono text-[10px] text-ink-muted">
              {jointRecord.detailedComponents.length} parts
            </span>
          </div>

          <div className="flex flex-col gap-2">
            {jointRecord.detailedComponents.map((item) => (
              <button
                key={item.name}
                type="button"
                onClick={() => onFocusDetail(item.name)}
                className="flex w-full cursor-pointer flex-col gap-1 rounded-xl border border-obsidian-border bg-white p-2.5 text-left transition-colors hover:border-[#bcd0fe] hover:bg-[#f8fbff]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-mono text-[11px] font-semibold text-ink-light">
                    {item.name}
                  </span>
                  <Pill
                    className={
                      item.basis === 'manual'
                        ? 'bg-emerald-50 text-status-ok'
                        : 'bg-[#f1efe8] text-ink-muted'
                    }
                  >
                    {item.basis}
                  </Pill>
                </div>
                {(item.spec || item.material) && (
                  <div className="font-mono text-[10px] text-amber-accent">
                    {[item.spec, item.material?.replace(/\+/g, ' · ')].filter(Boolean).join(' · ')}
                  </div>
                )}
                <p className="text-[11px] leading-snug text-ink-muted">{toBeginnerText(item.note)}</p>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <>
          <p className="text-body-sm leading-relaxed text-ink-muted">
            Learn one small problem at a time. You will spot the issue, choose what is wrong,
            take parts off in 3D, fix them, put them back, and check your work.
          </p>

          <div className="grid grid-cols-4 gap-1.5">
            {['Spot it', 'Take apart', 'Fix it', 'Check it'].map((label, index) => (
              <div
                key={label}
                className="rounded-xl border border-obsidian-border bg-[#f7f6f2] px-1.5 py-2 text-center"
              >
                <div className="font-mono text-[9px] font-semibold text-amber-accent">
                  0{index + 1}
                </div>
                <div className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.08em] text-ink-light">
                  {label}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-muted">
              Choose a practice lesson
            </span>
            <span className="font-mono text-[10px] text-ink-muted">
              {TRAINING_SCENARIOS.length} labs
            </span>
          </div>

          <div className="flex flex-col gap-2.5">
            {TRAINING_SCENARIOS.map((scenario) => {
              const saved = loadTrainingState(scenario)
              const percent = getProgressPercent(saved, scenario)
              const stepsDone = completedStepCount(saved, scenario)
              const total = flattenSteps(scenario).length
              const started = percent > 0
              return (
                <button
                  key={scenario.id}
                  type="button"
                  data-lab={scenario.id}
                  onClick={() => onOpen(scenario.id)}
                  className="group w-full cursor-pointer rounded-2xl border border-obsidian-border bg-white p-3.5 text-left transition-colors hover:border-[#bcd0fe] hover:bg-[#f8fbff]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Pill className="bg-[#171717] text-white">
                      {scenario.joint === 'BASE' ? 'Base' : scenario.joint}
                    </Pill>
                    <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-muted">
                      {beginnerDifficulty(scenario.difficulty)} · {scenario.durationMin} min
                    </span>
                  </div>
                  <div className="mt-2 text-[13.5px] font-semibold leading-snug text-ink-light">
                    {toBeginnerText(scenario.title)}
                  </div>
                  <p className="mt-1 text-[12px] leading-relaxed text-ink-muted">
                    {toBeginnerText(scenario.subtitle)}
                  </p>
                  <div className="mt-2.5 flex items-center gap-2">
                    <div className="h-1 flex-1 overflow-hidden rounded-full bg-[#efede6]">
                      <div
                        className="h-full rounded-full bg-amber-accent transition-[width] duration-300"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                    <span className="shrink-0 font-mono text-[10px] font-medium text-ink-muted group-hover:text-amber-accent">
                      {started ? `${percent}% · resume` : 'Start →'}
                    </span>
                  </div>
                  {started && (
                    <div className="mt-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-ink-muted">
                      {stepsDone}/{total} steps · {scenario.checks.length} checks
                    </div>
                  )}
                </button>
              )
            })}
          </div>
        </>
      )}

      <p className="border-t border-obsidian-border pt-2.5 text-[11px] leading-relaxed text-ink-muted">
        Practice only — this does not control a real robot. Before touching a real robot, work
        with a trained supervisor and follow the safety and tightening instructions in its manual.
      </p>
    </div>
  )
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-2 text-[11.5px] leading-snug">
      <dt className="w-11 shrink-0 pt-px font-mono text-[9px] uppercase tracking-[0.1em] text-ink-muted">
        {label}
      </dt>
      <dd className="min-w-0 flex-1 font-medium text-ink-light">{value}</dd>
    </div>
  )
}

interface DiagnoseStageProps {
  scenario: TrainingScenario
  state: TrainingState
  onRunCheck: (check: DiagnosticCheck) => void
  onChooseDiagnosis: (candidate: FaultCandidate) => void
  onBegin: () => void
  onFocusDetail: (detailName: string) => void
}

function DiagnoseStage({
  scenario,
  state,
  onRunCheck,
  onChooseDiagnosis,
  onBegin,
  onFocusDetail,
}: DiagnoseStageProps) {
  const unlocked = isDiagnosisUnlocked(state, scenario)
  const correctCandidate = scenario.candidates.find((candidate) => candidate.correct)
  const checksDone = scenario.checks.filter((check) => state.checksDone.includes(check.id)).length

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-2xl border border-obsidian-border bg-[#f7f6f2] p-3">
        <div className="flex items-center gap-1.5 font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-amber-accent">
          <AlertIcon className="h-3.5 w-3.5" />
          Reported problem
        </div>
        <ul className="mt-2 flex flex-col gap-1.5">
          {scenario.symptoms.map((symptom) => (
            <li key={symptom} className="flex gap-2 text-[12px] leading-relaxed text-ink-light">
              <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-amber-accent" />
              <span>{toBeginnerText(symptom)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2.5 border-t border-[#e6e3da] pt-2 text-[11px] leading-relaxed text-ink-muted">
          Practice only. On a real robot, switch off and safety-lock the cell, then support the
          arm before touching it.
        </p>
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-muted">
            1 · Do the checks
          </span>
          <span className="font-mono text-[10px] tabular-nums text-ink-muted">
            {checksDone}/{scenario.checks.length}
          </span>
        </div>
        <div className="flex flex-col gap-2">
          {scenario.checks.map((check, index) => {
            const done = state.checksDone.includes(check.id)
            return (
              <div
                key={check.id}
                className={cn(
                  'rounded-2xl border p-3 transition-colors',
                  done ? 'border-[#cfe0fb] bg-[#f6f9ff]' : 'border-obsidian-border bg-white',
                )}
              >
                <div className="flex items-start gap-2">
                  <span
                    className={cn(
                      'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border font-mono text-[9px]',
                      done
                        ? 'border-amber-accent bg-amber-accent text-white'
                        : 'border-obsidian-border text-ink-muted',
                    )}
                  >
                    {done ? <CheckIcon className="h-2.5 w-2.5" /> : index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[12.5px] font-semibold leading-snug text-ink-light">
                      {toBeginnerText(check.label)}
                    </div>
                    <p className="mt-1 text-[11.5px] leading-relaxed text-ink-muted">
                      {toBeginnerText(check.detail)}
                    </p>
                    {done ? (
                      <div className="mt-2 rounded-xl border border-[#d6e3fb] bg-white px-2.5 py-2">
                        <div className="font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-amber-accent">
                          Finding
                        </div>
                        <p className="mt-1 text-[12px] leading-relaxed text-ink-light">
                          {toBeginnerText(check.finding)}
                        </p>
                        {check.detailName && (
                          <button
                            type="button"
                            onClick={() => onFocusDetail(check.detailName as string)}
                            className="mt-2 cursor-pointer font-mono text-[9px] font-medium uppercase tracking-[0.1em] text-amber-accent hover:underline"
                          >
                            View part in 3D
                          </button>
                        )}
                      </div>
                    ) : (
                      <button
                        type="button"
                        data-run-check={check.id}
                        onClick={() => onRunCheck(check)}
                        className="btn-creative mt-2 inline-flex cursor-pointer items-center gap-1.5 px-3 py-1.5 font-mono text-[11px] font-medium text-ink-light hover:text-amber-accent"
                      >
                        <SearchIcon className="h-3 w-3" />
                        Do this check
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-muted">
            2 · Choose what is wrong
          </span>
          {!unlocked && (
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-muted">
              Locked
            </span>
          )}
        </div>

        {!unlocked ? (
          <div className="rounded-2xl border border-dashed border-obsidian-border bg-[#faf9f6] p-3 text-[12px] leading-relaxed text-ink-muted">
            Do all {scenario.checks.length} checks above. Then you can choose what you think is
            wrong.
          </div>
        ) : state.diagnosis && correctCandidate ? (
          <div className="flex flex-col gap-2.5">
            <div className="rounded-2xl border border-[#cfe3d2] bg-[#f5faf5] p-3">
              <div className="flex items-center gap-1.5 font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-status-ok">
                <CheckIcon className="h-3.5 w-3.5" />
                You found the problem
              </div>
              <div className="mt-1.5 text-[12.5px] font-semibold leading-snug text-ink-light">
                {toBeginnerText(correctCandidate.label)}
              </div>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-muted">
                {toBeginnerText(correctCandidate.feedback)}
              </p>
              <p className="mt-2 border-t border-[#cfe3d2] pt-2 text-[12px] leading-relaxed text-ink-light">
                {toBeginnerText(scenario.rootCause)}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="break-all rounded-full bg-white px-2 py-0.5 font-mono text-[9px] text-ink-muted">
                  {scenario.faultDetailName}
                </span>
                <button
                  type="button"
                  onClick={() => onFocusDetail(scenario.faultDetailName)}
                  className="btn-creative cursor-pointer px-2.5 py-1 font-mono text-[10px] font-medium text-ink-light hover:text-amber-accent"
                >
                  Focus part in 3D
                </button>
              </div>
            </div>
            <button
              type="button"
              data-begin-disassembly
              onClick={onBegin}
              className="btn-creative btn-creative-active w-full cursor-pointer px-3 py-2.5 text-[12.5px] font-semibold"
            >
              Start taking it apart →
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {scenario.candidates.map((candidate) => {
              const wrong = state.wrongDiagnoses.includes(candidate.id)
              return (
                <div key={candidate.id}>
                  <button
                    type="button"
                    data-diagnosis-candidate={candidate.id}
                    disabled={wrong}
                    onClick={() => onChooseDiagnosis(candidate)}
                    className={cn(
                      'w-full rounded-xl border px-3 py-2.5 text-left text-[12.5px] font-medium leading-snug transition-colors',
                      wrong
                        ? 'cursor-not-allowed border-[#f1d4c4] bg-[#fdf6f1] text-ink-muted opacity-80'
                        : 'cursor-pointer border-obsidian-border bg-white text-ink-light hover:border-[#bcd0fe] hover:bg-[#f8fbff]',
                    )}
                  >
                    {toBeginnerText(candidate.label)}
                  </button>
                  {wrong && (
                    <p className="mt-1.5 rounded-lg bg-[#fdf6f1] px-2.5 py-2 text-[11.5px] leading-relaxed text-[#8a4a17]">
                      {toBeginnerText(candidate.feedback)}
                    </p>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

interface StepCardProps {
  step: TrainingStep
  indexInStage: number
  state: TrainingState
  activeBoltNumber: number | null
  onAnswerQuiz: (optionIndex: number) => void
  onAction: () => void
  onFocusDetail: (detailName: string) => void
}

function StepCard({
  step,
  indexInStage,
  state,
  activeBoltNumber,
  onAnswerQuiz,
  onAction,
  onFocusDetail,
}: StepCardProps) {
  const quiz = step.quiz
  const locked = isStepQuizLocked(state, step)
  const chosen = quiz ? state.quizAnswers[step.id] : undefined
  const solved = quiz ? Boolean(state.quizSolved[step.id]) : false
  const pickedWrong = Boolean(quiz) && chosen !== undefined && chosen !== quiz?.answer
  const required = Math.max(1, step.count ?? 1)
  const isLastAction = state.fastenerProgress + 1 >= required
  const actionLabel = toBeginnerText(step.actionLabel ?? 'Finish this step')
  const buttonText =
    step.count && step.count > 1
      ? `${actionLabel} · ${state.fastenerProgress + 1} of ${step.count}${isLastAction ? ' →' : ''}`
      : `${actionLabel}${isLastAction ? ' →' : ''}`

  return (
    <div
      data-step-id={step.id}
      data-step-count={step.count ?? 1}
      className="rounded-2xl border border-[#bcd0fe] bg-white p-3 shadow-[0_8px_24px_rgba(37,99,235,0.08)]"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <Pill className={KIND_TONES[step.kind]}>{KIND_LABELS[step.kind]}</Pill>
        <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-muted">
          Step {indexInStage + 1}
        </span>
        {step.basis === 'schematic' && (
          <Pill className="bg-[#f1efe8] text-ink-muted">practice model</Pill>
        )}
        {step.count && step.count > 1 && (
          <Pill className="ml-auto bg-[#fff1de] text-[#9a5b0b]">
            {activeBoltNumber ? `Next #${activeBoltNumber} · ` : ''}
            {step.count}×
          </Pill>
        )}
        {step.detailName && (
          <button
            type="button"
            onClick={() => onFocusDetail(step.detailName as string)}
            className="ml-auto cursor-pointer font-mono text-[9px] font-medium uppercase tracking-[0.1em] text-amber-accent hover:underline"
          >
            Focus 3D
          </button>
        )}
      </div>

      <h3 className="mt-2 text-[14px] font-semibold leading-snug tracking-[-0.01em] text-ink-light">
        {toBeginnerText(step.title)}
      </h3>
      <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-light">
        {toBeginnerText(step.instruction)}
      </p>

      {(step.tool || step.spec || step.torque || step.basis === 'schematic') && (
        <dl className="mt-2.5 flex flex-col gap-1.5 rounded-xl bg-[#f7f6f2] p-2.5">
          {step.tool && <MetaRow label="You need" value={toBeginnerText(step.tool)} />}
          {step.spec && <MetaRow label="Spec" value={step.spec} />}
          {step.torque && <MetaRow label="Tighten" value={toBeginnerText(step.torque)} />}
          {step.basis === 'schematic' && (
            <MetaRow label="Note" value="This part is shown for practice and may differ on a real robot." />
          )}
        </dl>
      )}

      <div className="mt-2.5 rounded-xl border-l-2 border-amber-accent bg-[#f4f8ff] px-3 py-2.5">
        <div className="font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-amber-accent">
          Why this helps
        </div>
        <p className="mt-1 text-[12px] leading-relaxed text-ink-light">
          {toBeginnerText(step.why)}
        </p>
      </div>

      {step.warning && (
        <div className="mt-2 flex gap-2 rounded-xl border border-[#f2ddc9] bg-[#fdf7f1] px-3 py-2.5 text-[11.5px] leading-relaxed text-[#8a4a17]">
          <AlertIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{toBeginnerText(step.warning)}</span>
        </div>
      )}

      {quiz && (
        <div
          className={cn(
            'mt-2.5 rounded-xl border p-3',
            solved ? 'border-[#cfe3d2] bg-[#f5faf5]' : 'border-[#d9e4fb] bg-[#f8fbff]',
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-amber-accent">
              Checkpoint
            </span>
            {solved && (
              <span className="inline-flex items-center gap-1 font-mono text-[9px] font-semibold uppercase tracking-[0.1em] text-status-ok">
                <CheckIcon className="h-3 w-3" />
                Cleared
              </span>
            )}
          </div>
          <p className="mt-1.5 text-[12.5px] font-medium leading-snug text-ink-light">
            {toBeginnerText(quiz.prompt)}
          </p>
          <div className="mt-2 flex flex-col gap-1.5">
            {quiz.options.map((option, optionIndex) => {
              const picked = chosen === optionIndex
              const isCorrect = optionIndex === quiz.answer
              return (
                <button
                  key={option}
                  type="button"
                  data-quiz-option={optionIndex}
                  disabled={solved}
                  onClick={() => onAnswerQuiz(optionIndex)}
                  className={cn(
                    'flex w-full items-start gap-2 rounded-lg border px-2.5 py-2 text-left text-[12px] leading-snug transition-colors',
                    solved && isCorrect
                      ? 'cursor-default border-status-ok/40 bg-white text-ink-light'
                      : picked && !solved
                        ? 'cursor-pointer border-[#e7b99c] bg-[#fdf6f1] text-[#8a4a17]'
                        : solved
                          ? 'cursor-default border-obsidian-border bg-white/60 text-ink-muted opacity-60'
                          : 'cursor-pointer border-obsidian-border bg-white text-ink-light hover:border-[#bcd0fe]',
                  )}
                >
                  <span
                    className={cn(
                      'mt-px flex h-4 w-4 shrink-0 items-center justify-center rounded-full font-mono text-[9px] font-semibold',
                      solved && isCorrect
                        ? 'bg-status-ok text-white'
                        : 'bg-[#f0eee8] text-ink-muted',
                    )}
                  >
                    {solved && isCorrect ? (
                      <CheckIcon className="h-2.5 w-2.5" />
                    ) : (
                      String.fromCharCode(65 + optionIndex)
                    )}
                  </span>
                  <span>{toBeginnerText(option)}</span>
                </button>
              )
            })}
          </div>
          {pickedWrong && !solved && (
            <p className="mt-2 text-[11.5px] leading-relaxed text-[#8a4a17]">
              Not quite — re-read the step and try again.
            </p>
          )}
          {solved && (
            <p className="mt-2 border-t border-[#cfe3d2] pt-2 text-[11.5px] leading-relaxed text-ink-light">
              {toBeginnerText(quiz.explanation)}
            </p>
          )}
        </div>
      )}

      <div className="mt-3">
        {step.count && step.count > 1 && (
          <div className="mb-2 flex items-center gap-1.5">
            {Array.from({ length: step.count }, (_, index) => (
              <span
                key={index}
                className={cn(
                  'h-1.5 flex-1 rounded-full transition-colors',
                  index < state.fastenerProgress ? 'bg-amber-accent' : 'bg-[#e8e5dc]',
                )}
              />
            ))}
            <span className="ml-1 shrink-0 font-mono text-[10px] tabular-nums text-ink-muted">
              {state.fastenerProgress}/{step.count}
            </span>
          </div>
        )}
        <button
          type="button"
          data-step-action
          disabled={locked}
          onClick={onAction}
          className={cn(
            'btn-creative flex w-full items-center justify-center gap-2 px-3 py-2.5 text-[12.5px] font-semibold',
            locked ? 'cursor-not-allowed opacity-45' : 'btn-creative-active cursor-pointer',
          )}
        >
          {buttonText}
        </button>
        {locked && (
          <p className="mt-1.5 text-center font-mono text-[9px] uppercase tracking-[0.1em] text-ink-muted">
            Clear the checkpoint to unlock this step
          </p>
        )}
      </div>
    </div>
  )
}

function StepRecap({ step }: { step: TrainingStep }) {
  return (
    <details className="group rounded-xl border border-obsidian-border bg-[#faf9f6] px-3 py-2">
      <summary className="flex cursor-pointer list-none items-center gap-2 text-[12px] font-medium text-ink-muted [&::-webkit-details-marker]:hidden">
        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-status-ok/15 text-status-ok">
          <CheckIcon className="h-2.5 w-2.5" />
        </span>
        <span className="min-w-0 flex-1 truncate">{toBeginnerText(step.title)}</span>
        <ChevronDownIcon className="h-3 w-3 shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      <div className="mt-2 flex flex-col gap-1.5 border-t border-obsidian-border pt-2">
        <p className="text-[12px] leading-relaxed text-ink-muted">
          {toBeginnerText(step.instruction)}
        </p>
        <p className="text-[11.5px] leading-relaxed text-ink-muted">
          <span className="font-semibold text-ink-light">Why: </span>
          {toBeginnerText(step.why)}
        </p>
      </div>
    </details>
  )
}

interface ScenarioViewProps extends TrainingPanelProps {
  scenario: TrainingScenario
  onBack: () => void
  onNext: (scenarioId: string) => void
}

function ScenarioView({
  scenario,
  onBack,
  onNext,
  onFocusDetail,
  onExplodeChange,
  onDisassemblyChange,
  onJog,
  onResetJoints,
  onOpenCamera,
  onNotify,
}: ScenarioViewProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const [state, dispatch] = useReducer(trainingReducer, scenario, (value) =>
    loadTrainingState(value),
  )
  const [reopenKey, setReopenKey] = useState(0)

  const flat = useMemo(() => flattenSteps(scenario), [scenario])
  const total = flat.length
  const current = getCurrentStep(state, scenario)
  const finished = isTrainingFinished(state, scenario)
  const phaseIndex = getPhaseIndex(state, scenario)
  const completed = completedStepCount(state, scenario)
  const disassembly = useMemo(() => computeDisassemblyVisuals(state, scenario), [state, scenario])
  const lastFocusedKey = useRef<string>('')
  const finishedRef = useRef(finished)

  useEffect(() => {
    saveTrainingState(state)
  }, [state])

  useEffect(() => {
    const root = rootRef.current
    if (!root || root.getClientRects().length === 0) return
    onDisassemblyChange(disassembly)
  }, [disassembly, onDisassemblyChange])

  useEffect(() => {
    return () => {
      onDisassemblyChange(EMPTY_DISASSEMBLY_VISUALS)
    }
  }, [onDisassemblyChange])

  // Keep the 3D view in sync with the active step (only when this copy is visible).
  useEffect(() => {
    if (!current) return
    const root = rootRef.current
    if (!root || root.getClientRects().length === 0) return
    const key = `${scenario.id}:${current.step.id}`
    if (lastFocusedKey.current === key) return
    lastFocusedKey.current = key
    if (current.step.detailName) onFocusDetail(current.step.detailName)
    if (current.step.explode !== undefined) onExplodeChange(current.step.explode)
  }, [current, scenario.id, onFocusDetail, onExplodeChange])

  useEffect(() => {
    if (finished && !finishedRef.current) {
      onNotify('Lesson complete — problem found, fixed and checked')
    }
    finishedRef.current = finished
  }, [finished, onNotify])

  const handleBack = () => {
    onResetJoints()
    onExplodeChange(false)
    onBack()
  }

  const handleReset = () => {
    dispatch({ type: 'RESET' })
    lastFocusedKey.current = ''
    setReopenKey((key) => key + 1)
    onResetJoints()
    onExplodeChange(false)
    onNotify('Lesson reset — back to the problem report')
  }

  const handleRunCheck = (check: DiagnosticCheck) => {
    dispatch({ type: 'RUN_CHECK', checkId: check.id })
    if (check.detailName) onFocusDetail(check.detailName)
    if (check.jog) onJog(check.jog.joint, check.jog.degrees)
    const remaining = scenario.checks.filter(
      (item) => item.id !== check.id && !state.checksDone.includes(item.id),
    ).length
    onNotify(
      remaining === 0
        ? 'All checks complete — choose what is wrong'
        : `Check complete · ${remaining} check${remaining === 1 ? '' : 's'} left`,
    )
  }

  const handleChooseDiagnosis = (candidate: FaultCandidate) => {
    if (state.wrongDiagnoses.includes(candidate.id) || state.diagnosis) return
    dispatch({ type: 'CHOOSE_DIAGNOSIS', candidateId: candidate.id })
    onNotify(
      candidate.correct
        ? 'Correct — start taking it apart when ready'
        : 'Not that one — read the finding and try again',
    )
  }

  const handleBegin = () => {
    onResetJoints()
    dispatch({ type: 'BEGIN_DISASSEMBLY' })
    onNotify('Take-apart steps started — follow each step in the 3D view')
  }

  const handleAnswerQuiz = (optionIndex: number) => {
    if (!current?.step.quiz || state.quizSolved[current.step.id]) return
    dispatch({ type: 'ANSWER_QUIZ', stepId: current.step.id, optionIndex })
    if (optionIndex === current.step.quiz.answer) onNotify('Checkpoint cleared')
  }

  const handleStepAction = () => {
    if (!current || isStepQuizLocked(state, current.step)) return
    const required = Math.max(1, current.step.count ?? 1)
    const completes = state.fastenerProgress + 1 >= required
    dispatch({ type: 'STEP_ACTION' })
    if (completes) onNotify(`Step complete · ${toBeginnerText(current.step.title)}`)
  }

  const currentIndex = TRAINING_STAGES.findIndex((stage) => stage === current?.stage)
  const previousStages = currentIndex > 0 ? TRAINING_STAGES.slice(0, currentIndex) : []
  const stageFlat = current ? flat.filter((item) => item.stage === current.stage) : []
  const stageDone = current
    ? stageFlat.filter((item) => item.index < state.activeStepIndex).length
    : 0
  const stagePercent = stageFlat.length > 0 ? (stageDone / stageFlat.length) * 100 : 0
  const nextScenario = TRAINING_SCENARIOS[(TRAINING_SCENARIOS.findIndex((item) => item.id === scenario.id) + 1) % TRAINING_SCENARIOS.length]

  return (
    <div
      ref={rootRef}
      data-training-scenario={scenario.id}
      data-phase={phaseIndex}
      className="pointer-events-auto flex flex-col gap-3.5"
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleBack}
          className="cursor-pointer rounded-full border border-obsidian-border bg-white px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-ink-muted transition-colors hover:border-[#bcd0fe] hover:text-amber-accent"
        >
          ← All lessons
        </button>
        <div className="flex items-center gap-1.5">
          <Pill className="bg-amber-tint text-amber-accent">{scenario.faultCode}</Pill>
          <button
            type="button"
            onClick={handleReset}
            aria-label="Reset lab"
            title="Reset lab"
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-obsidian-border bg-white text-ink-muted transition-colors hover:text-amber-accent"
          >
            <ResetIcon className="h-3 w-3" />
          </button>
        </div>
      </div>

      <div>
        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-ink-muted">
          <Pill className="bg-[#171717] text-white">
            {scenario.joint === 'BASE' ? 'Base' : scenario.joint}
          </Pill>
          <span>{beginnerDifficulty(scenario.difficulty)}</span>
          <span>·</span>
          <span>{scenario.durationMin} min</span>
          <span>·</span>
          <span>+{total} steps</span>
        </div>
        <h2 className="mt-1.5 text-[17px] font-semibold leading-snug tracking-[-0.02em] text-ink-light">
          {toBeginnerText(scenario.title)}
        </h2>
        <p className="mt-1 text-[12px] leading-relaxed text-ink-muted">
          {toBeginnerText(scenario.subtitle)}
        </p>
      </div>

      <div>
        <div className="flex gap-1">
          {PHASE_LABELS.map((label, index) => (
            <span
              key={label}
              title={label}
              className={cn(
                'h-1.5 flex-1 rounded-full transition-colors',
                index < phaseIndex || finished
                  ? 'bg-[#93b4fa]'
                  : index === phaseIndex
                    ? 'bg-amber-accent'
                    : 'bg-[#eceae3]',
              )}
            />
          ))}
        </div>
        <div className="mt-1.5 flex items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.12em] text-ink-muted">
          <span>
            {finished
              ? 'Lesson complete'
              : `Stage ${phaseIndex + 1} of 5 · ${PHASE_LABELS[phaseIndex]}`}
          </span>
          <span className="tabular-nums">
            {completed}/{total} steps
          </span>
        </div>
      </div>

      {phaseIndex === 0 && (
        <DiagnoseStage
          scenario={scenario}
          state={state}
          onRunCheck={handleRunCheck}
          onChooseDiagnosis={handleChooseDiagnosis}
          onBegin={handleBegin}
          onFocusDetail={onFocusDetail}
        />
      )}

      {finished ? (
        <div className="flex flex-col gap-3">
          <div className="rounded-2xl border border-[#cfe3d2] bg-[#f5faf5] p-4 text-center">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-status-ok text-white">
              <CheckIcon className="h-5 w-5" />
            </div>
            <div className="mt-2 font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-status-ok">
              Lesson complete
            </div>
            <div className="mt-1 text-[15px] font-semibold leading-snug text-ink-light">
              {toBeginnerText(scenario.title)}
            </div>
            <p className="mt-1 text-[12px] leading-relaxed text-ink-muted">
              {total} steps · problem found, fixed and checked.
            </p>
          </div>

          <div className="rounded-2xl border border-obsidian-border bg-[#f7f6f2] p-3">
            <div className="font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
              What was wrong
            </div>
            <p className="mt-1 text-[12.5px] leading-relaxed text-ink-light">
              {toBeginnerText(scenario.rootCause)}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="break-all rounded-full bg-white px-2 py-0.5 font-mono text-[9px] text-ink-muted">
                {scenario.faultDetailName}
              </span>
              <button
                type="button"
                onClick={() => onFocusDetail(scenario.faultDetailName)}
                className="btn-creative cursor-pointer px-2.5 py-1 font-mono text-[10px] font-medium text-ink-light hover:text-amber-accent"
              >
                Inspect part
              </button>
            </div>
          </div>

          <div>
            <div className="font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
              Remember this
            </div>
            <ul className="mt-1.5 flex flex-col gap-1.5">
              {scenario.takeaways.map((takeaway) => (
                <li key={takeaway} className="flex gap-2 text-[12px] leading-relaxed text-ink-muted">
                  <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-amber-accent" />
                  <span>{toBeginnerText(takeaway)}</span>
                </li>
              ))}
            </ul>
          </div>

          <button
            type="button"
            onClick={onOpenCamera}
            className="btn-creative flex w-full cursor-pointer items-center justify-center gap-2 px-3 py-2.5 text-[12.5px] font-semibold text-ink-light"
          >
            <CameraIcon className="h-3.5 w-3.5 text-amber-accent" />
            Log repair in AR Camera
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="btn-creative flex flex-1 cursor-pointer items-center justify-center gap-1.5 px-3 py-2.5 text-[12px] font-medium text-ink-light"
            >
              <ResetIcon className="h-3.5 w-3.5" />
              Try again
            </button>
            <button
              type="button"
              onClick={() => {
                onResetJoints()
                onExplodeChange(false)
                onNext(nextScenario.id)
              }}
              className="btn-creative btn-creative-active flex flex-1 cursor-pointer items-center justify-center px-3 py-2.5 text-[12px] font-semibold"
            >
              Next lesson →
            </button>
          </div>
        </div>
      ) : (
        current && (
          <div className="flex flex-col gap-2.5" key={reopenKey}>
            {previousStages.length > 0 && (
              <div className="flex flex-col gap-1.5">
                {previousStages.map((stage) => {
                  const stageAll = flat.filter((item) => item.stage === stage)
                  return (
                    <div
                      key={stage}
                      className="flex items-center justify-between rounded-xl border border-obsidian-border bg-[#faf9f6] px-3 py-2"
                    >
                      <span className="inline-flex items-center gap-1.5 font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                        <CheckIcon className="h-3 w-3 text-status-ok" />
                        {STAGE_LABELS[stage]}
                      </span>
                      <span className="font-mono text-[9px] tabular-nums text-ink-muted">
                        {stageAll.length}/{stageAll.length}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}

            <div className="rounded-2xl border border-obsidian-border bg-[#f7f6f2] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-amber-accent">
                  {STAGE_LABELS[current.stage]}
                </span>
                <span className="font-mono text-[10px] tabular-nums text-ink-muted">
                  Step {current.indexInStage + 1} of {current.stageTotal}
                  {disassembly.removedDetails.length > 0
                    ? ` · ${disassembly.removedDetails.length} removed`
                    : ''}
                </span>
              </div>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-[#e8e5dc]">
                <div
                  className="h-full rounded-full bg-amber-accent transition-[width] duration-300"
                  style={{ width: `${stagePercent}%` }}
                />
              </div>
              <p className="mt-2 text-[11.5px] leading-relaxed text-ink-muted">
                {STAGE_INTROS[current.stage]}
              </p>
            </div>

            <div className="flex flex-col gap-2">
              {stageFlat.map((item) => {
                if (item.index < state.activeStepIndex) {
                  return <StepRecap key={item.step.id} step={item.step} />
                }
                if (item.index === state.activeStepIndex) {
                  return (
                    <StepCard
                      key={item.step.id}
                      step={item.step}
                      indexInStage={item.indexInStage}
                      state={state}
                      activeBoltNumber={disassembly.activeBoltNumber}
                      onAnswerQuiz={handleAnswerQuiz}
                      onAction={handleStepAction}
                      onFocusDetail={onFocusDetail}
                    />
                  )
                }
                return (
                  <div
                    key={item.step.id}
                    className="flex items-center gap-2 rounded-xl border border-dashed border-[#e6e3da] px-3 py-2 opacity-70"
                  >
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-obsidian-border font-mono text-[9px] text-ink-muted">
                      {item.indexInStage + 1}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[12px] text-ink-muted">
                      {toBeginnerText(item.step.title)}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        )
      )}

      <p className="border-t border-obsidian-border pt-2.5 text-[11px] leading-relaxed text-ink-muted">
        Practice only — no commands are sent to a real robot. On a real robot, work with a trained
        supervisor and follow the safety, oil and tightening instructions in its manual.
      </p>
    </div>
  )
}

export function TrainingPanel(props: TrainingPanelProps) {
  const [activeId, setActiveId] = useState<string | null>(() => loadActiveScenarioId())
  const scenario = activeId ? TRAINING_SCENARIOS.find((item) => item.id === activeId) : undefined

  const handleOpen = (scenarioId: string) => {
    saveActiveScenarioId(scenarioId)
    setActiveId(scenarioId)
  }

  const handleBack = () => {
    saveActiveScenarioId(null)
    setActiveId(null)
  }

  if (!scenario) {
    return <LibraryView onOpen={handleOpen} onFocusDetail={props.onFocusDetail} />
  }

  return (
    <ScenarioView
      key={scenario.id}
      {...props}
      scenario={scenario}
      onBack={handleBack}
      onNext={handleOpen}
    />
  )
}
