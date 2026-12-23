import { describe, expect, it } from 'vitest'
import { Matrix4, PerspectiveCamera, Ray, Vector3 } from 'three'
import { alignLabels, references, tapRay, robotFrame, triangulate } from './fieldGeometry'

describe('Field AR', () => {
  it('reconstructs a tapped part from two different camera poses', () => {
    const target = new Vector3(.1,.2,-1.5)
    function tap(x: number) {
      const cam = new PerspectiveCamera(65,.65,.01,50)
      cam.position.x = x
      cam.lookAt(0,0,-1.5)
      cam.updateMatrixWorld()
      const uv = target.clone().project(cam)
      return tapRay(uv.x,uv.y,cam.matrixWorld,cam.projectionMatrix)
    }
    const hit = triangulate(tap(-.5),tap(.5)) as Vector3
    expect(hit.distanceTo(target)).toBeLessThan(1e-6)
    expect(triangulate(tap(0),tap(.1))).toBe('angle')
  })
  it('rejects mismatched taps and points behind the camera', () => {
    const a = new Ray(new Vector3(),new Vector3(0,0,-1))
    expect(triangulate(a,new Ray(new Vector3(1,.3,-1),new Vector3(-1,0,0)))).toBe('miss')
    expect(triangulate(a,new Ray(new Vector3(1,0,1),new Vector3(-1,0,0)))).toBe('miss')
  })
  it('realigns a saved label after a rotation and translation', () => {
    const zero = new Vector3()
    expect(robotFrame(zero,new Vector3(.1,2,0))).toBeNull()
    const original = robotFrame(zero,new Vector3(0,0,1)) as Matrix4
    const moved = robotFrame(new Vector3(2,0,2),new Vector3(3,1,2)) as Matrix4
    const label = new Vector3(0,1,.5).applyMatrix4(original.invert())
    expect(label.applyMatrix4(moved).toArray()).toEqual([2.5,1,2])
  })
})

describe('Saved labels', () => {
  const labels = [
    {name:'Base', pos:[1,0,0], side:[0,0,1]},
    {name:'Lower arm', pos:[1,1,0], side:[0,0,1]},
    {name:'Wrist', pos:[2,1,0], side:[0,0,1]},
  ]
  it('restores a single taught point without setup spots', () => {
    const target = new Vector3(4,1,-2)
    const frame = alignLabels(references(labels.slice(0,1)),[target],new Vector3(1,0,0))!
    expect(new Vector3(1,0,0).applyMatrix4(frame).distanceTo(target)).toBeLessThan(1e-6)
  })
  it('uses separated parts for realignment and rejects incorrect spacing', () => {
    const refs = references(labels)
    expect(refs.map(l=>l.name)).toEqual(['Base','Wrist'])
    const origin = new Vector3(0,0,-1)
    const frame = alignLabels(refs,[origin,new Vector3(0,1,-2)],new Vector3())!
    expect(new Vector3(1,1,0).applyMatrix4(frame).toArray()).toEqual([0,1,-1])
    expect(alignLabels(refs,[origin,new Vector3(0,1,-5)],new Vector3())).toBeNull()
  })
})

