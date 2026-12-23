import type { ComponentId, DetailedComponentMeta, RobotComponent } from '../data/components'

export type GuidanceDirection = 'clockwise' | 'outward' | 'upward' | 'inward'

export interface ArRepairStep {
  id: string
  title: string
  instruction: string
  targetDetail?: string
  direction: GuidanceDirection
}

export interface ArRepairGuide {
  componentId: ComponentId
  issueType: string
  faultDetail?: string
  steps: ArRepairStep[]
}

function firstDetail(
  details: DetailedComponentMeta[],
  matcher: (detail: DetailedComponentMeta) => boolean,
) {
  return details.find(matcher)?.name
}

function displayPartName(name: string | undefined, fallback: string) {
  return name ? name.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()) : fallback
}

export function createArRepairGuide(component: RobotComponent, issueType: string): ArRepairGuide {
  const details = component.detailedComponents
  const fastenerDetails = details.filter((detail) => Boolean(detail.fastener))
  const fasteners =
    firstDetail(fastenerDetails, (detail) => /wrist|cover|flange/i.test(detail.name)) ??
    firstDetail(fastenerDetails, () => true)
  const cover =
    firstDetail(details, (detail) => /mount[_ ]ring/i.test(detail.name)) ??
    firstDetail(details, (detail) => /cover|cap|flange/i.test(detail.name))
  const seal =
    firstDetail(details, (detail) => /wrist.*(oring|seal|gasket)|(oring|seal|gasket).*wrist/i.test(detail.name)) ??
    firstDetail(details, (detail) => /oring|seal|gasket/i.test(detail.name))
  const cable = firstDetail(details, (detail) => /cable|harness|dress/i.test(detail.name))
  const encoder = firstDetail(details, (detail) => /encoder|resolver|sensor/i.test(detail.name))

  const faultDetail =
    issueType === 'Grease / Seal Wear'
      ? seal
      : issueType === 'Cable Harness Chafe'
        ? cable
        : issueType === 'Encoder Drift / Backlash'
          ? encoder
          : cover

  const faultName = displayPartName(faultDetail, `${component.treeName} housing`)
  const fastenerName = displayPartName(fasteners, 'access fasteners')
  const coverName = displayPartName(cover, `${component.treeName} service cover`)

  const repairAction =
    issueType === 'Grease / Seal Wear'
      ? `Inspect and replace the worn seal at ${faultName}. Clean the mating face before fitting the new part.`
      : issueType === 'Cable Harness Chafe'
        ? `Inspect ${faultName} for exposed insulation; replace or reroute the harness before it can contact a moving edge.`
        : issueType === 'Encoder Drift / Backlash'
          ? `Inspect ${faultName} and its mechanical coupling. Do not calibrate or jog until the coupling is secure.`
          : `Inspect the damaged area around ${faultName}. Replace distorted hardware rather than trying to straighten a load-bearing part.`

  return {
    componentId: component.id,
    issueType,
    faultDetail,
    steps: [
      {
        id: 'isolate',
        title: 'Lock out and support',
        instruction: `Apply lockout-tagout, verify zero energy, and support ${component.treeName} before releasing any hardware.`,
        direction: 'upward',
      },
      {
        id: 'fasteners',
        title: `Release ${fastenerName}`,
        instruction: `Follow the red arrow and loosen the marked ${fastenerName} evenly. Keep the hardware in a labelled tray.`,
        targetDetail: fasteners,
        direction: 'clockwise',
      },
      {
        id: 'cover',
        title: `Remove ${coverName}`,
        instruction: `After the fasteners are clear, pull ${coverName} straight away from the joint without levering against the sealing surface.`,
        targetDetail: cover,
        direction: 'outward',
      },
      {
        id: 'repair',
        title: `Service ${faultName}`,
        instruction: repairAction,
        targetDetail: faultDetail,
        direction: 'inward',
      },
    ],
  }
}

export interface ArSceneGuidance {
  active: boolean
  componentId: ComponentId
  targetDetail?: string
  direction: GuidanceDirection
  label: string
}
