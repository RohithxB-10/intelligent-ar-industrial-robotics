import {it, expect, vi} from 'vitest'
import {Ray, Vector3, Matrix4} from 'three'
import {Trace, readOutlines, writeOutlines} from './fieldOutline'

function look(from:Vector3, at:Vector3) {
  return new Ray(from,at.clone().sub(from).normalize())
}
it('reconstructs a nonplanar outline and reprojects from another viewpoint',()=>{
  const t=new Trace()
  const targets=[new Vector3(0,0,-1),new Vector3(.3,0,-1.4),
    new Vector3(.3,.4,-1.1),new Vector3(0,.4,-.8)]
  for (const target of targets) {
    t.aimAt(look(new Vector3(-.35,0,0),target))
    expect(t.add()).toBe('')
    expect(t.canClose()).toBe(false)
    t.aimAt(look(new Vector3(.35,0,0),target))
    expect(t.add()).toBe('')
  }
  expect(t.canClose()).toBe(true)
  const projection=new Matrix4().makePerspective(-.1,.1,.1,-.1,.1,20)
  const moved=projection.multiply(new Matrix4().makeTranslation(-.6,-.1,-.2))
  targets.forEach((point,i)=>{
    expect(t.corners[i].distanceTo(point)).toBeLessThan(1e-6)
    expect(t.corners[i].clone().applyMatrix4(moved).distanceTo(point.clone().applyMatrix4(moved))).toBeLessThan(1e-6)
  })
  t.undo()
  expect(t.corners).toHaveLength(3)
})
it('requires real parallax and rejects mismatched views without saving a corner',()=>{
  const t=new Trace()
  const target=new Vector3(0,0,-1)
  t.aimAt(look(new Vector3(),target))
  t.add()
  t.aimAt(look(new Vector3(.01,0,0),target))
  expect(t.add()).toContain('sideways')
  t.aimAt(look(new Vector3(.4,0,0),new Vector3(0,.3,-1)))
  expect(t.add()).toContain('same corner')
  t.undo()
  expect(t.first).toBeNull()
  expect(t.corners).toHaveLength(0)
})
it('tracks the same corner across anchor adjustments',()=>{
  const t=new Trace()
  const target=new Vector3(.2,.1,-2)
  for (const x of [-.5,.5]) {
    const frame=new Matrix4().makeRotationY(x).setPosition(3,x,2)
    const ray=look(new Vector3(x,0,0),target).applyMatrix4(frame)
    t.aimAt(ray.applyMatrix4(frame.invert()))
    t.add()
  }
  expect(t.corners[0].distanceTo(target)).toBeLessThan(1e-6)
})
it('saves and removes boundaries independently of labels',()=>{
  const data=new Map([['roboviz.irb2600.two-view.v1','existing labels']])
  vi.stubGlobal('localStorage',{getItem:(k:string)=>data.get(k),setItem:(k:string,v:string)=>data.set(k,v)})
  try {
    const corners=[new Vector3(),new Vector3(1,0,0),new Vector3(1,1,0)]
    expect(writeOutlines(new Map([['Base',corners]]))).toBe(true)
    expect(readOutlines().get('Base')).toEqual(corners)
    writeOutlines(new Map())
    expect(readOutlines().size).toBe(0)
    expect(data.get('roboviz.irb2600.two-view.v1')).toBe('existing labels')
  } finally {vi.unstubAllGlobals()}
})
