import { describe, expect, it } from 'vitest'
import { getTrainingScenario, TRAINING_SCENARIOS } from '../data/training'
import type { TrainingScenario } from '../data/training'
import {
  computeDisassemblyVisuals,
  createInitialTrainingState,
  crossPatternOrder,
  flattenSteps,
  getCurrentStep,
  getPhaseIndex,
  getProgressPercent,
  isDiagnosisUnlocked,
  isTrainingFinished,
  loadActiveScenarioId,
  loadTrainingState,
  sanitizeTrainingState,
  saveActiveScenarioId,
  saveTrainingState,
  trainingReducer,
} from './trainingEngine'
import type { StorageLike, TrainingAction, TrainingState } from './trainingEngine'

const j5 = getTrainingScenario('j5-wrist-bearing') as TrainingScenario

function run(state: TrainingState, ...actions: TrainingAction[]): TrainingState {
  return actions.reduce((current, action) => trainingReducer(current, action), state)
}

function diagnoseAllChecks(scenario: TrainingScenario, state: TrainingState): TrainingState {
  return scenario.checks.reduce(
    (current, check) => trainingReducer(current, { type: 'RUN_CHECK', checkId: check.id }),
    state,
  )
}

function playThrough(scenario: TrainingScenario): TrainingState {
  let state = createInitialTrainingState(scenario.id)
  state = diagnoseAllChecks(scenario, state)
  const correct = scenario.candidates.find((candidate) => candidate.correct)
  state = run(
    state,
    { type: 'CHOOSE_DIAGNOSIS', candidateId: correct?.id ?? '' },
    { type: 'BEGIN_DISASSEMBLY' },
  )

  const steps = flattenSteps(scenario)
  for (const { step } of steps) {
    if (step.quiz) {
      state = trainingReducer(state, {
        type: 'ANSWER_QUIZ',
        stepId: step.id,
        optionIndex: step.quiz.answer,
      })
    }
    const required = step.count ?? 1
    for (let i = 0; i < required; i += 1) {
      state = trainingReducer(state, { type: 'STEP_ACTION' })
    }
  }
  return state
}

function memoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value)
    },
    removeItem: (key) => {
      data.delete(key)
    },
  }
}

describe('training engine', () => {
  it('locks diagnosis until every check has been run', () => {
    let state = createInitialTrainingState(j5.id)
    expect(isDiagnosisUnlocked(state, j5)).toBe(false)
    expect(getPhaseIndex(state, j5)).toBe(0)

    state = run(state, { type: 'CHOOSE_DIAGNOSIS', candidateId: 'c-bearing' })
    expect(state.diagnosis).toBeNull()

    state = diagnoseAllChecks(j5, state)
    expect(isDiagnosisUnlocked(state, j5)).toBe(true)

    state = run(state, { type: 'CHOOSE_DIAGNOSIS', candidateId: 'c-bearing' })
    expect(state.diagnosis).toBe('c-bearing')
    expect(state.started).toBe(false)
    expect(getCurrentStep(state, j5)).toBeNull()

    state = run(state, { type: 'BEGIN_DISASSEMBLY' })
    expect(state.started).toBe(true)
    expect(getCurrentStep(state, j5)?.step.id).toBe(j5.disassembly[0].id)
    expect(getPhaseIndex(state, j5)).toBe(1)
  })

  it('records wrong diagnoses with feedback and ignores duplicates', () => {
    let state = diagnoseAllChecks(j5, createInitialTrainingState(j5.id))
    state = run(state, { type: 'CHOOSE_DIAGNOSIS', candidateId: 'c-damper' })
    expect(state.diagnosis).toBeNull()
    expect(state.wrongDiagnoses).toEqual(['c-damper'])

    state = run(state, { type: 'CHOOSE_DIAGNOSIS', candidateId: 'c-damper' })
    expect(state.wrongDiagnoses).toEqual(['c-damper'])
    expect(state.diagnosis).toBeNull()
  })

  it('steps through each fastener one at a time and advances after the last', () => {
    let state = diagnoseAllChecks(j5, createInitialTrainingState(j5.id))
    state = run(
      state,
      { type: 'CHOOSE_DIAGNOSIS', candidateId: 'c-bearing' },
      { type: 'BEGIN_DISASSEMBLY' },
    )

    const steps = flattenSteps(j5)
    // Step 0 is the lockout step (single completion).
    state = trainingReducer(state, { type: 'STEP_ACTION' })
    expect(state.activeStepIndex).toBe(1)
    // Step 1 is the drain step (single completion).
    state = trainingReducer(state, { type: 'STEP_ACTION' })
    expect(state.activeStepIndex).toBe(2)

    const boltStep = steps[2]
    expect(boltStep.step.id).toBe('j5-wrist-bolts')
    expect(boltStep.step.count).toBe(5)
    for (let i = 1; i < 5; i += 1) {
      state = trainingReducer(state, { type: 'STEP_ACTION' })
      expect(state.fastenerProgress).toBe(i)
      expect(state.activeStepIndex).toBe(2)
    }
    state = trainingReducer(state, { type: 'STEP_ACTION' })
    expect(state.fastenerProgress).toBe(0)
    expect(state.activeStepIndex).toBe(3)
    expect(steps[3].step.id).toBe('j5-washers')
  })

  it('requires a correct checkpoint quiz before the step can be completed', () => {
    let state = diagnoseAllChecks(j5, createInitialTrainingState(j5.id))
    state = run(
      state,
      { type: 'CHOOSE_DIAGNOSIS', candidateId: 'c-bearing' },
      { type: 'BEGIN_DISASSEMBLY' },
    )
    // Move to the O-ring step (index 5), the first step with a quiz.
    const flat = flattenSteps(j5)
    const quizIndex = flat.findIndex((item) => item.step.quiz)
    expect(quizIndex).toBe(5)
    for (let i = 0; i < quizIndex; i += 1) {
      const step = flat[i].step
      const required = step.count ?? 1
      for (let n = 0; n < required; n += 1) {
        state = trainingReducer(state, { type: 'STEP_ACTION' })
      }
    }
    const quizStep = flat[quizIndex].step
    expect(getCurrentStep(state, j5)?.step.id).toBe(quizStep.id)

    // Blocked until the quiz is solved.
    state = trainingReducer(state, { type: 'STEP_ACTION' })
    expect(state.activeStepIndex).toBe(quizIndex)

    state = trainingReducer(state, {
      type: 'ANSWER_QUIZ',
      stepId: quizStep.id,
      optionIndex: 1,
    })
    expect(state.quizSolved[quizStep.id]).toBeUndefined()
    expect(state.quizAnswers[quizStep.id]).toBe(1)
    state = trainingReducer(state, { type: 'STEP_ACTION' })
    expect(state.activeStepIndex).toBe(quizIndex)

    state = trainingReducer(state, {
      type: 'ANSWER_QUIZ',
      stepId: quizStep.id,
      optionIndex: quizStep.quiz?.answer ?? 0,
    })
    expect(state.quizSolved[quizStep.id]).toBe(true)
    state = trainingReducer(state, { type: 'STEP_ACTION' })
    expect(state.activeStepIndex).toBe(quizIndex + 1)
  })

  it('completes every fault lab end to end', () => {
    for (const scenario of TRAINING_SCENARIOS) {
      const finished = playThrough(scenario)
      const total = flattenSteps(scenario).length
      expect(isTrainingFinished(finished, scenario), scenario.id).toBe(true)
      expect(finished.activeStepIndex, scenario.id).toBe(total)
      expect(getPhaseIndex(finished, scenario), scenario.id).toBe(5)
      expect(getProgressPercent(finished, scenario), scenario.id).toBe(100)
      expect(getCurrentStep(finished, scenario), scenario.id).toBeNull()
    }
  })

  it('resets a lab back to its initial state', () => {
    let state = diagnoseAllChecks(j5, createInitialTrainingState(j5.id))
    state = run(
      state,
      { type: 'CHOOSE_DIAGNOSIS', candidateId: 'c-bearing' },
      { type: 'BEGIN_DISASSEMBLY' },
      { type: 'STEP_ACTION' },
    )
    const reset = trainingReducer(state, { type: 'RESET' })
    expect(reset).toEqual(createInitialTrainingState(j5.id))
  })

  it('sanitizes corrupt or tampered persisted state', () => {
    const base = sanitizeTrainingState('nonsense', j5)
    expect(base).toEqual(createInitialTrainingState(j5.id))

    const clamped = sanitizeTrainingState(
      {
        checksDone: ['j5-lube-check', 'j5-lube-check', 'not-a-check'],
        diagnosis: 'c-damper',
        wrongDiagnoses: ['c-damper', 'bogus'],
        started: true,
        activeStepIndex: 999,
        fastenerProgress: 99,
        quizAnswers: { nope: 2 },
        quizSolved: { nope: true },
      },
      j5,
    )
    expect(clamped.checksDone).toEqual(['j5-lube-check'])
    expect(clamped.diagnosis).toBeNull()
    expect(clamped.wrongDiagnoses).toEqual(['c-damper'])
    expect(clamped.started).toBe(false)
    expect(clamped.activeStepIndex).toBe(0)
    expect(clamped.fastenerProgress).toBe(0)
    expect(clamped.quizAnswers).toEqual({})

    // A completed quiz must match the correct option to be trusted.
    const forged = sanitizeTrainingState(
      {
        quizAnswers: { 'j5-oring': 2 },
        quizSolved: { 'j5-oring': true },
      },
      j5,
    )
    expect(forged.quizSolved).toEqual({})

    const valid = sanitizeTrainingState(
      {
        quizAnswers: { 'j5-oring': 0 },
        quizSolved: { 'j5-oring': true },
      },
      j5,
    )
    expect(valid.quizSolved).toEqual({ 'j5-oring': true })
  })

  it('persists per-lab progress and the active lab id', () => {
    const storage = memoryStorage()
    expect(loadTrainingState(j5, storage)).toEqual(createInitialTrainingState(j5.id))

    const finished = playThrough(j5)
    saveTrainingState(finished, storage)
    expect(loadTrainingState(j5, storage)).toEqual(finished)

    storage.setItem('roboviz.training.v1.j5-wrist-bearing', '{broken json')
    expect(loadTrainingState(j5, storage)).toEqual(createInitialTrainingState(j5.id))

    saveActiveScenarioId('j5-wrist-bearing', storage)
    expect(loadActiveScenarioId(storage)).toBe('j5-wrist-bearing')

    saveActiveScenarioId('unknown-lab', storage)
    expect(loadActiveScenarioId(storage)).toBeNull()

    saveActiveScenarioId(null, storage)
    expect(loadActiveScenarioId(storage)).toBeNull()
  })

  it('tracks cross-pattern bolt unscrewing, removal, and reassembly visuals', () => {
    expect(crossPatternOrder(4)).toEqual([1, 3, 2, 4])
    expect(crossPatternOrder(5)).toEqual([1, 3, 5, 2, 4])
    expect(crossPatternOrder(6)).toEqual([1, 4, 2, 5, 3, 6])
    expect(new Set(crossPatternOrder(24)).size).toBe(24)

    let state = diagnoseAllChecks(j5, createInitialTrainingState(j5.id))
    state = run(
      state,
      { type: 'CHOOSE_DIAGNOSIS', candidateId: 'c-bearing' },
      { type: 'BEGIN_DISASSEMBLY' },
      { type: 'STEP_ACTION' }, // lockout
      { type: 'STEP_ACTION' }, // drain
    )

    // First bolt prompt (0 of 5 loosened).
    let visuals = computeDisassemblyVisuals(state, j5)
    expect(visuals.boltStates['J5_bolts_wrist_mount']).toEqual({
      hiddenIndices: [],
      activeIndex: 1,
    })

    // Loosen 2 bolts -> bolts 1 and 3 hidden, next is bolt 5.
    state = run(state, { type: 'STEP_ACTION' }, { type: 'STEP_ACTION' })
    visuals = computeDisassemblyVisuals(state, j5)
    expect(visuals.boltStates['J5_bolts_wrist_mount']).toEqual({
      hiddenIndices: [1, 3],
      activeIndex: 5,
    })
    expect(visuals.removedDetails).not.toContain('J5_bolts_wrist_mount')

    // Finish remaining 3 bolts -> entire group marked removed.
    state = run(state, { type: 'STEP_ACTION' }, { type: 'STEP_ACTION' }, { type: 'STEP_ACTION' })
    visuals = computeDisassemblyVisuals(state, j5)
    expect(visuals.removedDetails).toContain('J5_bolts_wrist_mount')
  })
})
