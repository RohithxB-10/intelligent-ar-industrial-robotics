import { expect,it } from 'vitest'
import { TRAINING_SCENARIOS } from '../data/training'
import { guideFrame,troubleshoot } from './troubleshoot'

it('routes each known symptom and steps through its simulation',()=>{
  const questions=['wrist grinding','forearm knocking','shoulder clunk','low smb battery','oil leak at base','elbow overheating','tool tip vibration']
  for(const [i,s] of TRAINING_SCENARIOS.entries()){
    const ctx={id:'J3'} as const
    expect(troubleshoot(questions[i],ctx)?.scenario?.id).toBe(s.id)
    expect(troubleshoot(s.title,ctx)?.scenario?.id).toBe(s.id)
    const total=guideFrame(s,0).total
    for(let j=0;j<total;j++) expect(guideFrame(s,j).title).toBeTruthy()
  }
  expect(troubleshoot('repair problems',{id:'J3'})?.choices).toBe(true)
})
