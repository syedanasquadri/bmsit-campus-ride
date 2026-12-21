// Realistic low-poly cars: an extruded side profile (bonnet, sloped windscreen,
// roof, hatch), glass, wheels with hubcaps, lights and bumpers.
// Every part is one InstancedMesh, so a full parking lot costs ~8 draw calls.

import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CuboidCollider, RigidBody } from '@react-three/rapier'
import { BoxGeometry, Color, CylinderGeometry, ExtrudeGeometry, InstancedMesh, Matrix4, Object3D, Shape } from 'three'
import { FIELDS, MAIN_ROAD, toMetres, toWorld } from '../campus'
import { player } from '../store'

export type Car = { x: number; z: number; rot: number; color: string; kind: 0 | 1 | 2 }

// hatchback, sedan, SUV: length scale, height scale
const KINDS = [
  { len: 1, h: 1 },
  { len: 1.12, h: 0.96 },
  { len: 1.1, h: 1.14 },
]

// Real Indian car parks: mostly white and silver, some grey/black, a few colours.
const COLORS = ['#f4f5f6', '#f4f5f6', '#f4f5f6', '#c3c7cc', '#c3c7cc', '#8a9097', '#2a2e35', '#1b1d22', '#a3121c', '#1d4f91', '#6b1f2a', '#d8cbb3', '#ffffff']

function profile(points: [number, number][], depth: number, bevel: number) {
  const s = new Shape()
  points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)))
  s.closePath()
  const g = new ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 1 })
  g.translate(0, 0, -depth / 2)
  g.rotateY(-Math.PI / 2) // profile x → car length (local z), extrusion → width (local x)
  return g
}

// side profile (length along x, height along y), front of the car at +x
const bodyGeo = profile(
  [
    [1.92, 0.32],
    [1.96, 0.62],
    [1.86, 0.8],
    [0.95, 0.93],
    [0.3, 1.38],
    [-1.45, 1.4],
    [-1.86, 1.02],
    [-1.94, 0.6],
    [-1.9, 0.32],
  ],
  1.56,
  0.06,
)
const glassGeo = profile(
  [
    [1.0, 0.96],
    [0.34, 1.41],
    [-1.47, 1.43],
    [-1.92, 1.02],
    [-1.6, 0.96],
  ],
  1.6,
  0,
)
const wheelGeo = new CylinderGeometry(0.31, 0.31, 0.22, 14).rotateZ(Math.PI / 2)
const hubGeo = new CylinderGeometry(0.17, 0.17, 0.24, 10).rotateZ(Math.PI / 2)
const lightGeo = new BoxGeometry(0.34, 0.12, 0.05)
const bumperGeo = new BoxGeometry(1.62, 0.18, 0.12)
const mirrorGeo = new BoxGeometry(0.12, 0.1, 0.16)

const WHEELS: [number, number][] = [
  [-0.79, 1.22],
  [0.79, 1.22],
  [-0.79, -1.2],
  [0.79, -1.2],
]

function useCarParts(cars: Car[]) {
  const refs = {
    body: useRef<InstancedMesh>(null),
    glass: useRef<InstancedMesh>(null),
    wheel: useRef<InstancedMesh>(null),
    hub: useRef<InstancedMesh>(null),
    head: useRef<InstancedMesh>(null),
    tail: useRef<InstancedMesh>(null),
    bumper: useRef<InstancedMesh>(null),
    mirror: useRef<InstancedMesh>(null),
  }
  const tmp = useMemo(() => ({ car: new Object3D(), part: new Object3D(), m: new Matrix4() }), [])

  const place = (i: number, c: Car) => {
    const k = KINDS[c.kind]
    tmp.car.position.set(c.x, 0, c.z)
    tmp.car.rotation.set(0, c.rot, 0)
    tmp.car.scale.set(1, 1, 1)
    tmp.car.updateMatrix()
    const put = (mesh: InstancedMesh | null, idx: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
      if (!mesh) return
      tmp.part.position.set(x, y, z)
      tmp.part.scale.set(sx, sy, sz)
      tmp.part.updateMatrix()
      tmp.m.multiplyMatrices(tmp.car.matrix, tmp.part.matrix)
      mesh.setMatrixAt(idx, tmp.m)
    }
    put(refs.body.current, i, 0, 0, 0, 1, k.h, k.len)
    put(refs.glass.current, i, 0, 0, 0, 1, k.h, k.len)
    WHEELS.forEach(([wx, wz], w) => {
      put(refs.wheel.current, i * 4 + w, wx, 0.31, wz * k.len)
      put(refs.hub.current, i * 4 + w, wx, 0.31, wz * k.len)
    })
    const front = 1.97 * k.len
    const back = -1.97 * k.len
    put(refs.head.current, i * 2, -0.52, 0.72 * k.h, front)
    put(refs.head.current, i * 2 + 1, 0.52, 0.72 * k.h, front)
    put(refs.tail.current, i * 2, -0.58, 0.82 * k.h, back)
    put(refs.tail.current, i * 2 + 1, 0.58, 0.82 * k.h, back)
    put(refs.bumper.current, i * 2, 0, 0.4, front + 0.02)
    put(refs.bumper.current, i * 2 + 1, 0, 0.4, back - 0.02)
    put(refs.mirror.current, i * 2, -0.92, 1.0 * k.h, 0.72 * k.len)
    put(refs.mirror.current, i * 2 + 1, 0.92, 1.0 * k.h, 0.72 * k.len)
  }

  const flush = () => {
    for (const r of Object.values(refs)) if (r.current) r.current.instanceMatrix.needsUpdate = true
  }

  const meshes = (n: number) => (
    <>
      <instancedMesh ref={refs.body} args={[bodyGeo, undefined, n]} castShadow receiveShadow>
        <meshStandardMaterial metalness={0.45} roughness={0.32} />
      </instancedMesh>
      <instancedMesh ref={refs.glass} args={[glassGeo, undefined, n]}>
        <meshStandardMaterial color="#1c2833" metalness={0.6} roughness={0.08} />
      </instancedMesh>
      <instancedMesh ref={refs.wheel} args={[wheelGeo, undefined, n * 4]}>
        <meshStandardMaterial color="#141414" roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={refs.hub} args={[hubGeo, undefined, n * 4]}>
        <meshStandardMaterial color="#c9ced4" metalness={0.8} roughness={0.25} />
      </instancedMesh>
      <instancedMesh ref={refs.head} args={[lightGeo, undefined, n * 2]}>
        <meshStandardMaterial color="#fffbe6" emissive="#fff6c8" emissiveIntensity={0.6} />
      </instancedMesh>
      <instancedMesh ref={refs.tail} args={[lightGeo, undefined, n * 2]}>
        <meshStandardMaterial color="#d0021b" emissive="#b00010" emissiveIntensity={0.5} />
      </instancedMesh>
      <instancedMesh ref={refs.bumper} args={[bumperGeo, undefined, n * 2]}>
        <meshStandardMaterial color="#2b2b2b" roughness={0.7} />
      </instancedMesh>
      <instancedMesh ref={refs.mirror} args={[mirrorGeo, undefined, n * 2]}>
        <meshStandardMaterial color="#2b2b2b" />
      </instancedMesh>
    </>
  )

  const paint = () => {
    const col = new Color()
    cars.forEach((c, i) => refs.body.current!.setColorAt(i, col.set(c.color)))
    if (refs.body.current!.instanceColor) refs.body.current!.instanceColor.needsUpdate = true
  }

  return { place, flush, meshes, paint }
}

function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
}

/** Cars parked in rows in the oval lot. */
export function ParkedCars() {
  const cars = useMemo(() => {
    const r = rng(99)
    const lot = FIELDS.find((f) => f.id === 'parking')!
    const [cx, cz] = toWorld(lot.at)
    const a = toMetres(lot.size[0]) / 2
    const b = toMetres(lot.size[1]) / 2
    const rot = -((lot.rot ?? 0) * Math.PI) / 180
    const out: Car[] = []
    for (let row = -2; row <= 2; row++) {
      const lz = row * 7.5
      for (let lx = -a; lx <= a; lx += 2.6) {
        const inside = (lx * lx) / ((a - 3) * (a - 3)) + (lz * lz) / ((b - 3) * (b - 3)) < 1
        if (!inside || r() < 0.22) continue
        const facing = (row + 2) % 2 ? 0 : Math.PI // alternate rows nose-in / nose-out
        out.push({
          x: cx + lx * Math.cos(rot) + lz * Math.sin(rot),
          z: cz - lx * Math.sin(rot) + lz * Math.cos(rot),
          rot: rot + facing + (r() - 0.5) * 0.08,
          color: COLORS[Math.floor(r() * COLORS.length)],
          kind: Math.floor(r() * 3) as Car['kind'],
        })
      }
    }
    return out
  }, [])

  const parts = useCarParts(cars)
  useLayoutEffect(() => {
    cars.forEach((c, i) => parts.place(i, c))
    parts.flush()
    parts.paint()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cars])

  return (
    <>
      {parts.meshes(cars.length)}
      <RigidBody type="fixed" colliders={false}>
        {cars.map((c, i) => (
          <CuboidCollider key={i} args={[0.85, 0.75, 2.05]} position={[c.x, 0.75, c.z]} rotation={[0, c.rot, 0]} />
        ))}
      </RigidBody>
    </>
  )
}

/** Traffic driving both ways along Doddaballapura Main Road (keeping left, as in India). */
export function Traffic() {
  const [a, b] = MAIN_ROAD.points.map(toWorld)
  const len = Math.hypot(b[0] - a[0], b[1] - a[1])
  const dx = (b[0] - a[0]) / len
  const dz = (b[1] - a[1]) / len

  const lanes = useMemo(() => {
    const r = rng(5)
    const out: (Car & { d: number; dir: 1 | -1; speed: number })[] = []
    for (let i = 0; i < 10; i++) {
      const dir = (i % 2 ? 1 : -1) as 1 | -1
      out.push({ x: 0, z: 0, rot: 0, d: r() * len, dir, speed: 7 + r() * 5, color: COLORS[Math.floor(r() * COLORS.length)], kind: Math.floor(r() * 3) as Car['kind'] })
    }
    return out
  }, [len])

  const parts = useCarParts(lanes)
  useLayoutEffect(() => parts.paint(), [lanes]) // eslint-disable-line react-hooks/exhaustive-deps

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    lanes.forEach((c, i) => {
      // brake for the rider if they're just ahead in this lane
      const fx = dx * c.dir
      const fz = dz * c.dir
      const rx = player.x - c.x
      const rz = player.z - c.z
      const ahead = rx * fx + rz * fz
      const lateral = Math.abs(rx * fz - rz * fx)
      const blocked = ahead > 0 && ahead < 9 && lateral < 2.4
      if (!blocked) c.d = (c.d + c.dir * c.speed * dt + len) % len
      // travelling in +dir keeps to its left-hand lane
      const side = c.dir === 1 ? 1 : -1
      const off = 2.8 * side
      c.x = a[0] + dx * c.d + dz * off
      c.z = a[1] + dz * c.d - dx * off
      c.rot = Math.atan2(dx * c.dir, dz * c.dir)
      parts.place(i, c)
    })
    parts.flush()
  })

  return <>{parts.meshes(lanes.length)}</>
}
