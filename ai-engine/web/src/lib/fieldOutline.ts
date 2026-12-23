import { Matrix4, Ray, Vector3 } from 'three'
import { parts, triangulate } from './fieldGeometry'

const key = 'roboviz.irb2600.outlines.v2'
export type Outlines = Map<string, Vector3[]>

export function readOutlines(): Outlines {
  const result: Outlines = new Map()
  try {
    const raw = JSON.parse(localStorage.getItem(key) || '{}')
    for (const name of parts) {
      const path = raw[name]
      if (Array.isArray(path) && path.length >= 3 && path.every(p =>
        Array.isArray(p) && p.length === 3 && p.every(Number.isFinite))) {
        result.set(name, path.map(p => new Vector3().fromArray(p)))
      }
    }
  } catch { /* Existing labels are independent of outline storage. */ }
  return result
}

export function writeOutlines(paths: Outlines) {
  const entries = Array.from(paths, ([name,path]) => [name,path.map(p => p.toArray())])
  try { localStorage.setItem(key,JSON.stringify(Object.fromEntries(entries))); return true }
  catch { return false }
}

// Both observations are relative to the tracked robot, even if its anchor
// is adjusted by WebXR between views.
export class Trace {
  corners: Vector3[] = []
  first: Ray | null = null
  current = new Ray()
  valid = false
  result: Vector3 | 'angle' | 'miss' = 'angle'

  aimAt(ray: Ray) {
    this.current.copy(ray)
    this.valid = true
    if (!this.first) return
    const hit = triangulate(this.first,ray)
    if (typeof hit === 'string') { this.result=hit; return }
    // Reject rays missing one another by more than 4 cm, and taps
    // too close to the camera to represent a usable measurement.
    this.result = this.first.distanceToPoint(hit) > .02 ||
      hit.distanceTo(ray.origin)<.05 || hit.distanceTo(this.first.origin)<.05 ? 'miss' : hit
  }
  add() {
    if (!this.valid) return 'Wait for tracking.'
    if (!this.first) {
      this.first=this.current.clone()
      this.result='angle'
      return ''
    }
    const hit=this.result
    if (hit==='angle') return 'Move farther sideways, then center the same corner.'
    if (hit==='miss') return 'Aim at the same corner or tap Retry.'
    if (this.corners.some(p=>p.distanceTo(hit)<.005)) return 'That corner is already marked. Tap Retry.'
    this.corners.push(hit)
    this.first=null
    this.result='angle'
    return ''
  }
  undo() {
    if (this.first) this.first=null
    else this.corners.pop()
    this.result='angle'
  }
  canClose() {
    if (this.first || this.corners.length < 3) return false
    const area = new Vector3()
    for (let i=0;i<this.corners.length;i++) {
      area.add(new Vector3().crossVectors(this.corners[i],this.corners[(i+1)%this.corners.length]))
    }
    return area.length() > .00005
  }
}

const colors = ['#39e6d1','#79baff','#f7c454','#cb9aff','#91ed72','#ff9580']
export function overlay(view: HTMLElement) {
  const canvas = document.createElement('canvas')
  canvas.className = 'field-outline'
  view.prepend(canvas)
  const ctx = canvas.getContext('2d')!
  const projected = new Vector3()
  const transform = new Matrix4()
  let dirty = false
  function clear() {
    if (dirty) ctx.clearRect(0,0,canvas.width,canvas.height)
    dirty = false
  }
  function draw(width:number,height:number,vp:Matrix4,base:Matrix4,paths:Outlines,
                trace:Trace|null,selected:string) {
    if (!trace && !paths.size) { clear(); return }
    if (canvas.width!==Math.round(width)) canvas.width=Math.round(width)
    if (canvas.height!==Math.round(height)) canvas.height=Math.round(height)
    clear()
    dirty=true
    transform.multiplyMatrices(vp,base)
    ctx.lineJoin='round'
    ctx.lineCap='round'
    function path(corners:Vector3[],color:string,editing:boolean,muted:boolean) {
      if (!corners.length) return
      ctx.beginPath()
      let x=0,y=0
      for (const p of corners) {
        projected.copy(p).applyMatrix4(transform)
        if (!(Math.abs(projected.z)<=1)) return
        x=(1+projected.x)*width/2
        y=(1-projected.y)*height/2
        ctx.lineTo(x,y)
      }
      if (!editing) ctx.closePath()
      if (corners.length>=3) {
        ctx.fillStyle=color+(muted?'14':editing?'22':'40')
        ctx.fill()
      }
      ctx.lineWidth=muted?2:5
      ctx.strokeStyle='#07172088'
      ctx.stroke()
      ctx.lineWidth=muted?1:3
      ctx.strokeStyle=color+(muted?'aa':'ff')
      ctx.stroke()
      if (!editing) return
      if (trace?.valid) {
        ctx.beginPath()
        ctx.moveTo(x,y)
        ctx.lineTo(width/2,height/2)
        ctx.setLineDash([6,5])
        ctx.strokeStyle='#fff'
        ctx.lineWidth=2
        ctx.stroke()
        ctx.setLineDash([])
      }
      for (const p of corners) {
        projected.copy(p).applyMatrix4(transform)
        ctx.beginPath()
        ctx.arc((1+projected.x)*width/2,(1-projected.y)*height/2,5,0,2*Math.PI)
        ctx.fillStyle=color
        ctx.fill()
        ctx.strokeStyle='#fff'
        ctx.lineWidth=2
        ctx.stroke()
      }
    }
    for (const [name,corners] of paths) {
      if (trace && selected===name) continue
      path(corners,colors[parts.indexOf(name)],false,!!selected && name!==selected)
    }
    if (trace) path(trace.corners,colors[parts.indexOf(selected)],true,false)
  }
  return {draw,clear}
}
