import type { VisionFinding } from './visionInspection'

export type ArStep = 1 | 2 | 3 | 4
export type VisionStatus = 'idle' | 'analyzing' | 'ready' | 'no-candidate' | 'error'

export interface ArWorkflowState {
  step: ArStep
  issueType: string
  capturedDataUrl: string
  verifyDataUrl: string
  fixed: boolean
  repairStep: number
  visionStatus: VisionStatus
  visionFinding: VisionFinding | null
}

export type ArWorkflowAction =
  | { type: 'SET_STEP'; step: ArStep }
  | { type: 'NEXT' }
  | { type: 'BACK' }
  | { type: 'SET_ISSUE_TYPE'; issueType: string }
  | { type: 'SET_CAPTURED'; dataUrl: string }
  | { type: 'SET_VERIFY'; dataUrl: string }
  | { type: 'SET_VISION_ANALYZING' }
  | { type: 'SET_VISION_RESULT'; finding: VisionFinding | null }
  | { type: 'SET_VISION_ERROR' }
  | { type: 'SET_REPAIR_STEP'; step: number }
  | { type: 'NEXT_REPAIR_STEP'; total: number }
  | { type: 'PREVIOUS_REPAIR_STEP' }
  | { type: 'MARK_FIXED' }
  | { type: 'RESET' }

export const ISSUE_TYPES = [
  'Grease / Seal Wear',
  'Cable Harness Chafe',
  'Encoder Drift / Backlash',
  'Surface Impact / Dent',
] as const

export const INITIAL_WORKFLOW: ArWorkflowState = {
  step: 1,
  issueType: ISSUE_TYPES[0],
  capturedDataUrl: '',
  verifyDataUrl: '',
  fixed: false,
  repairStep: 0,
  visionStatus: 'idle',
  visionFinding: null,
}

export function arWorkflowReducer(
  state: ArWorkflowState,
  action: ArWorkflowAction,
): ArWorkflowState {
  switch (action.type) {
    case 'SET_STEP':
      return { ...state, step: action.step }
    case 'NEXT':
      return state.step === 4 ? state : { ...state, step: (state.step + 1) as ArStep }
    case 'BACK':
      return state.step === 1 ? state : { ...state, step: (state.step - 1) as ArStep }
    case 'SET_ISSUE_TYPE':
      return { ...state, issueType: action.issueType, repairStep: 0 }
    case 'SET_CAPTURED':
      return {
        ...state,
        capturedDataUrl: action.dataUrl,
        step: state.step === 1 ? 2 : state.step,
        visionStatus: 'analyzing',
        visionFinding: null,
      }
    case 'SET_VERIFY':
      return { ...state, verifyDataUrl: action.dataUrl }
    case 'SET_VISION_ANALYZING':
      return { ...state, visionStatus: 'analyzing', visionFinding: null }
    case 'SET_VISION_RESULT':
      return {
        ...state,
        visionStatus: action.finding ? 'ready' : 'no-candidate',
        visionFinding: action.finding,
      }
    case 'SET_VISION_ERROR':
      return { ...state, visionStatus: 'error', visionFinding: null }
    case 'SET_REPAIR_STEP':
      return { ...state, repairStep: Math.max(0, Math.floor(action.step)) }
    case 'NEXT_REPAIR_STEP':
      return {
        ...state,
        repairStep: Math.min(Math.max(0, action.total - 1), state.repairStep + 1),
      }
    case 'PREVIOUS_REPAIR_STEP':
      return { ...state, repairStep: Math.max(0, state.repairStep - 1) }
    case 'MARK_FIXED':
      return { ...state, fixed: true, step: 4 }
    case 'RESET':
      return { ...INITIAL_WORKFLOW }
    default:
      return state
  }
}
