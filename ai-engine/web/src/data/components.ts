import robotComponentsJson from './robotComponents.json'
import robotMetaJson from './robotMeta.json'

export type ComponentId = 'BASE' | 'J1' | 'J2' | 'J3' | 'J4' | 'J5' | 'J6'

export type JointId = Exclude<ComponentId, 'BASE'>

export type ComponentStatus = 'NOMINAL' | 'MAINT DUE'

export type JointAxis = 'X' | 'Y' | 'Z'

export type JointFrame = 'global' | 'local'

export type ComponentBasis = 'manual' | 'schematic'

export interface RobotJointMeta {
  id: JointId
  parent: ComponentId
  pivot: [number, number, number]
  axis: JointAxis
  frame: JointFrame
}

export interface RobotMeta {
  robot: {
    manufacturer: string
    model: string
    payload_kg: number
    reach_mm: number
    coordinate_system: string
  }
  joints: RobotJointMeta[]
  joint_limits: string
}

export interface DetailedComponentMeta {
  name: string
  joint: ComponentId
  basis: ComponentBasis
  note: string
  material?: string
  fastener?: boolean
  count?: number
  spec?: string
}

export interface RobotComponentsDoc {
  model: string
  basis_legend: Record<ComponentBasis, string>
  sources: string[]
  components: DetailedComponentMeta[]
}

export const ROBOT_META = robotMetaJson as RobotMeta
export const ROBOT_COMPONENTS_DOC = robotComponentsJson as RobotComponentsDoc

export const COMPONENT_DETAIL_BY_NAME = new Map<string, DetailedComponentMeta>(
  ROBOT_COMPONENTS_DOC.components.map((item) => [item.name, item]),
)

export const ROBOT_DISPLAY_NAME = `${ROBOT_META.robot.manufacturer} ${ROBOT_META.robot.model}`

export interface RobotComponent {
  id: ComponentId
  parent: string
  axis: string
  frame: string
  pivot: [number, number, number]
  treeName: string
  title: string
  status: ComponentStatus
  angle: string
  type: string
  range: string
  speed: string
  torque: string
  description: string
  lastInsp: string
  nextDue: string
  health: number
  docs: string[]
  detailedComponents: DetailedComponentMeta[]
}

export const INITIAL_JOINT_ANGLES: Record<JointId, number> = {
  J1: 0,
  J2: 0,
  J3: 0,
  J4: 0,
  J5: 0,
  J6: 0,
}

export function formatJointAngle(degrees: number): string {
  const rounded = Math.abs(degrees) < 0.05 ? 0 : degrees
  const sign = rounded > 0 ? '+' : ''
  return `${sign}${rounded.toFixed(1)}°`
}

const formatJointLimits = (limits: string) =>
  limits === 'pending_manufacturer_verification' ? 'Pending verification' : limits

const detailsForJoint = (joint: ComponentId): DetailedComponentMeta[] =>
  ROBOT_COMPONENTS_DOC.components.filter((item) => item.joint === joint)

interface JointDetail {
  treeName: string
  title: string
  status: ComponentStatus
  angle: string
  type: string
  speed: string
  torque: string
  description: string
  lastInsp: string
  nextDue: string
  health: number
  docs: string[]
}

const JOINT_DETAILS: Record<JointId, JointDetail> = {
  J1: {
    treeName: 'Joint 1',
    title: 'Joint 1 · Waist',
    status: 'NOMINAL',
    angle: '0.0°',
    type: 'Rotary',
    speed: '175 °/s',
    torque: '164 N·m',
    description:
      'Primary azimuthal waist axis slewing the upper column around the Z-axis; bolted to gearbox with 24× M8×40 (12.9) screws, D220×5 O-ring, oil plugs, and mechanical stop pin/lugs.',
    lastInsp: '2026-11-24',
    nextDue: '2027-01-24',
    health: 95,
    docs: ['IRB 2600 Manual 3HAC035504 (Axis 1)', 'Waist Encoder Zeroing.md'],
  },
  J2: {
    treeName: 'Joint 2',
    title: 'Joint 2 · Shoulder',
    status: 'NOMINAL',
    angle: '0.0°',
    type: 'Rotary',
    speed: '175 °/s',
    torque: '242 N·m',
    description:
      'Lower-arm shoulder pitch joint mounted 445 mm above the base, featuring oil-filled gearbox plugs and dual end-stop rubber dampers.',
    lastInsp: '2026-11-24',
    nextDue: '2027-01-10',
    health: 91,
    docs: ['IRB 2600 Manual 3HAC035504 (Axis 2)', 'J2 Brake Release SOP.pdf'],
  },
  J3: {
    treeName: 'Joint 3',
    title: 'Joint 3 · Elbow',
    status: 'NOMINAL',
    angle: '0.0°',
    type: 'Rotary',
    speed: '175 °/s',
    torque: '120 N·m',
    description:
      'Upper-arm elbow pitch axis spanning the 700 mm link offset with dedicated motor, gearbox oil fill/drain plugs, and dual end-stop dampers.',
    lastInsp: '2026-12-01',
    nextDue: '2027-03-01',
    health: 96,
    docs: ['IRB 2600 Manual 3HAC035504 (Axis 3)', 'Dress Pack Harness Routing.dwg'],
  },
  J4: {
    treeName: 'Joint 4',
    title: 'Joint 4 · Roll',
    status: 'NOMINAL',
    angle: '0.0°',
    type: 'Rotary',
    speed: '360 °/s',
    torque: '38 N·m',
    description:
      'Local X-axis forearm roll housing the rear armhouse servo and tubular shaft unit bolted with 6+6 M8×35 screws and 2× M8×16 parallel pins.',
    lastInsp: '2026-11-15',
    nextDue: '2027-02-15',
    health: 94,
    docs: ['IRB 2600 Manual 3HAC035504 (Tubular Unit)', 'Forearm Dress Pack.pdf'],
  },
  J5: {
    treeName: 'Joint 5',
    title: 'Joint 5 · Wrist',
    status: 'MAINT DUE',
    angle: '0.0°',
    type: 'Gimbal',
    speed: '360 °/s',
    torque: '30 N·m',
    description:
      'Global Y-axis wrist pitch unit fitted with 5× conical spring washers (8.4×18×2), wrist O-ring, damper, and oil-filled shared wrist gearbox.',
    lastInsp: '2026-09-10',
    nextDue: '2026-12-14',
    health: 78,
    docs: ['IRB 2600 Manual 3HAC035504 (Wrist Unit)', 'J5 Oil Check Procedure.pdf'],
  },
  J6: {
    treeName: 'Gripper',
    title: 'Joint 6 · Flange',
    status: 'NOMINAL',
    angle: '0.0°',
    type: 'ISO Flange',
    speed: '500 °/s',
    torque: '15 N·m',
    description:
      'Local X-axis tool flange driven coaxially from the armhouse motor via internal drive shaft and dual M6×7 locating dowel pins.',
    lastInsp: '2026-12-03',
    nextDue: '2027-03-03',
    health: 99,
    docs: ['ISO 9409 Flange Pinout.pdf', 'Tool TCP Calibration.md'],
  },
}

export const INITIAL_COMPONENTS: RobotComponent[] = [
  {
    id: 'BASE',
    parent: 'CELL 04',
    axis: 'FIXED',
    frame: 'global',
    pivot: [0, 0, 0],
    treeName: 'Base',
    title: 'Pedestal Base',
    status: 'NOMINAL',
    angle: 'FIXED',
    type: 'Anchor',
    range: 'Fixed 0°',
    speed: '0 °/s',
    torque: '0 N·m',
    description: `Cast base for ${ROBOT_DISPLAY_NAME} (${ROBOT_META.robot.payload_kg} kg, ${ROBOT_META.robot.reach_mm} mm reach), housing the SMB board, SMB battery, brake release unit, and 4× M16×60 foundation bolts (200 Nm).`,
    lastInsp: '2026-11-18',
    nextDue: '2027-02-18',
    health: 98,
    docs: ['IRB 2600 Manual 3HAC035504 (Base & SMB)', 'Foundation Plan 433mm.dwg'],
    detailedComponents: detailsForJoint('BASE'),
  },
  ...ROBOT_META.joints.map((joint) => {
    const detail = JOINT_DETAILS[joint.id]
    return {
      id: joint.id,
      parent: joint.parent,
      axis: joint.axis,
      frame: joint.frame,
      pivot: joint.pivot,
      range: formatJointLimits(ROBOT_META.joint_limits),
      detailedComponents: detailsForJoint(joint.id),
      ...detail,
    }
  }),
]
