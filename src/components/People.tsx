// Students all over campus, drawn with a handful of instanced meshes
// (one per body part) so a couple of hundred people stay cheap on phones.
//
//  - walkers stroll up and down the footpaths and stop when your bike gets close
//  - groups chat near every landmark
//  - diners sit at the Kuteera tables
//  - runners jog round the sports ground, players bounce on the volleyball court

import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BoxGeometry, Color, InstancedMesh, Matrix4, Object3D, SphereGeometry } from 'three'
import { CANTEEN, FIELDS, PEOPLE_GROUPS, ROADS, RUN_LOOP, WALK_ROADS, toWorld, type P } from '../campus'
import { roadSegments } from '../geo'
import { player } from '../store'

const DEG = Math.PI / 180

const SHIRTS = ['#ff4757', '#ffa502', '#2ed573', '#1e90ff', '#ff6b81', '#eccc68', '#7bed9f', '#70a1ff', '#a29bfe', '#fd79a8', '#00cec9', '#ffffff', '#e17055', '#6c5ce7', '#fdcb6e']
const KURTAS = ['#e84393', '#fd79a8', '#fdcb6e', '#00b894', '#6c5ce7', '#e17055', '#0984e3', '#d63031', '#ffeaa7', '#a29bfe']
const PANTS = ['#2d3436', '#34495e', '#273c75', '#3d5a80', '#636e72', '#c8b6a6', '#1e272e']
const SKIN = ['#8d5524', '#a0662f', '#c68642', '#b5773f', '#7a4a1e', '#d4a373']
const HAIR = ['#1b1b1b', '#2d1e12', '#3b2a1a', '#121212']
const SCARVES = ['#2d3436', '#6c5ce7', '#e84393', '#00b894', '#0984e3', '#fdcb6e']

type Pose = 'walk' | 'stand' | 'sit' | 'run' | 'hop'

type Person = {
  x: number
  z: number
  rot: number
  pose: Pose
  shirt: string
  pants: string
  skin: string
  hair: string
  kurta: boolean // long top down to the knees
  scarf: boolean // head covered
  phase: number
  // walkers: a path to follow back and forth
  path?: P[]
  pathLen?: number
  dist?: number
  dir?: 1 | -1
  speed?: number
  // runners: an ellipse
  loop?: { cx: number; cz: number; a: number; b: number; rot: number }
}

function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
}

function makeLook(r: () => number) {
  const female = r() < 0.45
  const kurta = female && r() < 0.7
  return {
    shirt: (kurta ? KURTAS : SHIRTS)[Math.floor(r() * (kurta ? KURTAS : SHIRTS).length)],
    pants: PANTS[Math.floor(r() * PANTS.length)],
    skin: SKIN[Math.floor(r() * SKIN.length)],
    hair: HAIR[Math.floor(r() * HAIR.length)],
    kurta,
    scarf: female && r() < 0.35,
  }
}

/** Offset a road polyline sideways (world metres) to get a footpath to walk along. */
function footpath(points: P[], offset: number): P[] {
  const out: P[] = []
  for (const s of roadSegments(points)) {
    const nx = Math.cos(s.rotY) * offset
    const nz = -Math.sin(s.rotY) * offset
    out.push([s.a[0] + nx, s.a[1] + nz], [s.b[0] + nx, s.b[1] + nz])
  }
  return out
}

function polyLength(path: P[]) {
  let n = 0
  for (let i = 0; i < path.length - 1; i++) n += Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1])
  return n
}

function pointAt(path: P[], d: number): { x: number; z: number; rot: number } {
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, az] = path[i]
    const [bx, bz] = path[i + 1]
    const len = Math.hypot(bx - ax, bz - az)
    if (d <= len || i === path.length - 2) {
      const t = len ? Math.min(1, d / len) : 0
      return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, rot: Math.atan2(bx - ax, bz - az) }
    }
    d -= len
  }
  return { x: path[0][0], z: path[0][1], rot: 0 }
}

function buildPeople(): Person[] {
  const r = rng(2024)
  const people: Person[] = []

  // ── walkers on footpaths ──
  for (const ri of WALK_ROADS) {
    const road = ROADS[ri]
    for (const side of [-1, 1]) {
      const path = footpath(road.points, side * (road.width / 2 + 1.15))
      const len = polyLength(path)
      const n = Math.max(1, Math.round(len / 22))
      for (let i = 0; i < n; i++) {
        const dist = r() * len
        const p = pointAt(path, dist)
        people.push({
          ...p,
          ...makeLook(r),
          pose: 'walk',
          phase: r() * 10,
          path,
          pathLen: len,
          dist,
          dir: r() < 0.5 ? 1 : -1,
          speed: 1.0 + r() * 0.6,
        })
      }
    }
  }

  // ── groups chatting, standing in a little circle ──
  for (const g of PEOPLE_GROUPS) {
    const [cx, cz] = toWorld(g.at)
    for (let i = 0; i < g.count; i++) {
      const a = (i / g.count) * Math.PI * 2 + r() * 0.4
      const rad = 0.75 + g.count * 0.12
      const x = cx + Math.cos(a) * rad
      const z = cz + Math.sin(a) * rad
      people.push({ x, z, rot: Math.atan2(cx - x, cz - z), pose: 'stand', phase: r() * 10, ...makeLook(r) })
    }
  }

  // ── diners at the Kuteera tables ──
  {
    const o = new Object3D()
    o.position.set(...([toWorld(CANTEEN.at)[0], 0, toWorld(CANTEEN.at)[1]] as [number, number, number]))
    o.rotation.y = -CANTEEN.rot * DEG
    o.updateMatrixWorld()
    const v = new Object3D()
    o.add(v)
    for (const px of [-7.5, 7.5])
      for (const tx of [-2.6, 0, 2.6])
        for (const tz of [-1.6, 1.6])
          for (const sx of [-1, 1])
            for (const sz of [-0.6, 0.6]) {
              if (r() < 0.35) continue
              v.position.set(px + tx + sx * 0.62, 0.16, 1.5 + tz + sz)
              v.updateMatrixWorld()
              const x = v.matrixWorld.elements[12]
              const z = v.matrixWorld.elements[14]
              const rot = -CANTEEN.rot * DEG + (sx > 0 ? -Math.PI / 2 : Math.PI / 2)
              people.push({ x, z, rot, pose: 'sit', phase: r() * 10, ...makeLook(r) })
            }
    // queue at the counter
    for (let i = 0; i < 4; i++) {
      v.position.set(-3 + i * 0.9, 0, -5.4)
      v.updateMatrixWorld()
      people.push({ x: v.matrixWorld.elements[12], z: v.matrixWorld.elements[14], rot: -CANTEEN.rot * DEG + Math.PI, pose: 'stand', phase: r() * 10, ...makeLook(r) })
    }
  }

  // ── runners on the sports ground ──
  {
    const g = RUN_LOOP
    for (let i = 0; i < 7; i++) {
      people.push({ x: 0, z: 0, rot: 0, pose: 'run', phase: (i / 7) * Math.PI * 2, loop: g, ...makeLook(r), kurta: false, scarf: false })
    }
  }

  // ── players on the basketball court and the mud volleyball ground ──
  for (const [id, perSide, spread] of [
    ['basketball', 3, 3.5],
    ['volleyball', 4, 2.6],
  ] as const) {
    const court = FIELDS.find((f) => f.id === id)!
    const [cx, cz] = toWorld(court.at)
    for (const side of [-1, 1])
      for (let i = 0; i < perSide; i++) {
        const x = cx + (i - (perSide - 1) / 2) * spread + (r() - 0.5)
        const z = cz + side * (3 + (i % 2) * 3 + r())
        people.push({ x, z, rot: side > 0 ? Math.PI : 0, pose: 'hop', phase: r() * 10, ...makeLook(r), kurta: false })
      }
  }

  return people
}

// ── geometry for each body part, pivoted so rotations look natural ──
const legGeo = new BoxGeometry(0.14, 0.86, 0.16).translate(0, -0.43, 0) // hangs from the hip
const armGeo = new BoxGeometry(0.1, 0.6, 0.11).translate(0, -0.3, 0) // hangs from the shoulder
const torsoGeo = new BoxGeometry(0.4, 0.6, 0.24)
const headGeo = new SphereGeometry(0.13, 10, 8)
const hairGeo = new SphereGeometry(0.14, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55)

export function People() {
  const people = useMemo(buildPeople, [])
  const n = people.length
  const legs = useRef<InstancedMesh>(null)
  const arms = useRef<InstancedMesh>(null)
  const torsos = useRef<InstancedMesh>(null)
  const heads = useRef<InstancedMesh>(null)
  const hair = useRef<InstancedMesh>(null)

  const tmp = useMemo(() => ({ body: new Object3D(), part: new Object3D(), m: new Matrix4() }), [])

  /** Write all body-part matrices for person i at time t. */
  const pose = (i: number, p: Person, t: number) => {
    const { body, part } = tmp
    body.position.set(p.x, 0, p.z)
    body.rotation.set(0, p.rot, 0)
    body.updateMatrix()

    const moving = p.pose === 'walk' || p.pose === 'run'
    const freq = p.pose === 'run' ? 11 : 7
    const swing = moving && (p.speed ?? 1) > 0 ? Math.sin(t * freq + p.phase) * (p.pose === 'run' ? 0.75 : 0.45) : 0
    const hop = p.pose === 'hop' ? Math.max(0, Math.sin(t * 4 + p.phase)) * 0.35 : 0
    const bob = p.pose === 'run' ? Math.abs(Math.sin(t * freq + p.phase)) * 0.08 : 0
    const sit = p.pose === 'sit'
    const hipY = (sit ? 0.5 : 0.88) + hop + bob

    const put = (mesh: InstancedMesh, idx: number, x: number, y: number, z: number, rx = 0, sx = 1, sy = 1, sz = 1, rz = 0) => {
      part.position.set(x, y, z)
      part.rotation.set(rx, 0, rz)
      part.scale.set(sx, sy, sz)
      part.updateMatrix()
      tmp.m.multiplyMatrices(body.matrix, part.matrix)
      mesh.setMatrixAt(idx, tmp.m)
    }

    // legs (sitting: thighs forward)
    put(legs.current!, i * 2, -0.1, hipY, 0, sit ? -Math.PI / 2 : swing)
    put(legs.current!, i * 2 + 1, 0.1, hipY, 0, sit ? -Math.PI / 2 : -swing)
    // torso; a kurta runs down to the knees
    const torsoY = hipY + 0.3
    if (p.kurta) put(torsos.current!, i, 0, torsoY - 0.17, 0, 0, 1.02, 1.55, 1.05)
    else put(torsos.current!, i, 0, torsoY, 0)
    // arms swing opposite to legs; chatting groups gesture a little
    const gesture = p.pose === 'stand' ? Math.sin(t * 1.3 + p.phase) * 0.18 - 0.08 : 0
    const armUp = p.pose === 'hop' ? -2.6 + Math.sin(t * 4 + p.phase) * 0.3 : 0
    const sitReach = sit ? -0.9 : 0
    put(arms.current!, i * 2, -0.27, torsoY + 0.27, 0, -swing + gesture + armUp + sitReach, 1, 1, 1, 0.06)
    put(arms.current!, i * 2 + 1, 0.27, torsoY + 0.27, 0, swing - gesture * 0.5 + armUp + sitReach, 1, 1, 1, -0.06)
    // head + hair (or a head scarf)
    const headY = torsoY + 0.45
    put(heads.current!, i, 0, headY, 0)
    if (p.scarf) put(hair.current!, i, 0, headY - 0.06, -0.01, 0, 1.15, 1.6, 1.15)
    else put(hair.current!, i, 0, headY + 0.01, -0.015)
  }

  useLayoutEffect(() => {
    const c = new Color()
    people.forEach((p, i) => {
      pose(i, p, 0)
      legs.current!.setColorAt(i * 2, c.set(p.pants))
      legs.current!.setColorAt(i * 2 + 1, c.set(p.pants))
      arms.current!.setColorAt(i * 2, c.set(p.kurta || r01(i) < 0.6 ? p.shirt : p.skin))
      arms.current!.setColorAt(i * 2 + 1, c.set(p.kurta || r01(i) < 0.6 ? p.shirt : p.skin))
      torsos.current!.setColorAt(i, c.set(p.shirt))
      heads.current!.setColorAt(i, c.set(p.skin))
      hair.current!.setColorAt(i, c.set(p.scarf ? SCARVES[i % SCARVES.length] : p.hair))
    })
    for (const m of [legs, arms, torsos, heads, hair]) {
      m.current!.instanceMatrix.needsUpdate = true
      if (m.current!.instanceColor) m.current!.instanceColor.needsUpdate = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [people])

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const t = clock.elapsedTime
    people.forEach((p, i) => {
      if (p.pose === 'walk' && p.path) {
        // step aside: stop when the bike is close
        const close = Math.hypot(player.x - p.x, player.z - p.z) < 3.2
        p.speed = close ? 0 : Math.abs(p.speed ?? 1) || 1.2
        if (!close) {
          p.dist! += p.dir! * p.speed * dt
          if (p.dist! > p.pathLen!) {
            p.dist = p.pathLen!
            p.dir = -1
          } else if (p.dist! < 0) {
            p.dist = 0
            p.dir = 1
          }
        }
        const q = pointAt(p.path, p.dist!)
        p.x = q.x
        p.z = q.z
        p.rot = p.dir === 1 ? q.rot : q.rot + Math.PI
        pose(i, p, t)
      } else if (p.pose === 'run' && p.loop) {
        const L = p.loop
        const a = t * 0.12 + p.phase
        const lx = Math.cos(a) * L.a
        const lz = Math.sin(a) * L.b
        p.x = L.cx + lx * Math.cos(L.rot) + lz * Math.sin(L.rot)
        p.z = L.cz - lx * Math.sin(L.rot) + lz * Math.cos(L.rot)
        // face along the direction of travel
        const tx = -Math.sin(a) * L.a
        const tz = Math.cos(a) * L.b
        p.rot = Math.atan2(tx * Math.cos(L.rot) + tz * Math.sin(L.rot), -tx * Math.sin(L.rot) + tz * Math.cos(L.rot))
        pose(i, p, t)
      } else if (p.pose === 'stand' || p.pose === 'hop') {
        // idle animation is subtle, so only refresh people near the rider
        if (Math.abs(player.x - p.x) < 70 && Math.abs(player.z - p.z) < 70) pose(i, p, t)
      }
    })
    for (const m of [legs, arms, torsos, heads, hair]) m.current!.instanceMatrix.needsUpdate = true
  })

  return (
    <group>
      <instancedMesh ref={legs} args={[legGeo, undefined, n * 2]} castShadow frustumCulled={false}>
        <meshStandardMaterial />
      </instancedMesh>
      <instancedMesh ref={arms} args={[armGeo, undefined, n * 2]} castShadow frustumCulled={false}>
        <meshStandardMaterial />
      </instancedMesh>
      <instancedMesh ref={torsos} args={[torsoGeo, undefined, n]} castShadow frustumCulled={false}>
        <meshStandardMaterial />
      </instancedMesh>
      <instancedMesh ref={heads} args={[headGeo, undefined, n]} frustumCulled={false}>
        <meshStandardMaterial />
      </instancedMesh>
      <instancedMesh ref={hair} args={[hairGeo, undefined, n]} frustumCulled={false}>
        <meshStandardMaterial />
      </instancedMesh>
    </group>
  )
}

/** stable pseudo-random 0..1 per index (short vs long sleeves) */
function r01(i: number) {
  return ((i * 9301 + 49297) % 233280) / 233280
}
