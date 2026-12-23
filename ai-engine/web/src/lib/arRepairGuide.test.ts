import { describe, expect, it } from 'vitest'
import { INITIAL_COMPONENTS } from '../data/components'
import { createArRepairGuide } from './arRepairGuide'

describe('createArRepairGuide', () => {
  it('builds a safe, targeted four-step guide for the selected component', () => {
    const wrist = INITIAL_COMPONENTS.find((component) => component.id === 'J5')
    if (!wrist) throw new Error('Expected J5 component fixture')

    const guide = createArRepairGuide(wrist, 'Grease / Seal Wear')
    expect(guide.steps).toHaveLength(4)
    expect(guide.steps[0].title).toMatch(/lock out/i)
    expect(guide.steps[1].targetDetail).toBe('J5_bolts_wrist_mount')
    expect(guide.steps[2].targetDetail).toBe('J5_wrist_unit_mount_ring')
    expect(guide.steps[3].targetDetail).toBe('J5_wrist_oring')
  })
})
