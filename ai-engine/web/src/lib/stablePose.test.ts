import {expect,it} from 'vitest'
import {Matrix4} from 'three'
import {StablePose} from './stablePose'
it('filters five stationary samples and follows deliberate motion immediately',()=>{
  const filter=new StablePose()
  const sample=(x:number)=>filter.update(new Matrix4().makeTranslation(x,0,0)).elements[12]
  for(const x of [.002,-.002,.002,-.002]) sample(x)
  expect(sample(0)).toBeCloseTo(0,6)
  expect(sample(.3)).toBe(.3)
  filter.reset()
  expect(sample(.301)).toBe(.301)
})
