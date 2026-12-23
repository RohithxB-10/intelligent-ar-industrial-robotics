import { describe, expect, it } from 'vitest'
import { COMPONENT_DETAIL_BY_NAME } from './components'
import { getTrainingScenario, stageSteps, TRAINING_SCENARIOS } from './training'

describe('training scenarios', () => {
  it('has well-formed, uniquely identified fault labs', () => {
    expect(TRAINING_SCENARIOS.length).toBeGreaterThanOrEqual(4)
    const ids = new Set(TRAINING_SCENARIOS.map((scenario) => scenario.id))
    const codes = new Set(TRAINING_SCENARIOS.map((scenario) => scenario.faultCode))
    expect(ids.size).toBe(TRAINING_SCENARIOS.length)
    expect(codes.size).toBe(TRAINING_SCENARIOS.length)

    for (const scenario of TRAINING_SCENARIOS) {
      expect(scenario.symptoms.length).toBeGreaterThanOrEqual(2)
      expect(scenario.checks.length).toBeGreaterThanOrEqual(3)
      expect(scenario.candidates).toHaveLength(3)
      expect(scenario.candidates.filter((candidate) => candidate.correct)).toHaveLength(1)
      expect(scenario.takeaways.length).toBeGreaterThanOrEqual(3)
      expect(COMPONENT_DETAIL_BY_NAME.get(scenario.faultDetailName)?.joint).toBe(scenario.joint)

      const flat = [
        ...scenario.disassembly,
        ...scenario.repair,
        ...scenario.reassembly,
        ...scenario.verify,
      ]
      expect(scenario.disassembly.length).toBeGreaterThanOrEqual(3)
      expect(scenario.repair.length).toBeGreaterThanOrEqual(2)
      expect(scenario.reassembly.length).toBeGreaterThanOrEqual(2)
      expect(scenario.verify.length).toBeGreaterThanOrEqual(2)

      const stepIds = flat.map((step) => step.id)
      expect(new Set(stepIds).size).toBe(stepIds.length)

      for (const stage of ['disassembly', 'repair', 'reassembly', 'verify'] as const) {
        expect(stageSteps(scenario, stage)).toBe(scenario[stage])
        expect(scenario[stage].length).toBeGreaterThan(0)
      }
    }
  })

  it('references only real internal components for the scenario joint', () => {
    for (const scenario of TRAINING_SCENARIOS) {
      const items = [
        ...scenario.checks.map((check) => ({
          label: check.id,
          detailName: check.detailName,
        })),
        ...(['disassembly', 'repair', 'reassembly', 'verify'] as const).flatMap((stage) =>
          scenario[stage].map((step) => ({
            label: `${stage}/${step.id}`,
            detailName: step.detailName,
          })),
        ),
      ]

      for (const item of items) {
        if (!item.detailName) continue
        const record = COMPONENT_DETAIL_BY_NAME.get(item.detailName)
        expect(record, `${scenario.id} · ${item.label} · ${item.detailName}`).toBeDefined()
        expect(record?.joint, `${scenario.id} · ${item.label}`).toBe(scenario.joint)
      }
    }
  })

  it('matches fastener step counts and specs to the documented component data', () => {
    for (const scenario of TRAINING_SCENARIOS) {
      for (const stage of ['disassembly', 'repair', 'reassembly', 'verify'] as const) {
        for (const step of scenario[stage]) {
          if (step.count !== undefined) {
            expect(step.count, `${scenario.id}/${step.id}`).toBeGreaterThanOrEqual(1)
            expect(step.spec, `${scenario.id}/${step.id}`).toBeTruthy()
            expect(step.spec?.startsWith(`${step.count}×`), `${scenario.id}/${step.id}`).toBe(true)
            const record = step.detailName ? COMPONENT_DETAIL_BY_NAME.get(step.detailName) : undefined
            if (record?.count !== undefined) {
              expect(step.count, `${scenario.id}/${step.id} vs component data`).toBe(record.count)
            }
          }
          if (step.quiz) {
            expect(step.quiz.options.length).toBeGreaterThanOrEqual(2)
            expect(step.quiz.answer).toBeGreaterThanOrEqual(0)
            expect(step.quiz.answer).toBeLessThan(step.quiz.options.length)
            expect(step.quiz.explanation.length).toBeGreaterThan(20)
          }
        }
      }
    }
  })

  it('resolves scenarios by id and covers every robot assembly', () => {
    expect(getTrainingScenario('j5-wrist-bearing')?.joint).toBe('J5')
    expect(getTrainingScenario('does-not-exist')).toBeUndefined()
    const joints = new Set(TRAINING_SCENARIOS.map((scenario) => scenario.joint))
    expect([...joints].sort()).toEqual(['BASE', 'J1', 'J2', 'J3', 'J4', 'J5', 'J6'])
  })
})
