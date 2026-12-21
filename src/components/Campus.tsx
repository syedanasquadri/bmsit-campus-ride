import { useLayoutEffect, useMemo, useRef } from 'react'
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier'
import { Html } from '@react-three/drei'
import { BoxGeometry, BufferGeometry, CanvasTexture, Color, InstancedMesh, MeshStandardMaterial, Object3D, RepeatWrapping, SRGBColorSpace, Texture } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {
  BOUNDS,
  TREE_BELTS,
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
import { ParkedCars } from './Cars'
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
      {f.lines === 'basketball' && <BasketballCourt w={w} d={d} />}
      {f.lines === 'mudvolley' && <MudVolleyball w={w} d={d} />}
    </group>
  )
}

function Line({ x, z, w, d }: { x: number; z: number; w: number; d: number }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.012, z]}>
      <planeGeometry args={[w, d]} />
      <meshStandardMaterial color="#ffffff" />
    </mesh>
  )
}

/** Paved court with markings and a hoop at each end. */
function BasketballCourt({ w, d }: { w: number; d: number }) {
  const cw = Math.min(w - 2, 15)
  const cd = Math.min(d - 2, 28)
  return (
    <group>
      {/* playing area + painted keys */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]} receiveShadow>
        <planeGeometry args={[cw, cd]} />
        <meshStandardMaterial color="#2f8f9d" />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={`k${s}`} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.009, s * (cd / 2 - 2.9)]}>
          <planeGeometry args={[4.9, 5.8]} />
          <meshStandardMaterial color="#f07b3f" />
        </mesh>
      ))}
      <Line x={0} z={cd / 2} w={cw} d={0.1} />
      <Line x={0} z={-cd / 2} w={cw} d={0.1} />
      <Line x={cw / 2} z={0} w={0.1} d={cd} />
      <Line x={-cw / 2} z={0} w={0.1} d={cd} />
      <Line x={0} z={0} w={cw} d={0.1} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.013, 0]}>
        <ringGeometry args={[1.7, 1.8, 32]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={`a${s}`} rotation={[-Math.PI / 2, 0, s > 0 ? Math.PI : 0]} position={[0, 0.013, s * (cd / 2 - 1.6)]}>
          <ringGeometry args={[6.6, 6.7, 40, 1, 0, Math.PI]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
      ))}
      {/* hoops */}
      {[-1, 1].map((s) => (
        <group key={`h${s}`} position={[0, 0, s * (cd / 2)]} rotation={[0, s > 0 ? Math.PI : 0, 0]}>
          <mesh position={[0, 1.75, -0.6]} castShadow>
            <cylinderGeometry args={[0.09, 0.11, 3.5, 8]} />
            <meshStandardMaterial color="#3a3f47" />
          </mesh>
          <mesh position={[0, 3.35, -0.1]} castShadow>
            <boxGeometry args={[0.08, 0.08, 1.1]} />
            <meshStandardMaterial color="#3a3f47" />
          </mesh>
          <mesh position={[0, 3.35, 0.45]} castShadow>
            <boxGeometry args={[1.8, 1.05, 0.06]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
          <mesh position={[0, 3.25, 0.49]}>
            <boxGeometry args={[0.6, 0.45, 0.02]} />
            <meshStandardMaterial color="#ff4d4d" />
          </mesh>
          <mesh position={[0, 3.05, 0.75]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.23, 0.025, 6, 20]} />
            <meshStandardMaterial color="#ff6a00" />
          </mesh>
          <mesh position={[0, 2.85, 0.75]}>
            <cylinderGeometry args={[0.22, 0.14, 0.4, 10, 1, true]} />
            <meshBasicMaterial color="#ffffff" wireframe />
          </mesh>
        </group>
      ))}
      <mesh position={[2.2, 0.12, 3]} castShadow>
        <sphereGeometry args={[0.12, 12, 10]} />
        <meshStandardMaterial color="#e86a1c" />
      </mesh>
    </group>
  )
}

/** Plain red-mud ground with two wooden poles and a rope net, the way students set it up. */
function MudVolleyball({ w, d }: { w: number; d: number }) {
  const span = Math.min(w - 4, 10)
  return (
    <group>
      {/* worn patches where people play */}
      {[
        [-1.5, -4, 3.2],
        [2, 4.5, 2.8],
        [0.5, 0, 2.2],
      ].map(([x, z, r], i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.008, z]} scale={[1, 1.4, 1]}>
          <circleGeometry args={[r, 20]} />
          <meshStandardMaterial color="#a9653b" />
        </mesh>
      ))}
      {/* wooden poles, slightly crooked */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[(s * span) / 2, 1.25, 0]} rotation={[0, 0, s * 0.04]} castShadow>
          <cylinderGeometry args={[0.07, 0.09, 2.5, 7]} />
          <meshStandardMaterial color="#7a5230" />
        </mesh>
      ))}
      {/* sagging rope net */}
      <mesh position={[0, 1.95, 0]}>
        <planeGeometry args={[span, 0.8, 22, 3]} />
        <meshBasicMaterial color="#f2efe6" wireframe />
      </mesh>
      <mesh position={[0, 2.36, 0]}>
        <boxGeometry args={[span, 0.05, 0.03]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      <mesh position={[-3, 0.11, -5]} castShadow>
        <sphereGeometry args={[0.11, 12, 10]} />
        <meshStandardMaterial color="#ffd23f" />
      </mesh>
      {/* a pile of bags and slippers at the side */}
      <mesh position={[w / 2 - 2, 0.15, d / 2 - 3]} castShadow>
        <boxGeometry args={[0.6, 0.3, 0.4]} />
        <meshStandardMaterial color="#3867d6" />
      </mesh>
      <mesh position={[w / 2 - 2.6, 0.13, d / 2 - 2.4]} castShadow>
        <boxGeometry args={[0.5, 0.26, 0.35]} />
        <meshStandardMaterial color="#eb3b5a" />
      </mesh>
    </group>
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

const GLASS = new MeshStandardMaterial({ color: '#2fa4d8', metalness: 0.3, roughness: 0.12 })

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
function Blocks({ blocks, color, roof, arc = false, accent }: { blocks: Block[]; color: string; roof: string; arc?: boolean; accent?: string }) {
  const parapet = useMemo(() => {
    if (!accent) return null
    const parts = blocks.map(({ x, z, rotY, w, h, d }) => {
      const g = new BoxGeometry(w + 0.9, 1.1, d + 0.9)
      g.translate(0, h + 0.2, 0)
      g.rotateY(rotY)
      g.translate(x, 0, z)
      return g
    })
    const m = mergeGeometries(parts) as BufferGeometry
    parts.forEach((g) => g.dispose())
    return m
  }, [blocks, accent])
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
      {parapet && (
        <mesh geometry={parapet} castShadow>
          <meshStandardMaterial color={accent} />
        </mesh>
      )}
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
      <Blocks blocks={blocks} color={b.color} roof={b.roof} accent={b.accent} arc={b.parts.some((p) => p.kind === 'arc')} />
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

const CROWN_GREENS = ['#4caf50', '#5cbf3a', '#3e9b3a', '#7ac943', '#45a33f']
/** Gulmohar red, tabebuia pink, laburnum yellow, jacaranda purple */
const BLOSSOMS = ['#ff5e3a', '#ff7eb6', '#ffd23f', '#a06cd5', '#ff8c42']
const FLOWERS = ['#ff4d6d', '#ffd166', '#ff9f1c', '#c77dff', '#f72585', '#ffffff', '#ff5d8f']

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
    // extra-dense tree belts (beside BSN, and a screen between the parking and the Lab Block)
    for (const belt of TREE_BELTS) {
    const [bx0, bz0] = toWorld(belt.from)
    const [bx1, bz1] = toWorld(belt.to)
    const step = belt.tall ? 3.6 : 4.2
    for (let x = bx0; x < bx1; x += step)
      for (let z = bz0; z < bz1; z += step) {
        const tx = x + (r() - 0.5) * 3
        const tz = z + (r() - 0.5) * 3
        if (!isFreeForTree(tx, tz, 2.5)) continue
        if (trees.some((t) => Math.abs(t.x - tx) < 2.6 && Math.abs(t.z - tz) < 2.6)) continue
        trees.push(
          belt.tall
            ? { x: tx, z: tz, s: 1.5 + r() * 0.5, kind: 'tall', tint: Math.floor(r() * 5) }
            : { x: tx, z: tz, s: 0.9 + r() * 0.6, kind: r() < 0.5 ? 'tall' : 'broad', tint: Math.floor(r() * 5) },
        )
      }
    }
    const bushes: { x: number; z: number; s: number; tint: number }[] = []
    for (let i = 0; i < 900; i++) {
      const bx = x0 + r() * (x1 - x0)
      const bz = z0 + r() * (z1 - z0)
      if (isFreeForTree(bx, bz, 1.6, 3)) bushes.push({ x: bx, z: bz, s: 0.5 + r() * 0.8, tint: Math.floor(r() * 5) })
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
      crowns.current!.setColorAt(i, c.set(i % 5 === 0 ? BLOSSOMS[(i / 5) % BLOSSOMS.length | 0] : CROWN_GREENS[t.tint]))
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
      shrubs.current!.setColorAt(i, c.set(i % 3 === 0 ? FLOWERS[i % FLOWERS.length] : CROWN_GREENS[(b.tint + 2) % 5]))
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
        <meshStandardMaterial color="#5fb53a" flatShading />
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
