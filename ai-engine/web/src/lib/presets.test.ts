import { it, expect, vi } from 'vitest'
import { Matrix4, Vector3 } from 'three'
import { markerPose } from './markerCamera'
import { presets, snapshot, savePreset, restore } from './presets'

it('recovers the marker frame after a rotation and translation',()=>{
  const truth=new Matrix4().makeRotationY(.6).setPosition(.09,.04,-.48)
  const points=[[-1,1],[1,1],[1,-1],[-1,-1]].map(([x,y])=>{
    const v=new Vector3(.04*x,.04*y,0).applyMatrix4(truth)
    return {x:320-500*v.x/v.z,y:240+500*v.y/v.z}
  })
  const pose=markerPose(points,640,480,500)!
  const corner=new Vector3(.12,.08,.05)
  expect(corner.clone().applyMatrix4(pose).distanceTo(corner.applyMatrix4(truth))).toBeLessThan(1e-6)
})
it('preserves existing scans and reloads independent 3D outlines',()=>{
  const labels=[{name:'Base',pos:[0,0,0],side:[0,0,1]}]
  const data=new Map([['roboviz.irb2600.two-view.v1',JSON.stringify(labels)]])
  vi.stubGlobal('localStorage',{getItem:(k:string)=>data.get(k),setItem:(k:string,v:string)=>data.set(k,v)})
  try {
    const path=[new Vector3(),new Vector3(.1,0,0),new Vector3(0,.1,.2)]
    savePreset(snapshot({name:'Bench',moving:true,id:'test'},labels,new Map([['Base',path]])))
    expect(presets()).toHaveLength(2)
    expect(restore(presets()[0]).get('Base')).toEqual(path)
    expect(presets()[1].labels).toEqual(labels)
  }finally{vi.unstubAllGlobals()}
})
