import {
  getTrainingScenario,
  type TrainingScenario,
  type TrainingStage,
  type TrainingStep,
} from '../data/training'

export const TRAINING_STAGES: TrainingStage[] = ['disassembly', 'repair', 'reassembly', 'verify']

export const STAGE_LABELS: Record<TrainingStage, string> = {
  disassembly: 'Take apart',
  repair: 'Fix',
  reassembly: 'Put back',
  verify: 'Check',
}

export const PHASE_LABELS = ['Find the problem', 'Take apart', 'Fix', 'Put back', 'Check'] as const

export interface FlatStep {
  step: TrainingStep
  stage: TrainingStage
  /** Index in the whole scenario workflow. */
  index: number
  /** Zero-based index inside its stage. */
  indexInStage: number
  stageTotal: number
}

export function flattenSteps(scenario: TrainingScenario): FlatStep[] {
  const flat: FlatStep[] = []
  for (const stage of TRAINING_STAGES) {
    const steps = scenario[stage]
    steps.forEach((step, indexInStage) => {
      flat.push({ step, stage, index: flat.length, indexInStage, stageTotal: steps.length })
    })
  }
  return flat
}

export interface TrainingState {
  scenarioId: string
  checksDone: string[]
  diagnosis: string | null
  wrongDiagnoses: string[]
  started: boolean
  activeStepIndex: number
  fastenerProgress: number
  quizAnswers: Record<string, number>
  quizSolved: Record<string, boolean>
}

export function createInitialTrainingState(scenarioId: string): TrainingState {
  return {
    scenarioId,
    checksDone: [],
    diagnosis: null,
    wrongDiagnoses: [],
    started: false,
    activeStepIndex: 0,
    fastenerProgress: 0,
    quizAnswers: {},
    quizSolved: {},
  }
}

export type TrainingAction =
  | { type: 'RESET' }
  | { type: 'RUN_CHECK'; checkId: string }
  | { type: 'CHOOSE_DIAGNOSIS'; candidateId: string }
  | { type: 'BEGIN_DISASSEMBLY' }
  | { type: 'ANSWER_QUIZ'; stepId: string; optionIndex: number }
  | { type: 'STEP_ACTION' }

function scenarioOf(state: TrainingState): TrainingScenario | undefined {
  return getTrainingScenario(state.scenarioId)
}

export function isDiagnosisUnlocked(state: TrainingState, scenario: TrainingScenario): boolean {
  return scenario.checks.every((check) => state.checksDone.includes(check.id))
}

export function isTrainingFinished(state: TrainingState, scenario: TrainingScenario): boolean {
  const total = flattenSteps(scenario).length
  return total > 0 && state.started && state.activeStepIndex >= total
}

export function getCurrentStep(
  state: TrainingState,
  scenario: TrainingScenario,
): FlatStep | null {
  if (!state.started || !state.diagnosis) return null
  return flattenSteps(scenario)[state.activeStepIndex] ?? null
}

export function completedStepCount(state: TrainingState, scenario: TrainingScenario): number {
  return Math.min(state.activeStepIndex, flattenSteps(scenario).length)
}

/** 0 = diagnose, 1..4 = step stages, 5 = finished. */
export function getPhaseIndex(state: TrainingState, scenario: TrainingScenario): number {
  if (isTrainingFinished(state, scenario)) return 5
  if (!state.started || !state.diagnosis) return 0
  const current = getCurrentStep(state, scenario)
  if (!current) return 5
  return 1 + TRAINING_STAGES.indexOf(current.stage)
}

export function getProgressPercent(state: TrainingState, scenario: TrainingScenario): number {
  const totalSteps = flattenSteps(scenario).length
  const totalUnits = 1 + totalSteps
  let units = completedStepCount(state, scenario)
  if (state.diagnosis) {
    units += 1
  } else if (scenario.checks.length > 0) {
    units += (state.checksDone.length / scenario.checks.length) * 0.5
  }
  return Math.min(100, Math.round((units / totalUnits) * 100))
}

export function isStepQuizLocked(state: TrainingState, step: TrainingStep): boolean {
  return Boolean(step.quiz) && !state.quizSolved[step.id]
}

export function trainingReducer(state: TrainingState, action: TrainingAction): TrainingState {
  const scenario = scenarioOf(state)
  if (!scenario) return state

  switch (action.type) {
    case 'RESET':
      return createInitialTrainingState(state.scenarioId)

    case 'RUN_CHECK': {
      const known = scenario.checks.some((check) => check.id === action.checkId)
      if (!known || state.checksDone.includes(action.checkId)) return state
      return { ...state, checksDone: [...state.checksDone, action.checkId] }
    }

    case 'CHOOSE_DIAGNOSIS': {
      if (state.diagnosis || !isDiagnosisUnlocked(state, scenario)) return state
      const candidate = scenario.candidates.find((item) => item.id === action.candidateId)
      if (!candidate) return state
      if (candidate.correct) {
        return { ...state, diagnosis: candidate.id }
      }
      if (state.wrongDiagnoses.includes(candidate.id)) return state
      return { ...state, wrongDiagnoses: [...state.wrongDiagnoses, candidate.id] }
    }

    case 'BEGIN_DISASSEMBLY': {
      if (!state.diagnosis || state.started) return state
      return { ...state, started: true }
    }

    case 'ANSWER_QUIZ': {
      const flat = flattenSteps(scenario).find((item) => item.step.id === action.stepId)
      const quiz = flat?.step.quiz
      if (!quiz || state.quizSolved[action.stepId]) return state
      if (action.optionIndex < 0 || action.optionIndex >= quiz.options.length) return state
      const correct = action.optionIndex === quiz.answer
      return {
        ...state,
        quizAnswers: { ...state.quizAnswers, [action.stepId]: action.optionIndex },
        quizSolved: correct
          ? { ...state.quizSolved, [action.stepId]: true }
          : state.quizSolved,
      }
    }

    case 'STEP_ACTION': {
      if (!state.started || !state.diagnosis) return state
      const current = getCurrentStep(state, scenario)
      if (!current) return state
      if (isStepQuizLocked(state, current.step)) return state

      const required = Math.max(1, current.step.count ?? 1)
      const nextProgress = state.fastenerProgress + 1
      if (nextProgress < required) {
        return { ...state, fastenerProgress: nextProgress }
      }
      return {
        ...state,
        activeStepIndex: state.activeStepIndex + 1,
        fastenerProgress: 0,
      }
    }

    default:
      return state
  }
}

const STORAGE_PREFIX = 'roboviz.training.v1.'
const ACTIVE_SCENARIO_KEY = 'roboviz.training.active.v1'

export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

function defaultStorage(): StorageLike | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null
  } catch {
    return null
  }
}

export function sanitizeTrainingState(raw: unknown, scenario: TrainingScenario): TrainingState {
  const base = createInitialTrainingState(scenario.id)
  if (!raw || typeof raw !== 'object') return base
  const value = raw as Partial<TrainingState>

  const checkIds = new Set(scenario.checks.map((check) => check.id))
  const checksDone = Array.isArray(value.checksDone)
    ? [...new Set(value.checksDone.filter((id): id is string => typeof id === 'string' && checkIds.has(id)))]
    : []

  const candidateById = new Map(scenario.candidates.map((candidate) => [candidate.id, candidate]))
  const wrongDiagnoses = Array.isArray(value.wrongDiagnoses)
    ? [
        ...new Set(
          value.wrongDiagnoses.filter(
            (id): id is string =>
              typeof id === 'string' && candidateById.has(id) && !candidateById.get(id)?.correct,
          ),
        ),
      ]
    : []

  const chosen = typeof value.diagnosis === 'string' ? candidateById.get(value.diagnosis) : undefined
  const diagnosis = chosen?.correct ? chosen.id : null
  const started = Boolean(value.started && diagnosis)

  const flat = flattenSteps(scenario)
  let activeStepIndex =
    typeof value.activeStepIndex === 'number' && Number.isFinite(value.activeStepIndex)
      ? Math.max(0, Math.min(flat.length, Math.floor(value.activeStepIndex)))
      : 0
  if (!started) activeStepIndex = 0

  const stepIds = new Set(flat.map((item) => item.step.id))
  const quizAnswers: Record<string, number> = {}
  if (value.quizAnswers && typeof value.quizAnswers === 'object') {
    for (const [stepId, optionIndex] of Object.entries(value.quizAnswers)) {
      if (!stepIds.has(stepId) || typeof optionIndex !== 'number') continue
      if (!Number.isInteger(optionIndex) || optionIndex < 0) continue
      quizAnswers[stepId] = optionIndex
    }
  }
  const quizSolved: Record<string, boolean> = {}
  if (value.quizSolved && typeof value.quizSolved === 'object') {
    for (const [stepId, solved] of Object.entries(value.quizSolved)) {
      if (!stepIds.has(stepId) || solved !== true) continue
      const step = flat.find((item) => item.step.id === stepId)?.step
      if (step?.quiz && quizAnswers[stepId] === step.quiz.answer) quizSolved[stepId] = true
    }
  }

  const current = flat[activeStepIndex]?.step
  const required = current?.count ?? 0
  const maxProgress = required > 1 ? required - 1 : 0
  const fastenerProgress =
    typeof value.fastenerProgress === 'number' && Number.isFinite(value.fastenerProgress)
      ? Math.max(0, Math.min(maxProgress, Math.floor(value.fastenerProgress)))
      : 0

  return {
    ...base,
    checksDone,
    diagnosis,
    wrongDiagnoses,
    started,
    activeStepIndex,
    fastenerProgress,
    quizAnswers,
    quizSolved,
  }
}

export function loadTrainingState(
  scenario: TrainingScenario,
  storage: StorageLike | null = defaultStorage(),
): TrainingState {
  if (!storage) return createInitialTrainingState(scenario.id)
  try {
    const raw = storage.getItem(STORAGE_PREFIX + scenario.id)
    if (!raw) return createInitialTrainingState(scenario.id)
    return sanitizeTrainingState(JSON.parse(raw), scenario)
  } catch {
    return createInitialTrainingState(scenario.id)
  }
}

export function saveTrainingState(
  state: TrainingState,
  storage: StorageLike | null = defaultStorage(),
): void {
  if (!storage) return
  try {
    storage.setItem(STORAGE_PREFIX + state.scenarioId, JSON.stringify(state))
  } catch {
    // Storage full or blocked: progress simply stays in memory.
  }
}

export function loadActiveScenarioId(
  storage: StorageLike | null = defaultStorage(),
): string | null {
  if (!storage) return null
  try {
    const id = storage.getItem(ACTIVE_SCENARIO_KEY)
    return id && getTrainingScenario(id) ? id : null
  } catch {
    return null
  }
}

export function saveActiveScenarioId(
  scenarioId: string | null,
  storage: StorageLike | null = defaultStorage(),
): void {
  if (!storage) return
  try {
    if (scenarioId) storage.setItem(ACTIVE_SCENARIO_KEY, scenarioId)
    else storage.removeItem(ACTIVE_SCENARIO_KEY)
  } catch {
    // Ignore blocked storage.
  }
}

export interface BoltVisualState {
  hiddenIndices: number[]
  activeIndex: number | null
}

export interface DisassemblyVisuals {
  removedDetails: string[]
  boltStates: Record<string, BoltVisualState>
  activeBoltNumber: number | null
}

export const EMPTY_DISASSEMBLY_VISUALS: DisassemblyVisuals = {
  removedDetails: [],
  boltStates: {},
  activeBoltNumber: null,
}

/** Returns 1-based fastener indices in alternating cross/star pattern. */
export function crossPatternOrder(count: number): number[] {
  if (count <= 0) return []
  if (count <= 3) return Array.from({ length: count }, (_, i) => i + 1)

  const stride = Math.max(2, Math.floor(count / 2))
  const seen = new Set<number>()
  const order: number[] = []
  let idx = 0

  while (order.length < count) {
    if (!seen.has(idx)) {
      seen.add(idx)
      order.push(idx + 1)
      idx = (idx + stride) % count
    } else {
      idx = (idx + 1) % count
    }
  }
  return order
}

export function computeDisassemblyVisuals(
  state: TrainingState,
  scenario: TrainingScenario,
): DisassemblyVisuals {
  if (!state.started || !state.diagnosis) return EMPTY_DISASSEMBLY_VISUALS

  const flat = flattenSteps(scenario)
  const removed = new Set<string>()

  for (let i = 0; i < Math.min(state.activeStepIndex, flat.length); i += 1) {
    const { step } = flat[i]
    if (!step.detailName) continue
    if (step.kind === 'unscrew' || step.kind === 'remove') {
      removed.add(step.detailName)
    } else if (step.kind === 'replace' || step.kind === 'reassemble') {
      removed.delete(step.detailName)
    }
  }

  const boltStates: Record<string, BoltVisualState> = {}
  let activeBoltNumber: number | null = null
  const current = flat[state.activeStepIndex]

  if (current?.step.detailName && current.step.count && current.step.count > 1) {
    const { detailName, count, kind } = current.step
    const order = crossPatternOrder(count)
    const done = Math.max(0, Math.min(count - 1, state.fastenerProgress))
    const activeIndex = order[done] ?? null
    activeBoltNumber = activeIndex

    if (kind === 'unscrew') {
      removed.delete(detailName)
      boltStates[detailName] = {
        hiddenIndices: order.slice(0, done),
        activeIndex,
      }
    } else if (kind === 'reassemble') {
      removed.delete(detailName)
      boltStates[detailName] = {
        hiddenIndices: order.slice(done + 1),
        activeIndex,
      }
    }
  }

  return {
    removedDetails: [...removed],
    boltStates,
    activeBoltNumber,
  }
}
