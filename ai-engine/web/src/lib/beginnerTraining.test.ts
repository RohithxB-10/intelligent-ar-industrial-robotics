import { describe, expect, it } from 'vitest'
import { beginnerDifficulty, toBeginnerText } from './beginnerTraining'

describe('beginner training language', () => {
  it('replaces specialist terms with beginner-friendly wording', () => {
    expect(
      toBeginnerText('Jog J6 and check flange runout after lockout-tagout.'),
    ).toBe('Move slowly J6 and check mounting plate wobble after safety lock.')
    expect(toBeginnerText('Torque the O-ring flange bolts in a cross pattern.')).toBe(
      'Tighten to the manual setting the rubber seal mounting plate bolts in a star pattern (opposite sides).',
    )
  })

  it('uses encouraging difficulty labels', () => {
    expect(beginnerDifficulty('Foundation')).toBe('Start here')
    expect(beginnerDifficulty('Advanced')).toBe('Challenge')
  })
})
