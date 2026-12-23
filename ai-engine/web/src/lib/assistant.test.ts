import {expect,it,vi,afterEach} from 'vitest'
import {ask,fieldJoints,metadataAnswer,ragRequest} from './assistant'
import {parts} from './fieldGeometry'

const ctx={id:'J3'} as const
afterEach(()=>vi.unstubAllGlobals())
it('maps every field label and all six joints',()=>{
  for(const name of parts) expect(fieldJoints[name]).toBeTruthy()
  for(let i=1;i<=6;i++) expect(ragRequest('What does J'+i+' do?',ctx)?.component_id).toBe('AXIS_0'+i)
})
it('uses selected context and explicit overrides',()=>{
  expect(metadataAnswer('Where is the gearbox?',ctx).text).toContain('rotational center')
  expect(metadataAnswer('What does axis 5 do?',ctx).text).toContain('Bend motion')
  expect(metadataAnswer('Manual references',ctx).text).toContain('133')
  expect(metadataAnswer('Payload and reach',ctx).text).toContain('20 kg')
  expect(metadataAnswer('What does this do?',{id:'BASE'}).text).toContain('fixed')
})
it('does not fabricate missing limits or procedures',()=>{
  expect(metadataAnswer('Working range?',ctx).text).toContain('pending')
  expect(ragRequest('How do I repair the gearbox?',ctx)).toBeNull()
  expect(ragRequest('What is the payload of Axis 2?',ctx)).toBeNull()
})
it('works without a backend and does not send local questions',async()=>{
  const fetch=vi.fn()
  vi.stubGlobal('fetch',fetch)
  const reply=await ask('What does this do?',ctx,new AbortController().signal,'')
  expect(reply.source).toContain('Team axis metadata')
  expect(fetch).not.toHaveBeenCalled()
})
it('uses a matching verified response and rejects mismatches and outages',async()=>{
  const response={controller:'OmniCore',robot:'IRB 2600-20/1.65',component_id:'AXIS_03',status:'VERIFIED_DOCUMENTARY_EVIDENCE',answer:'Example answer',sources:[{document_id:'Example',revision:'K',axis_number:3,pdf_page_number:12,fact_type:'axis_motion'}]}
  const fetch=vi.fn().mockResolvedValueOnce(Response.json(response)).mockResolvedValueOnce(Response.json({...response,component_id:'AXIS_02'})).mockRejectedValueOnce(new Error())
  vi.stubGlobal('fetch',fetch)
  const call=()=>ask('What does this do?',ctx,new AbortController().signal,'/api')
  expect((await call()).source).toContain('PDF p. 12')
  expect(fetch.mock.calls[0][0]).toBe('/api/ask')
  expect(JSON.parse(fetch.mock.calls[0][1].body).question).toContain('Axis 3')
  expect((await call()).notice).toContain('No matching')
  expect((await call()).notice).toContain('unavailable')
})
