import { BUILDINGS, FIELDS, MAIN_ROAD, ORIGIN, ROADS, SCALE, toMetres, toWorld, wallXAt, type ArcPart, type BoxPart, type Field, type P } from './campus'

const DEG = Math.PI / 180

/** World-space info for a box part. rotY is the three.js rotation about Y. */
export function boxWorld(p: BoxPart) {
  const [x, z] = toWorld(p.at)
  return { x, z, w: toMetres(p.size[0]), d: toMetres(p.size[1]), rotY: -(p.rot ?? 0) * DEG }
}

/** Split an arc building into straight segments. */
export function arcSegments(p: ArcPart) {
  const n = Math.max(6, Math.round(Math.abs(p.to - p.from) / 6))
  const rMid = toMetres((p.rInner + p.rOuter) / 2)
  const depth = toMetres(p.rOuter - p.rInner)
  const [cx, cz] = toWorld(p.center)
  const step = ((p.to - p.from) * DEG) / n
  return Array.from({ length: n }, (_, i) => {
    const a = p.from * DEG + step * (i + 0.5)
    return {
      x: cx + Math.cos(a) * rMid,
      z: cz + Math.sin(a) * rMid,
      rotY: -a,
      depth,
      length: Math.abs(step) * rMid * 1.04,
    }
  })
}

/** Road polyline → straight segments in world metres */
export function roadSegments(points: P[]) {
  const out: { x: number; z: number; len: number; rotY: number; a: P; b: P }[] = []
  for (let i = 0; i < points.length - 1; i++) {
    const a = toWorld(points[i])
    const b = toWorld(points[i + 1])
    const dx = b[0] - a[0]
    const dz = b[1] - a[1]
    out.push({ x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, len: Math.hypot(dx, dz), rotY: Math.atan2(dx, dz), a, b })
  }
  return out
}

export function distToSegment(px: number, pz: number, a: P, b: P) {
  const dx = b[0] - a[0]
  const dz = b[1] - a[1]
  const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz || 1)))
  return Math.hypot(px - (a[0] + t * dx), pz - (a[1] + t * dz))
}

function inField(x: number, z: number, f: Field, margin: number) {
  const [cx, cz] = toWorld(f.at)
  const r = -(f.rot ?? 0) * DEG
  // into field-local axes
  const lx = (x - cx) * Math.cos(r) - (z - cz) * Math.sin(r)
  const lz = (x - cx) * Math.sin(r) + (z - cz) * Math.cos(r)
  const hw = toMetres(f.size[0]) / 2 + margin
  const hd = toMetres(f.size[1]) / 2 + margin
  if (f.shape === 'rect') return Math.abs(lx) < hw && Math.abs(lz) < hd
  return (lx * lx) / (hw * hw) + (lz * lz) / (hd * hd) < 1
}

function inBox(x: number, z: number, p: BoxPart, margin: number) {
  const b = boxWorld(p)
  const lx = (x - b.x) * Math.cos(b.rotY) - (z - b.z) * Math.sin(b.rotY)
  const lz = (x - b.x) * Math.sin(b.rotY) + (z - b.z) * Math.cos(b.rotY)
  return Math.abs(lx) < b.w / 2 + margin && Math.abs(lz) < b.d / 2 + margin
}

function inArc(x: number, z: number, p: ArcPart, margin: number) {
  const [cx, cz] = toWorld(p.center)
  const r = Math.hypot(x - cx, z - cz)
  if (r < toMetres(p.rInner) - margin || r > toMetres(p.rOuter) + margin) return false
  let a = Math.atan2(z - cz, x - cx) / DEG
  const lo = Math.min(p.from, p.to) - 3
  const hi = Math.max(p.from, p.to) + 3
  while (a < lo) a += 360
  while (a > hi) a -= 360
  return a >= lo && a <= hi
}

/** Is this world point free for a tree? */
/** buildingMargin: how far trees keep away from walls (m) */
export function isFreeForTree(x: number, z: number, roadMargin = 3.6, buildingMargin = 16) {
  // stay inside the campus wall (with a margin)
  const pxX = x / SCALE + ORIGIN[0]
  const pxY = z / SCALE + ORIGIN[1]
  if (pxX > wallXAt(pxY) - 8) return false
  for (const road of [...ROADS, MAIN_ROAD]) {
    for (const s of roadSegments(road.points)) if (distToSegment(x, z, s.a, s.b) < road.width / 2 + roadMargin) return false
  }
  for (const b of BUILDINGS)
    for (const p of b.parts) if (p.kind === 'box' ? inBox(x, z, p, buildingMargin) : inArc(x, z, p, buildingMargin)) return false
  for (const f of FIELDS) if (inField(x, z, f, 2)) return false
  return true
}

/** Distance from a world point to the nearest campus road edge (negative = on the road). */
export function insideOtherRoad(x: number, z: number, skip: number) {
  const near = (r: (typeof ROADS)[number]) => roadSegments(r.points).some((s) => distToSegment(x, z, s.a, s.b) < r.width / 2 + 0.3)
  return near(MAIN_ROAD) || ROADS.some((r, i) => i !== skip && near(r))
}
