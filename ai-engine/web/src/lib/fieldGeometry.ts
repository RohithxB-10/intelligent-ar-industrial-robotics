import { Matrix4, Ray, Vector3 } from 'three'

export const parts = ['Base', 'Swivel frame', 'Lower arm', 'Upper arm', 'Wrist', 'Tool flange']
export type Label = { name: string; pos: number[]; side: number[] }

export function triangulate(a: Ray, b: Ray) {
  if (a.direction.angleTo(b.direction) < Math.PI / 18) return 'angle'
  const w = a.origin.clone().sub(b.origin)
  const d = a.direction.dot(b.direction)
  const e = a.direction.dot(w), f = b.direction.dot(w)
  const ta = (d*f-e)/(1-d*d), tb = (f-d*e)/(1-d*d)
  const p = a.at(ta, new Vector3()), q = b.at(tb, new Vector3())
  if (ta < 0 || tb < 0 || p.distanceTo(q) > 0.1 || !Number.isFinite(ta+tb)) return 'miss'
  return p.add(q).multiplyScalar(0.5)
}

export function robotFrame(first: Vector3, second: Vector3) {
  const z = second.clone().sub(first).setY(0)
  if (z.length() < 0.2) return null
  const y = new Vector3(0,1,0)
  return new Matrix4().makeBasis(y.clone().cross(z.normalize()), y, z).setPosition(first)
}

export function tapRay(x: number, y: number, world: Matrix4, projection: Matrix4) {
  const origin = new Vector3().setFromMatrixPosition(world)
  const direction = new Vector3(x,y,0).applyMatrix4(projection.clone().invert()).transformDirection(world)
  return new Ray(origin,direction)
}

/** Use the widest saved pair so users can realign without separate setup spots. */
export function references(labels: Label[]) {
  let best = 0.2
  let pair = labels.slice(0,1)
  for (const a of labels) for (const b of labels) {
    const distance = Math.hypot(a.pos[0]-b.pos[0],a.pos[2]-b.pos[2])
    if (distance >= best && (pair.length === 1 || distance > best)) {
      best = distance
      pair = [a,b]
    }
  }
  return pair
}

export function alignLabels(refs: Label[], points: Vector3[], side: Vector3) {
  const origin = new Vector3().fromArray(refs[0].pos)
  const savedEnd = refs[1] ? new Vector3().fromArray(refs[1].pos)
    : origin.clone().add(new Vector3().fromArray(refs[0].side).setY(0).normalize())
  const end = points[1] ?? points[0].clone().add(side.clone().setY(0).normalize())
  const saved = robotFrame(origin,savedEnd)
  const current = robotFrame(points[0],end)
  if (refs[1] && (!current || !saved ||
    Math.abs(origin.distanceTo(savedEnd)-points[0].distanceTo(end)) > 0.2)) return null
  if (!current || !saved) return new Matrix4().setPosition(points[0].clone().sub(origin))
  return current.multiply(saved.invert())
}

