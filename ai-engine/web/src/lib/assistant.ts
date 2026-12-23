import axes from '../data/axisMetadata.json'
import { INITIAL_COMPONENTS, ROBOT_META, ROBOT_DISPLAY_NAME, type ComponentId } from '../data/components'

export const fieldJoints: Record<string, ComponentId> = {
  Base:'BASE', 'Swivel frame':'J1', 'Lower arm':'J2', 'Upper arm':'J3', Wrist:'J5', 'Tool flange':'J6',
}
export type Context = { id: ComponentId; detail?: string | null }
export type Reply = { choices?: boolean; scenario?: import("../data/training").TrainingScenario; text:string; source:string; notice?:string }
export const endpoint = import.meta.env.VITE_RAG_URL?.trim().replace(/\/+$/, '') || ''
const robot = ROBOT_META.robot
const local = (text:string,source='Project metadata'):Reply => ({text,source})
const axisPattern = /\b(?:axis|joint|j)[\s_-]*0?([1-6])\b/gi
const procedure = /\b(repair|replace|remove|fix|lubricate|troubleshoot|diagnose|torque|tighten|fault|alarm|unsafe|safe|overheat\w*|procedure|disassemble|service|maintenance|maintain|install|oil change|calibrat\w*|reset|why|how (?:do|can|should) i)\b/i
const payload = /\b(payload|handling capacity|load capacity|maximum load|rated load|lift|carry|how (?:much|many) (?:weight|kg))\b/i
const reach = /\b(reach|maximum distance|how far)\b/i
const motion = /\b(motion|move\w*|function|rotation|rotate\w*|what does|what is this|what's this|purpose|explain|describe|overview|what is axis)\b/i
const range = /\b(range|limits?|degrees)\b/i
const location = /gearbox/i
const unsupportedMeasurement = /\b(speed|temperature|pressure|weight|voltage|current|error|vibration|capacity|load|cost|warranty|battery|power)\b/i
const clean = (s:string) => s.replace(/^(J\d|BASE)_/i,'').replaceAll('_',' ')
export function contextFor(q:string,ctx:Context): Context {
  const axis = [...q.matchAll(axisPattern)][0]?.[1]
  if (axis) return {id:('J'+axis) as ComponentId}
  const part = Object.keys(fieldJoints).find(p=>new RegExp('\\b'+p+'\\b','i').test(q))
  return part ? {id:fieldJoints[part]} : ctx
}

export function metadataAnswer(q:string,ctx:Context):Reply {
  const {id,detail}=contextFor(q,ctx)
  const part=INITIAL_COMPONENTS.find(c=>c.id===id)!
  const axis=id==='BASE'?null:axes[('AXIS_0'+id[1]) as keyof typeof axes]
  const record=part.detailedComponents.find(c=>c.name===detail)
  if (procedure.test(q)) return local('This assistant cannot verify a repair, safety procedure or fault diagnosis. Refer to the approved manual and site procedure for this robot.')
  if ([...q.matchAll(axisPattern)].length>1) return local('Please ask about one axis at a time.')
  if ((payload.test(q)||reach.test(q)) && [...q.matchAll(axisPattern)].length)
    return local('Payload and reach are recorded for the complete robot. Ask for robot specifications.')
  if (payload.test(q)||reach.test(q)||/robot spec|robot model|which robot/i.test(q))
    return local(ROBOT_DISPLAY_NAME+' has a rated payload of '+robot.payload_kg+' kg and a reach of '+robot.reach_mm/1000+' m. Both figures describe the complete robot.','Project robot specifications')
  if (/\b(manual|reference\w*|source\w*|documentation|pages?|docs)\b/i.test(q)) {
    if (!axis) return local('The base is listed in the IRB 2600 product manual, 3HAC035504. No page is recorded here.','Project component list')
    return local(axis.document_references.map(r=>r.section+' — '+r.document_id+', rev. '+r.revision+', printed p. '+r.printed_page).join('\n'),'Team axis metadata · reference list only')
  }
  if (range.test(q)) return local(axis?'The project lists this axis’s motion limits as pending manufacturer verification.':'The pedestal is fixed.','Project joint specifications')
  if (location.test(q) && /where|location|located|position/i.test(q))
    return id==='J3' && axis ? local(axis.description.split('motion. ').pop()!,'Team axis metadata · 3HAC035504-001, rev. AL, printed p. 133')
      : local('Only the Axis 3 gearbox location is recorded in the team metadata.')
  if (/\b(inside|contains?|parts|components|assemblies|made up of|what makes up)\b/i.test(q)) {
    const items=[...new Set(part.detailedComponents.map(c=>clean(c.name)))]
    return local(part.title+' includes '+items.slice(0,6).join(', ')+'. See Interior for the full model list.','3D component list · includes schematic parts')
  }
  if (record && /material|made of|this detail|selected part|what is this/i.test(q))
    return local(clean(record.name)+' belongs to '+part.title+'. '+(record.material?'Model material is '+record.material+'.':'No material is recorded.'),'3D model · '+record.basis+' entry')
  if (unsupportedMeasurement.test(q)) return local('I don’t have verified data for that measurement. Try the robot specifications or manual references.')
  if (motion.test(q) || /^(?:what is |tell me about )?(?:axis|joint|j)\s*[1-6]\??$|^what is (?:the )?(?:base|wrist|swivel frame|lower arm|upper arm|tool flange)\??$/i.test(q))
    return axis ? local(part.title+' — '+axis.description,'Team axis metadata · '+axis.name)
      : local('The pedestal is the fixed support for the robot. It houses the SMB board, battery and brake release unit.','Project base metadata')
  return local('I couldn’t match that question to the available metadata. Try motion, parts, payload, reach or manual references.')
}

export function ragRequest(q:string,ctx:Context) {
  const {id}=contextFor(q,ctx)
  if (procedure.test(q) || [...q.matchAll(axisPattern)].length>1) return null
  if (payload.test(q) || reach.test(q)) {
    if ((payload.test(q) && reach.test(q)) || [...q.matchAll(axisPattern)].length) return null
    return {question:payload.test(q)?'What is the payload of '+robot.model+'?':'What is the reach of '+robot.model+'?'}
  }
  if (id==='BASE' || unsupportedMeasurement.test(q) || /manual|reference|parts|inside|material|detail|source/i.test(q)) return null
  const axis='Axis '+id[1]
  const question=location.test(q) && /where|location|position/i.test(q) ? 'Where is the '+axis+' gearbox located?'
    : range.test(q) || motion.test(q) && !ctx.detail ? 'What is the motion and working range of '+axis+'?' : ''
  return question ? {question,component_id:'AXIS_0'+id[1]} : null
}

export async function ask(q:string,ctx:Context,signal:AbortSignal,url=endpoint):Promise<Reply> {
  const fallback=metadataAnswer(q,ctx)
  const body=ragRequest(q,ctx)
  if (!url || !body) return fallback
  try {
    const res=await fetch(url+'/ask',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(body),signal:AbortSignal.any([signal,AbortSignal.timeout(15000)])})
    if (!res.ok) throw new Error()
    const data=await res.json()
    const evidence=data.sources?.[0]
    const expected=body.component_id ? (body.question.includes('gearbox')?'gearbox_location':'axis_motion') : payload.test(q)?'payload':'reach'
    if (evidence?.fact_type!==expected || data.controller!=='OmniCore' || data.status!=='VERIFIED_DOCUMENTARY_EVIDENCE' || data.robot!==robot.model ||
      !evidence?.document_id || !evidence.revision || !evidence.pdf_page_number || typeof data.answer!=='string' || !data.answer.trim() ||
      (body.component_id && (data.component_id!==body.component_id || evidence.axis_number!==Number(body.component_id.slice(-1))))) {
      return {...fallback,notice:'No matching document evidence. Showing local information.'}
    }
    return {text:data.answer.split('\n\nSources:')[0],source:'ABB · '+evidence.document_id+' · rev. '+evidence.revision+' · PDF p. '+evidence.pdf_page_number}
  } catch (error) {
    if (signal.aborted) throw error
    return {...fallback,notice:'Document service unavailable. Using local metadata.'}
  }
}


export async function askNemotron(q:string,ctx:Context,signal:AbortSignal,fallback:Reply):Promise<Reply> {
  try {
    const response=await fetch('/api/assistant',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({question:q,component:ctx.id,detail:ctx.detail}),signal})
    const data=await response.json()
    if(response.ok && typeof data.answer==='string' && data.answer.trim())
      return {text:data.answer,source:'OpenRouter · Nemotron Lightning · generated guidance'}
    return {...fallback,notice:response.status===429?'Free model rate limit reached. Try again later.':'Cloud guidance unavailable. Check server configuration.'}
  } catch(error) {
    if(signal.aborted) throw error
    return {...fallback,notice:'Cloud guidance unavailable.'}
  }
}
