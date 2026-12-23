import { describe, expect, it } from 'vitest'
import {
  COMPONENT_DETAIL_BY_NAME,
  formatJointAngle,
  INITIAL_COMPONENTS,
  ROBOT_COMPONENTS_DOC,
  ROBOT_DISPLAY_NAME,
  ROBOT_META,
} from './components'

describe('robot meta components', () => {
  it('derives robot identity and detailed internal components from JSON specs', () => {
    expect(ROBOT_DISPLAY_NAME).toBe('ABB IRB 2600-20/1.65')
    expect(ROBOT_META.robot.payload_kg).toBe(20)
    expect(ROBOT_META.robot.reach_mm).toBe(1650)

    expect(INITIAL_COMPONENTS).toHaveLength(1 + ROBOT_META.joints.length)
    expect(INITIAL_COMPONENTS[0].id).toBe('BASE')

    const totalDetailed = INITIAL_COMPONENTS.reduce(
      (sum, part) => sum + part.detailedComponents.length,
      0,
    )
    expect(totalDetailed).toBe(ROBOT_COMPONENTS_DOC.components.length)
    expect(COMPONENT_DETAIL_BY_NAME.get('BASE_smb_board')?.basis).toBe('manual')
    expect(COMPONENT_DETAIL_BY_NAME.get('J5_conical_washers_5x')?.count).toBe(5)

    for (const joint of ROBOT_META.joints) {
      const part = INITIAL_COMPONENTS.find((c) => c.id === joint.id)
      expect(part).toBeDefined()
      expect(part?.parent).toBe(joint.parent)
      expect(part?.axis).toBe(joint.axis)
      expect(part?.frame).toBe(joint.frame)
      expect(part?.pivot).toEqual(joint.pivot)
      expect(part?.range).toBe('Pending verification')
      expect(part?.detailedComponents.length).toBeGreaterThan(0)
    }

    expect(formatJointAngle(0)).toBe('0.0°')
    expect(formatJointAngle(12.34)).toBe('+12.3°')
    expect(formatJointAngle(-45)).toBe('-45.0°')
  })
})
