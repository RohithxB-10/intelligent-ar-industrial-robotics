import type { RobotComponent, ComponentId } from '../data/components'
import type { WorkspaceMode } from '../types'

export type ParsedCommand =
  | { kind: 'explode' }
  | { kind: 'xray' }
  | { kind: 'vr' }
  | { kind: 'reset' }
  | { kind: 'simulate' }
  | { kind: 'measure' }
  | { kind: 'manual' }
  | { kind: 'mode'; mode: WorkspaceMode }
  | { kind: 'select'; id: ComponentId }
  | { kind: 'unknown'; raw: string }

const MODE_WORDS: Array<[string, WorkspaceMode]> = [
  ['simulation', 'simulation'],
  ['training', 'training'],
  ['camera', 'camera'],
  ['live', 'live'],
]

function findComponent(input: string, components: RobotComponent[]): ComponentId | null {
  const jointMatch = input.match(/joint\s*([1-6])/)
  if (jointMatch) return `J${jointMatch[1]}` as ComponentId

  const tagMatch = input.match(/\b(base|j[1-6])\b/)
  if (tagMatch) return tagMatch[1].toUpperCase() as ComponentId

  for (const component of components) {
    const haystack = `${component.treeName} ${component.title}`.toLowerCase()
    if (input.includes(component.treeName.toLowerCase())) return component.id
    if (input.includes(haystack)) return component.id
  }

  return null
}

export function parseCommand(raw: string, components: RobotComponent[]): ParsedCommand {
  const input = raw.trim().toLowerCase()
  if (!input) return { kind: 'unknown', raw }

  if (/(^|\s)explode(d)?(\s|$)/.test(input) || input === 'explode') {
    return { kind: 'explode' }
  }
  if (/(^|\s)(x-?ray|interior|cutaway)(\s|$)/.test(input)) {
    return { kind: 'xray' }
  }
  if (/(^|\s)vr(\s|$)/.test(input)) {
    return { kind: 'vr' }
  }
  if (/(^|\s)reset(\s|$)/.test(input)) {
    return { kind: 'reset' }
  }
  if (/(^|\s)measure(\s|$)/.test(input)) {
    return { kind: 'measure' }
  }
  if (/(^|\s)manual(\s|$)/.test(input)) {
    return { kind: 'manual' }
  }
  for (const [word, mode] of MODE_WORDS) {
    if (new RegExp(`(^|\\s)${word}(\\s|$)`).test(input)) {
      return { kind: 'mode', mode }
    }
  }
  if (/(^|\s)sim(ulate)?(\s|$)/.test(input)) {
    return { kind: 'simulate' }
  }

  const id = findComponent(input, components)
  if (id) return { kind: 'select', id }

  return { kind: 'unknown', raw }
}
