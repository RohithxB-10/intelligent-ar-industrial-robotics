import { TRAINING_SCENARIOS, type TrainingScenario } from '../data/training'
import { type Context, type Reply } from './assistant'
import { flattenSteps, createInitialTrainingState, computeDisassemblyVisuals } from './trainingEngine'

const cases = [
  ['J1',/waist|pedestal|swivel/,/leak|oil|weep|drip|seal|whin/],
  ['J2',/shoulder|lower arm/,/bang|clunk|end[ -]?stop|impact|damper|slam|knock|rubber crumbs/],
  ['J3',/elbow|upper arm/,/heat|hot|warm|jerk|resolver|thermal|feedback|tracking error|stutter/],
  ['J4',/forearm|tubular/,/knock|free play|rattle|bearing/],
  ['J5',/wrist/,/grind|oil|leak|rough|hot|heat|drip|weep|noise|bearing/],
  ['J6',/flange|gripper|tool tip/,/wobbl|runout|vibrat|shak|loose|dowel|chatter|tcp shift/],
  ['BASE',/base|smb/,/battery|backup warning|lost position/],
] as const

export function troubleshoot(question:string,ctx:Context,previous?:string):Reply|null {
  const q=question.toLowerCase()
  const source='Local training library'
  const exact=TRAINING_SCENARIOS.find(s=>q.includes(s.faultCode.toLowerCase()) || q.includes(s.title.toLowerCase()))
  const joint=q.match(/\b(?:axis|joint|j)[\s_-]*0?([1-6])\b/)
  const fits=cases.filter(([, ,pattern])=>pattern.test(q))
  const named=joint?'J'+joint[1]:fits.find(([,part])=>part.test(q))?.[0]
  const follow=previous && /why|how|fix|solution|simulate|show|next|explain/.test(q)
  if(!exact && !fits.length && !follow && !/fault|problem|issue|broken|repair|error|fail|stuck|not working|trouble|fix|wrong|simulation/.test(q)) return null
  let match:string=named || (fits.length===1?fits[0][0]:ctx.id)
  if(!joint && /base|pedestal/.test(q) && /oil|leak/.test(q)) match='J1'
  const scenario=exact ?? TRAINING_SCENARIOS.find(s=>s.joint===(follow && !fits.length ? previous :
    fits.some(([id])=>id===match)?match:undefined))
  if(!scenario) return {text:'Choose a training problem or describe the joint and symptom.',source,choices:true}
  const fix=scenario.repair.filter(s=>s.kind==='replace').map(s=>s.title).join('. ')
  return {text:scenario.title+'\n\nSimulated cause — '+scenario.rootCause+'\n\nVirtual repair — '+fix+'.',source:source+' · Simulation only',scenario}
}

export function guideFrame(s:TrainingScenario,index:number) {
  const flat=flattenSteps(s)
  const check=s.checks[index]
  const pos=index-s.checks.length
  const entry=flat[pos]
  const step=entry?.step
  const state={...createInitialTrainingState(s.id),started:true,diagnosis:s.id,activeStepIndex:Math.max(0,pos)}
  return {
    total:s.checks.length+flat.length,
    phase:check?'Inspect':entry.stage,
    title:check?.label??step.title,
    note:check?.finding??step.why,
    detail:check?.detailName??step?.detailName??s.faultDetailName,
    jog:check?.jog??step?.jog,
    explode:step?.explode??false,
    visuals:computeDisassemblyVisuals(state,s)
  }
}
