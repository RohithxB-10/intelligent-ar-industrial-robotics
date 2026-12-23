import { describe, expect, it } from 'vitest'
import { INITIAL_COMPONENTS } from '../data/components'
import { parseCommand } from './commandParser'

describe('parseCommand', () => {
  it('parses dock commands', () => {
    expect(parseCommand('explode', INITIAL_COMPONENTS).kind).toBe('explode')
    expect(parseCommand('xray', INITIAL_COMPONENTS).kind).toBe('xray')
    expect(parseCommand('interior', INITIAL_COMPONENTS).kind).toBe('xray')
    expect(parseCommand('vr', INITIAL_COMPONENTS).kind).toBe('vr')
    expect(parseCommand('reset', INITIAL_COMPONENTS).kind).toBe('reset')
    expect(parseCommand('simulate', INITIAL_COMPONENTS).kind).toBe('simulate')
    expect(parseCommand('measure', INITIAL_COMPONENTS).kind).toBe('measure')
    expect(parseCommand('manual', INITIAL_COMPONENTS).kind).toBe('manual')
  })

  it('parses workspace modes', () => {
    const mode = (raw: string) => {
      const result = parseCommand(raw, INITIAL_COMPONENTS)
      return result.kind === 'mode' ? result.mode : null
    }
    expect(mode('open camera')).toBe('camera')
    expect(mode('simulation')).toBe('simulation')
    expect(mode('training')).toBe('training')
    expect(mode('live view')).toBe('live')
  })

  it('selects joints by tag, number and name', () => {
    const id = (raw: string) => {
      const result = parseCommand(raw, INITIAL_COMPONENTS)
      return result.kind === 'select' ? result.id : null
    }
    expect(id('J5')).toBe('J5')
    expect(id('show joint 3')).toBe('J3')
    expect(id('gripper')).toBe('J6')
    expect(id('base')).toBe('BASE')
  })

  it('returns unknown for unrecognised input', () => {
    expect(parseCommand('make coffee', INITIAL_COMPONENTS).kind).toBe('unknown')
  })
})
