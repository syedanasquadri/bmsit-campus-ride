import { useLayoutEffect, useMemo, useRef } from 'react'
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier'
import { Html } from '@react-three/drei'
import { BoxGeometry, BufferGeometry, CanvasTexture, Color, InstancedMesh, MeshStandardMaterial, Object3D, RepeatWrapping, SRGBColorSpace, Texture } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {
  BOUNDS,
  BUILDINGS,
  FIELDS,
  MAIN_ROAD,
  ROADS,
  TOWN,
  WALL,
  WALL_DIR,
  toMetres,
  toWorld,
  wallXAt,
  type Building,
  type Field,
  type Road,
} from '../campus'
import { arcSegments, boxWorld, isFreeForTree, roadSegments } from '../geo'
import { groundTexture } from '../textures'
import { TOP_VIEW } from '../store'

const DEG = Math.PI / 180

export function Campus() {
  return (
    <>
      <Ground />
      <RoadMesh road={MAIN_ROAD} centreLine />
      {ROADS.map((r, i) => (
        <RoadMesh key={i} road={r} layer={i} />
      ))}
      {FIELDS.map((f) => (
        <FieldMesh key={f.id} f={f} />
      ))}
      <ParkedCars />
      {BUILDINGS.map((b) => (
        <BuildingMesh key={b.id} b={b} />
      ))}
      <Town />
      <CompoundWall />
      <Trees />
      <Boundary />
    </>
  )
}

// ── ground ──────────────────────────────────────────────────

function Ground() {
  const [x0, x1, z0, z1] = BOUNDS
  const cx = (x0 + x1) / 2
  const cz = (z0 + z1) / 2
  const w = x1 - x0 + 200
  const d = z1 - z0 + 200
  return (
    <RigidBody type="fixed" colliders={false}>
      <CuboidCollider args={[w / 2, 0.5, d / 2]} position={[cx, -0.5, cz]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0, cz]} receiveShadow>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial map={groundTexture(w / 24, d / 24)} />
      </mesh>
    </RigidBody>
  )
}

// ── roads ───────────────────────────────────────────────────

const SURFACE = { asphalt: '#55595f', dirt: '#b98a62', paver: '#b4644c' }

function RoadMesh({ road, layer = 0, centreLine = false }: { road: Road; layer?: number; centreLine?: boolean }) {
  const y = road.surface === 'asphalt' ? 0.03 : 0.025 + layer * 0.0005
  const color = SURFACE[road.surface]
  const segs = roadSegments(road.points)
  return (
    <group>
      {segs.map((s, i) => (
        <group key={i} position={[s.x, y, s.z]} rotation={[0, s.rotY, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[road.width, s.len]} />
            <meshStandardMaterial color={color} />
          </mesh>
          {centreLine && <Dashes len={s.len} />}
        </group>
      ))}
      {/* round joints so corners look smooth */}
      {road.points.slice(1, -1).map((p, i) => {
        const [x, z] = toWorld(p)
        return (
          <mesh key={`j${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[x, y, z]} receiveShadow>
            <circleGeometry args={[road.width / 2, 20]} />
            <meshStandardMaterial color={color} />
          </mesh>
        )
      })}
    </group>
  )
}

function Dashes({ len }: { len: number }) {
  const ref = useRef<InstancedMesh>(null)
  const n = Math.floor(len / 8)
  useLayoutEffect(() => {
    const o = new Object3D()
    o.rotation.set(-Math.PI / 2, 0, 0)
    for (let j = 0; j < n; j++) {
      o.position.set(0, 0.01, -len / 2 + 4 + j * 8)
      o.updateMatrix()
      ref.current!.setMatrixAt(j, o.matrix)
    }
    ref.current!.instanceMatrix.needsUpdate = true
  }, [len, n])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, n]}>
      <planeGeometry args={[0.3, 3.5]} />
      <meshStandardMaterial color="#f5f5f5" />
    </instancedMesh>
  )
}

// ── grounds, courts, parking ────────────────────────────────

function FieldMesh({ f }: { f: Field }) {
  const [x, z] = toWorld(f.at)
  const w = toMetres(f.size[0])
  const d = toMetres(f.size[1])
  return (
    <group position={[x, 0.035, z]} rotation={[0, -(f.rot ?? 0) * DEG, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} scale={f.shape === 'ellipse' ? [w / 2, d / 2, 1] : [1, 1, 1]} receiveShadow>
        {f.shape === 'ellipse' ? <circleGeometry args={[1, 48]} /> : <planeGeometry args={[w, d]} />}
        <meshStandardMaterial color={f.color} />
      </mesh>
      {f.lines === 'cricket' && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
          <planeGeometry args={[3, 20]} />
          <meshStandardMaterial color="#d9b48a" />
        </mesh>
      )}
      {f.lines === 'court' && (
        <>
          {[
            [0, d / 2 - 0.5, w - 1, 0.15],
            [0, -d / 2 + 0.5, w - 1, 0.15],
            [w / 2 - 0.5, 0, 0.15, d - 1],
            [-w / 2 + 0.5, 0, 0.15, d - 1],
            [0, 0, w - 1, 0.15],
          ].map(([lx, lz, lw, ld], i) => (
            <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[lx, 0.01, lz]}>
              <planeGeometry args={[lw, ld]} />
              <meshStandardMaterial color="#ffffff" />
            </mesh>
          ))}
          {/* net */}
          {[-1, 1].map((s) => (
            <mesh key={s} position={[(s * (w - 1)) / 2, 1.2, 0]} castShadow>
              <cylinderGeometry args={[0.06, 0.06, 2.4]} />
              <meshStandardMaterial color="#ddd" />
            </mesh>
          ))}
          <mesh position={[0, 2.1, 0]}>
            <boxGeometry args={[w - 1, 0.7, 0.03]} />
            <meshStandardMaterial color="#eee" transparent opacity={0.5} />
          </mesh>
        </>
      )}
    </group>
  )
}

const CAR_COLORS = ['#e9ecef', '#adb5bd', '#212529', '#c1121f', '#1d3557', '#f1faee', '#6c757d', '#9d0208']

function ParkedCars() {
  const cars = useMemo(() => {
    const lot = FIELDS.find((f) => f.id === 'parking')!
    const [cx, cz] = toWorld(lot.at)
    const a = toMetres(lot.size[0]) / 2
    const b = toMetres(lot.size[1]) / 2
    const rot = -(lot.rot ?? 0) * DEG
    const out: { x: number; z: number; rot: number; color: string }[] = []
    let k = 0
    // rows of cars across the lot, leaving driving aisles
    for (let row = -2; row <= 2; row++) {
      const lz = row * 7.5
      for (let lx = -a; lx <= a; lx += 2.8) {
        const inside = (lx * lx) / ((a - 3) * (a - 3)) + (lz * lz) / ((b - 3) * (b - 3)) < 1
        k++
        if (!inside || k % 4 === 0) continue
        out.push({
          x: cx + lx * Math.cos(rot) + lz * Math.sin(rot),
          z: cz - lx * Math.sin(rot) + lz * Math.cos(rot),
          rot,
          color: CAR_COLORS[k % CAR_COLORS.length],
        })
      }
    }
    return out
  }, [])

  const bodies = useRef<InstancedMesh>(null)
  const cabins = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const o = new Object3D()
    const col = new Color()
    cars.forEach((c, i) => {
      o.rotation.set(0, c.rot, 0)
      o.position.set(c.x, 0.65, c.z)
      o.updateMatrix()
      bodies.current!.setMatrixAt(i, o.matrix)
      bodies.current!.setColorAt(i, col.set(c.color))
      o.position.set(c.x - Math.sin(c.rot) * 0.2, 1.3, c.z - Math.cos(c.rot) * 0.2)
      o.updateMatrix()
      cabins.current!.setMatrixAt(i, o.matrix)
    })
    bodies.current!.instanceMatrix.needsUpdate = true
    if (bodies.current!.instanceColor) bodies.current!.instanceColor.needsUpdate = true
    cabins.current!.instanceMatrix.needsUpdate = true
  }, [cars])

  return (
    <>
      <instancedMesh ref={bodies} args={[undefined, undefined, cars.length]} castShadow>
        <boxGeometry args={[1.8, 0.9, 4.2]} />
        <meshStandardMaterial />
      </instancedMesh>
      <instancedMesh ref={cabins} args={[undefined, undefined, cars.length]} castShadow>
        <boxGeometry args={[1.6, 0.6, 2.2]} />
        <meshStandardMaterial color="#223" />
      </instancedMesh>
      <RigidBody type="fixed" colliders={false}>
        {cars.map((c, i) => (
          <CuboidCollider key={i} args={[0.9, 0.8, 2.1]} position={[c.x, 0.8, c.z]} rotation={[0, c.rot, 0]} />
        ))}
      </RigidBody>
    </>
  )
}

// ── buildings ───────────────────────────────────────────────

const FLOOR = 3.5 // m per storey
const BAY = 4 // m per window bay

const facadeCache = new Map<string, MeshStandardMaterial>()
/** One material per building colour: a tiling window texture whose top rows are the roof colour. */
function facadeMaterial(wall: string, roof: string) {
  const key = wall + roof
  let m = facadeCache.get(key)
  if (m) return m
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  g.fillStyle = wall
  g.fillRect(0, 0, 64, 64)
  g.fillStyle = roof
  g.fillRect(0, 0, 64, 6) // slab band; also sampled for roofs
  g.fillStyle = '#2f6b82'
  g.fillRect(4, 22, 56, 26) // blue-green glass
  g.fillStyle = 'rgba(190,235,245,0.35)'
  g.fillRect(4, 22, 56, 7)
  g.fillStyle = '#26323b'
  g.fillRect(30, 22, 3, 26) // mullion
  g.fillRect(4, 46, 56, 2)
  const t: Texture = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.wrapS = t.wrapT = RepeatWrapping
  m = new MeshStandardMaterial({ map: t })
  facadeCache.set(key, m)
  return m
}

type Block = { x: number; z: number; rotY: number; w: number; h: number; d: number }

/** Box geometry with windows tiled per face and roof faces sampling the roof colour. */
function blockGeometry({ x, z, rotY, w, h, d }: Block) {
  const geo = new BoxGeometry(w, h, d)
  const uv = geo.attributes.uv
  // BoxGeometry faces, 4 vertices each: +x, -x, +y, -y, +z, -z
  const faces: ([number, number] | null)[] = [[d, h], [d, h], null, null, [w, h], [w, h]]
  faces.forEach((f, fi) => {
    for (let v = fi * 4; v < fi * 4 + 4; v++) {
      if (!f) uv.setXY(v, 0.5, 0.97)
      else uv.setXY(v, uv.getX(v) * Math.max(1, Math.round(f[0] / BAY)), uv.getY(v) * Math.max(1, Math.round(f[1] / FLOOR)))
    }
  })
  geo.translate(0, h / 2, 0)
  geo.rotateY(rotY)
  geo.translate(x, 0, z)
  return geo
}

/** Projecting floor slabs (merged into the facade mesh, sampling the white wall colour). */
function slabGeometries({ x, z, rotY, w, h, d }: Block) {
  const out: BufferGeometry[] = []
  for (let y = FLOOR; y < h - 0.5; y += FLOOR) {
    const g = new BoxGeometry(w + 0.7, 0.28, d + 0.7)
    const uv = g.attributes.uv
    for (let v = 0; v < uv.count; v++) uv.setXY(v, 0.02, 0.5)
    g.translate(0, y - 0.2, 0)
    g.rotateY(rotY)
    g.translate(x, 0, z)
    out.push(g)
  }
  return out
}

/** Vertical blue-glass strips (stair cores) on the long faces of tall blocks. */
function glassGeometries({ x, z, rotY, w, h, d }: Block, arc: boolean) {
  const out: BufferGeometry[] = []
  if (h < 12) return out
  const long = Math.max(w, d)
  const alongZ = d >= w
  const spots = arc ? [0] : long > 30 ? [-0.32, 0.32] : [0]
  for (const f of spots)
    for (const side of arc ? [1] : [-1, 1]) {
      const g = new BoxGeometry(alongZ ? 0.5 : 3.2, h - 1.5, alongZ ? 3.2 : 0.5)
      const ox = alongZ ? side * (w / 2 + 0.15) : f * long
      const oz = alongZ ? f * long : side * (d / 2 + 0.15)
      g.translate(arc ? w / 2 + 0.15 : ox, (h - 1.5) / 2 + 0.3, arc ? 0 : oz)
      g.rotateY(rotY)
      g.translate(x, 0, z)
      out.push(g)
    }
  return out
}

const GLASS = new MeshStandardMaterial({ color: '#3d7fa3', metalness: 0.35, roughness: 0.15 })

function buildingBlocks(b: Building): Block[] {
  return b.parts.flatMap((p) => {
    if (p.kind === 'box') {
      const bw = boxWorld(p)
      return [{ x: bw.x, z: bw.z, rotY: bw.rotY, w: bw.w, h: p.height, d: bw.d }]
    }
    return arcSegments(p).map((s) => ({ x: s.x, z: s.z, rotY: s.rotY, w: s.depth, h: p.height, d: s.length }))
  })
}

/** Merged mesh (1 draw call) + one collider per block. */
function Blocks({ blocks, color, roof, arc = false }: { blocks: Block[]; color: string; roof: string; arc?: boolean }) {
  const { geo, glass } = useMemo(() => {
    const parts = [...blocks.map(blockGeometry), ...blocks.flatMap(slabGeometries)]
    const merged = mergeGeometries(parts) as BufferGeometry
    parts.forEach((g) => g.dispose())
    // on curved buildings only every 4th segment gets a glass strip
    const glassParts = blocks.flatMap((b, i) => (arc && i % 4 !== 2 ? [] : glassGeometries(b, arc)))
    const glass = glassParts.length ? (mergeGeometries(glassParts) as BufferGeometry) : null
    glassParts.forEach((g) => g.dispose())
    return { geo: merged, glass }
  }, [blocks, arc])
  return (
    <>
      <mesh geometry={geo} material={facadeMaterial(color, roof)} castShadow receiveShadow />
      {glass && <mesh geometry={glass} material={GLASS} castShadow />}
      <RigidBody type="fixed" colliders={false}>
        {blocks.map((k, i) => (
          <CuboidCollider key={i} args={[k.w / 2, k.h / 2, k.d / 2]} position={[k.x, k.h / 2, k.z]} rotation={[0, k.rotY, 0]} />
        ))}
      </RigidBody>
    </>
  )
}

function BuildingMesh({ b }: { b: Building }) {
  const blocks = useMemo(() => buildingBlocks(b), [b])
  const [lx, lz] = toWorld(b.label)
  const top = Math.max(...b.parts.map((p) => p.height))
  return (
    <group>
      <Blocks blocks={blocks} color={b.color} roof={b.roof} arc={b.parts.some((p) => p.kind === 'arc')} />
      {b.skylight && <Skylight at={b.skylight} y={top} />}
      {!TOP_VIEW && (
        <Html position={[lx, top + 4, lz]} center distanceFactor={60} pointerEvents="none" zIndexRange={[10, 0]}>
          <div className="building-label">{b.name}</div>
        </Html>
      )}
    </group>
  )
}

function Skylight({ at, y }: { at: [number, number]; y: number }) {
  const [x, z] = toWorld(at)
  return (
    <mesh position={[x, y + 2, z]} rotation={[0, Math.PI / 4, 0]} castShadow>
      <coneGeometry args={[9, 4, 4]} />
      <meshStandardMaterial color="#8fa3b3" metalness={0.4} roughness={0.3} />
    </mesh>
  )
}

const TOWN_BLOCKS: Block[] = TOWN.map((p) => {
  const bw = boxWorld(p)
  return { x: bw.x, z: bw.z, rotY: bw.rotY, w: bw.w, h: p.height, d: bw.d }
})

function Town() {
  return <Blocks blocks={TOWN_BLOCKS} color="#d6ccc2" roof="#9a8c80" />
}

// ── compound wall + gates ───────────────────────────────────

function CompoundWall() {
  const pieces = useMemo(() => {
    const yA = WALL.from[1]
    const yB = WALL.to[1]
    const gates = [...WALL.gates].sort((a, b) => a.y - b.y)
    // half a gate's width measured along the wall, converted to px of y
    const halfY = (g: (typeof gates)[number]) => (g.width / 2 / 0.4) * WALL_DIR[1]
    const spans: [number, number][] = []
    let cur = yA
    for (const g of gates) {
      spans.push([cur, g.y - halfY(g)])
      cur = g.y + halfY(g)
    }
    spans.push([cur, yB])
    return spans.map(([y0, y1]) => {
      const a = toWorld([wallXAt(y0), y0])
      const b = toWorld([wallXAt(y1), y1])
      const dx = b[0] - a[0]
      const dz = b[1] - a[1]
      return { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, len: Math.hypot(dx, dz), rotY: Math.atan2(dx, dz) }
    })
  }, [])

  const wallRot = Math.atan2(WALL_DIR[0], WALL_DIR[1])

  return (
    <>
      <RigidBody type="fixed" colliders="cuboid">
        {pieces.map((p, i) => (
          <mesh key={i} position={[p.x, 1.2, p.z]} rotation={[0, p.rotY, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.6, 2.4, p.len]} />
            <meshStandardMaterial color="#d8cfc0" />
          </mesh>
        ))}
      </RigidBody>
      {WALL.gates.slice(1).map((g) => {
        const [x, z] = toWorld([wallXAt(g.y), g.y])
        const main = false
        return (
          <group key={g.name} position={[x, 0, z]} rotation={[0, wallRot, 0]}>
            <RigidBody type="fixed" colliders="cuboid">
              {[-1, 1].map((s) => (
                <mesh key={s} position={[0, main ? 3.5 : 2, s * (g.width / 2 + 0.8)]} castShadow>
                  <boxGeometry args={[1.6, main ? 7 : 4, 1.6]} />
                  <meshStandardMaterial color="#7a1f1f" />
                </mesh>
              ))}
            </RigidBody>
            {main && (
              <>
                <mesh position={[0, 7.6, 0]} castShadow>
                  <boxGeometry args={[1.3, 1.6, g.width + 4]} />
                  <meshStandardMaterial color="#7a1f1f" />
                </mesh>
                <Html position={[0.7, 7.6, 0]} rotation={[0, Math.PI / 2, 0]} transform distanceFactor={8} pointerEvents="none">
                  <div className="gate-sign">BMSIT&amp;M</div>
                </Html>
              </>
            )}
          </group>
        )
      })}
    </>
  )
}

// ── trees (instanced, so hundreds stay cheap) ───────────────

function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
}

type Tree = { x: number; z: number; s: number; kind: 'broad' | 'tall' | 'palm'; tint: number }

const CROWN_GREENS = ['#3d7a32', '#4b8b3b', '#2f6b2c', '#5a9a3f', '#36702f']

function Trees() {
  const { trees, bushes } = useMemo(() => {
    const r = rng(7)
    const [x0, x1, z0, z1] = BOUNDS
    const trees: Tree[] = []
    const step = 7
    for (let x = x0 + 4; x < x1; x += step)
      for (let z = z0 + 4; z < z1; z += step) {
        if (r() < 0.12) continue
        const tx = x + (r() - 0.5) * step * 0.9
        const tz = z + (r() - 0.5) * step * 0.9
        if (!isFreeForTree(tx, tz)) continue
        const k = r()
        trees.push({ x: tx, z: tz, s: 0.8 + r() * 0.6, kind: k < 0.14 ? 'palm' : k < 0.4 ? 'tall' : 'broad', tint: Math.floor(r() * 5) })
      }
    const bushes: { x: number; z: number; s: number; tint: number }[] = []
    for (let i = 0; i < 900; i++) {
      const bx = x0 + r() * (x1 - x0)
      const bz = z0 + r() * (z1 - z0)
      if (isFreeForTree(bx, bz, 1.6)) bushes.push({ x: bx, z: bz, s: 0.5 + r() * 0.8, tint: Math.floor(r() * 5) })
    }
    return { trees, bushes }
  }, [])

  const trunks = useRef<InstancedMesh>(null)
  const crowns = useRef<InstancedMesh>(null)
  const fronds = useRef<InstancedMesh>(null)
  const shrubs = useRef<InstancedMesh>(null)
  const palms = trees.filter((t) => t.kind === 'palm')
  const leafy = trees.filter((t) => t.kind !== 'palm')

  useLayoutEffect(() => {
    const o = new Object3D()
    const c = new Color()
    trees.forEach((t, i) => {
      const h = t.kind === 'tall' ? 7 : t.kind === 'palm' ? 7.5 : 3
      const thick = t.kind === 'palm' ? 0.55 : t.kind === 'tall' ? 1.2 : 1
      o.position.set(t.x, (h * t.s) / 2, t.z)
      o.rotation.set(0, 0, 0)
      o.scale.set(t.s * thick, (h * t.s) / 2.4, t.s * thick)
      o.updateMatrix()
      trunks.current!.setMatrixAt(i, o.matrix)
    })
    leafy.forEach((t, i) => {
      const y = t.kind === 'tall' ? 8.2 : 4
      const sc = t.kind === 'tall' ? 1.5 : 1.15
      o.position.set(t.x, y * t.s, t.z)
      o.rotation.set(0, i, 0)
      o.scale.set(t.s * sc * 1.25, t.s * sc * 0.85, t.s * sc * 1.25)
      o.updateMatrix()
      crowns.current!.setMatrixAt(i, o.matrix)
      crowns.current!.setColorAt(i, c.set(CROWN_GREENS[t.tint]))
    })
    palms.forEach((t, i) => {
      o.position.set(t.x, 7.6 * t.s, t.z)
      o.rotation.set(0, i * 0.7, 0)
      o.scale.set(t.s * 3.2, t.s * 0.9, t.s * 3.2)
      o.updateMatrix()
      fronds.current!.setMatrixAt(i, o.matrix)
    })
    bushes.forEach((b, i) => {
      o.position.set(b.x, 0.35 * b.s, b.z)
      o.rotation.set(0, i, 0)
      o.scale.set(b.s * 1.2, b.s * 0.7, b.s * 1.2)
      o.updateMatrix()
      shrubs.current!.setMatrixAt(i, o.matrix)
      shrubs.current!.setColorAt(i, c.set(CROWN_GREENS[(b.tint + 2) % 5]))
    })
    for (const m of [trunks, crowns, fronds, shrubs]) m.current!.instanceMatrix.needsUpdate = true
    for (const m of [crowns, shrubs]) if (m.current!.instanceColor) m.current!.instanceColor.needsUpdate = true
  }, [trees, leafy, palms, bushes])

  return (
    <>
      <instancedMesh ref={trunks} args={[undefined, undefined, trees.length]} castShadow>
        <cylinderGeometry args={[0.18, 0.3, 2.4, 6]} />
        <meshStandardMaterial color="#6b4a2b" />
      </instancedMesh>
      <instancedMesh ref={crowns} args={[undefined, undefined, leafy.length]} castShadow>
        <icosahedronGeometry args={[2, 0]} />
        <meshStandardMaterial flatShading />
      </instancedMesh>
      <instancedMesh ref={fronds} args={[undefined, undefined, palms.length]} castShadow>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#4f8f2f" flatShading />
      </instancedMesh>
      <instancedMesh ref={shrubs} args={[undefined, undefined, bushes.length]}>
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial flatShading />
      </instancedMesh>
      <RigidBody type="fixed" colliders={false}>
        {trees.map((t, i) => (
          <CylinderCollider key={i} args={[1.5, 0.3 * t.s]} position={[t.x, 1.5, t.z]} />
        ))}
      </RigidBody>
    </>
  )
}

function Boundary() {
  const [x0, x1, z0, z1] = BOUNDS
  const cx = (x0 + x1) / 2
  const cz = (z0 + z1) / 2
  const hw = (x1 - x0) / 2
  const hd = (z1 - z0) / 2
  return (
    <RigidBody type="fixed" colliders={false}>
      <CuboidCollider args={[hw, 3, 0.5]} position={[cx, 3, z0]} />
      <CuboidCollider args={[hw, 3, 0.5]} position={[cx, 3, z1]} />
      <CuboidCollider args={[0.5, 3, hd]} position={[x0, 3, cz]} />
      <CuboidCollider args={[0.5, 3, hd]} position={[x1, 3, cz]} />
    </RigidBody>
  )
}
