// Street-level details modelled on photos of the campus:
// main gate, striped kerbs + paver footpaths, the college bus,
// two-wheeler parking, signboards, benches and the Kuteera pavilions.

import { useLayoutEffect, useMemo, useRef } from 'react'
import { Html } from '@react-three/drei'
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier'
import { BoxGeometry, BufferGeometry, BufferAttribute, Color, DoubleSide, InstancedMesh, Object3D, PlaneGeometry } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {
  BENCHES,
  BIKE_ROWS,
  BSN_ENTRANCE,
  BUS,
  ENTRANCES,
  CANTEEN,
  LAMP_ROADS,
  ROADS,
  SIGNS,
  WALL,
  WALL_DIR,
  toWorld,
  wallXAt,
  type P,
  type Sign,
} from '../campus'
import { insideOtherRoad, roadSegments } from '../geo'
import { TOP_VIEW } from '../store'
import { curtainGlassTexture, graniteTexture, kerbTexture, latticeTexture, paverTexture, textTexture, tileTexture } from '../textures'

const DEG = Math.PI / 180

/** rotation.y that makes an object's local +z point from `a` to `b` (px) */
function faceRot(a: P, b: P) {
  const [ax, az] = toWorld(a)
  const [bx, bz] = toWorld(b)
  return Math.atan2(bx - ax, bz - az)
}

export function Details() {
  return (
    <>
      <MainGate />
      <KerbsAndFootpaths />
      <Bus />
      <TwoWheelers />
      {SIGNS.map((s, i) => (
        <Signboard key={i} s={s} />
      ))}
      {BENCHES.map((b, i) => (
        <Bench key={i} at={b.at} faceTo={b.faceTo} />
      ))}
      <Kuteera />
      <StreetLamps />
      <Buntings />
      <BsnEntrance />
      {ENTRANCES.map((e, i) => (
        <Entrance key={i} e={e} />
      ))}
    </>
  )
}

// ── main gate ───────────────────────────────────────────────

const CREAM = '#efe8da'
const CREAM_DARK = '#ded5c3'

function MainGate() {
  const g = WALL.gates[0]
  const [x, z] = toWorld([wallXAt(g.y), g.y])
  const rot = Math.atan2(WALL_DIR[0], WALL_DIR[1]) // local +z along the wall, local +x towards the road

  return (
    <group position={[x, 0, z]} rotation={[0, rot, 0]}>
      <RigidBody type="fixed" colliders="cuboid">
        {[-1, 1].map((s) => (
          <group key={s}>
            {/* outer and inner piers */}
            <mesh position={[0, 2.8, s * 9.3]} castShadow receiveShadow>
              <boxGeometry args={[4.2, 5.6, 1.6]} />
              <meshStandardMaterial color={CREAM} />
            </mesh>
            <mesh position={[0, 2.8, s * 1.9]} castShadow>
              <boxGeometry args={[4.2, 5.6, 0.6]} />
              <meshStandardMaterial color={CREAM} />
            </mesh>
          </group>
        ))}
        {/* centre island with hedge */}
        <mesh position={[0.5, 0.55, 0]} castShadow>
          <boxGeometry args={[6, 1.1, 2.4]} />
          <meshStandardMaterial color="#3f7d34" />
        </mesh>
      </RigidBody>

      {[-1, 1].map((s) => (
        <group key={s}>
          {/* flat canopy over each opening */}
          <mesh position={[0, 6.1, s * 5.4]} castShadow>
            <boxGeometry args={[4.8, 1.1, 9.6]} />
            <meshStandardMaterial color={CREAM} />
          </mesh>
          <mesh position={[0, 5.52, s * 5.4]}>
            <boxGeometry args={[4.2, 0.08, 7]} />
            <meshStandardMaterial color={CREAM_DARK} />
          </mesh>
          {/* blue name strip facing the road */}
          <mesh position={[2.42, 6.2, s * 5.4]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[8.8, 0.75]} />
            <meshBasicMaterial
              map={textTexture(
                [{ text: s < 0 ? 'B.M.S. INSTITUTE OF TECHNOLOGY & MANAGEMENT' : 'B.M.S. SCHOOL OF ARCHITECTURE', color: '#ffffff' }],
                { bg: '#2d3e8c', font: '700 64px system-ui, sans-serif' },
              )}
            />
          </mesh>
        </group>
      ))}

      {/* island kerb + teal pole */}
      <mesh position={[0.5, 0.12, 0]}>
        <boxGeometry args={[6.4, 0.24, 2.8]} />
        <meshStandardMaterial map={kerbTexture('#2e8b57', '#f2f2f2')} />
      </mesh>
      <mesh position={[1.5, 6.5, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.22, 13, 10]} />
        <meshStandardMaterial color="#2a9d8f" />
      </mesh>

      <FlareWall side={-1} letters={['', '', 'B', 'M', 'S']} sign={[{ text: 'BMS ', color: '#d62828' }, { text: 'INSTITUTE OF TECHNOLOGY & MANAGEMENT', color: '#2d3e8c' }]} />
      <FlareWall side={1} letters={['', '', '', 'A', 'S']} sign={[{ text: 'BMS ', color: '#d62828' }, { text: 'SCHOOL OF ARCHITECTURE', color: '#2d3e8c' }]} />
    </group>
  )
}

/** The curved cream walls that flare out towards the road, with lattice panels. */
function FlareWall({ side, letters, sign }: { side: 1 | -1; letters: string[]; sign: { text: string; color: string }[] }) {
  const pts: [number, number][] = [
    [0, 10.2],
    [2.4, 14.2],
    [4.4, 18.6],
    [5.6, 23.4],
    [6.2, 28.2],
  ].map(([px, pz]) => [px, pz * side])

  const segs = pts.slice(0, -1).map((a, i) => {
    const b = pts[i + 1]
    const dx = b[0] - a[0]
    const dz = b[1] - a[1]
    const len = Math.hypot(dx, dz)
    let nx = dz / len
    let nz = -dx / len
    if (nx < 0) {
      nx = -nx
      nz = -nz
    }
    return { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, len, rot: Math.atan2(dx, dz), nx, nz }
  })

  let panel = 0
  return (
    <group>
      <RigidBody type="fixed" colliders="cuboid">
        {segs.map((s, i) => (
          <mesh key={i} position={[s.x, 1.8, s.z]} rotation={[0, s.rot, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.7, 3.6, s.len + 0.3]} />
            <meshStandardMaterial color={CREAM} />
          </mesh>
        ))}
      </RigidBody>
      {segs.map((s, i) => (
        <mesh key={`c${i}`} position={[s.x, 3.7, s.z]} rotation={[0, s.rot, 0]}>
          <boxGeometry args={[1.0, 0.25, s.len + 0.4]} />
          <meshStandardMaterial color={CREAM_DARK} />
        </mesh>
      ))}
      {/* lattice panels, two per segment */}
      {segs.flatMap((s, i) =>
        [-0.25, 0.25].map((f) => {
          const k = panel++
          const order = side < 0 ? k : 2 * segs.length - 1 - k
          const letter = letters[order - (2 * segs.length - letters.length)] ?? ''
          const along = f * s.len
          const px = s.x + Math.sin(s.rot) * along + s.nx * 0.36
          const pz = s.z + Math.cos(s.rot) * along + s.nz * 0.36
          return (
            <mesh key={`p${i}${f}`} position={[px, 1.75, pz]} rotation={[0, Math.atan2(s.nx, s.nz), 0]}>
              <planeGeometry args={[1.55, 2.4]} />
              <meshStandardMaterial map={latticeTexture(letter)} />
            </mesh>
          )
        }),
      )}
      {/* name lettering standing on top of the wall */}
      {(() => {
        const s = segs[2]
        return (
          <mesh position={[s.x + s.nx * 0.1, 4.45, s.z + s.nz * 0.1]} rotation={[0, Math.atan2(s.nx, s.nz), 0]}>
            <planeGeometry args={[11, 1.1]} />
            <meshBasicMaterial map={textTexture(sign, { font: '900 76px system-ui, sans-serif' })} transparent />
          </mesh>
        )
      })()}
    </group>
  )
}

// ── kerbs & footpaths ───────────────────────────────────────

function KerbsAndFootpaths() {
  const { striped, red, paths } = useMemo(() => {
    const striped: BufferGeometry[] = []
    const red: BufferGeometry[] = []
    const paths: BufferGeometry[] = []
    const PIECE = 2

    ROADS.forEach((road, ri) => {
      const asphalt = road.surface === 'asphalt'
      for (const s of roadSegments(road.points)) {
        const n = Math.max(1, Math.floor(s.len / PIECE))
        const dirX = Math.sin(s.rotY)
        const dirZ = Math.cos(s.rotY)
        for (let i = 0; i < n; i++) {
          const along = -s.len / 2 + (i + 0.5) * (s.len / n)
          for (const side of [-1, 1]) {
            const nx = dirZ * side
            const nz = -dirX * side
            const kx = s.x + dirX * along + nx * (road.width / 2 + 0.12)
            const kz = s.z + dirZ * along + nz * (road.width / 2 + 0.12)
            if (insideOtherRoad(kx, kz, ri)) continue

            const kerb = new BoxGeometry(0.24, 0.18, s.len / n)
            const uv = kerb.attributes.uv
            for (let v = 0; v < uv.count; v++) {
              const face = Math.floor(v / 4)
              if (face === 2 || face === 3) uv.setXY(v, uv.getY(v) * (s.len / n / 2), uv.getX(v))
              else if (face < 2) uv.setX(v, uv.getX(v) * (s.len / n / 2))
            }
            kerb.translate(0, 0.09, 0)
            kerb.rotateY(s.rotY)
            kerb.translate(kx, 0, kz)
            ;(asphalt ? striped : red).push(kerb)

            if (!asphalt) continue
            const fx = s.x + dirX * along + nx * (road.width / 2 + 1.15)
            const fz = s.z + dirZ * along + nz * (road.width / 2 + 1.15)
            if (insideOtherRoad(fx, fz, ri)) continue
            const path = new PlaneGeometry(1.8, s.len / n)
            const puv = path.attributes.uv
            for (let v = 0; v < puv.count; v++) puv.setXY(v, puv.getX(v) * 1.8, puv.getY(v) * (s.len / n))
            path.rotateX(-Math.PI / 2)
            path.rotateY(s.rotY)
            path.translate(fx, 0.022, fz)
            paths.push(path)
          }
        }
      }
    })
    const merge = (list: BufferGeometry[]) => {
      const m = mergeGeometries(list) as BufferGeometry
      list.forEach((g) => g.dispose())
      return m
    }
    return { striped: merge(striped), red: merge(red), paths: merge(paths) }
  }, [])

  return (
    <>
      <mesh geometry={striped} receiveShadow>
        <meshStandardMaterial map={kerbTexture('#2e8b57', '#f2f2f2')} />
      </mesh>
      <mesh geometry={red} receiveShadow>
        <meshStandardMaterial color="#9c3d2a" />
      </mesh>
      <mesh geometry={paths} receiveShadow>
        <meshStandardMaterial map={paverTexture()} />
      </mesh>
    </>
  )
}

// ── college bus ─────────────────────────────────────────────

function Bus() {
  const [x, z] = toWorld(BUS.at)
  const rot = faceRot(BUS.at, BUS.faceTo)
  return (
    <group position={[x, 0, z]} rotation={[0, rot, 0]}>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[1.3, 1.6, 5.2]} position={[0, 1.6, 0]} />
      </RigidBody>
      <mesh position={[0, 1.75, 0]} castShadow>
        <boxGeometry args={[2.5, 2.5, 10.2]} />
        <meshStandardMaterial color="#f4b41a" />
      </mesh>
      {/* window band */}
      <mesh position={[0, 2.25, -0.4]}>
        <boxGeometry args={[2.54, 0.95, 8.4]} />
        <meshStandardMaterial color="#2b3440" metalness={0.3} roughness={0.3} />
      </mesh>
      {/* windscreen */}
      <mesh position={[0, 2.1, 5.11]}>
        <planeGeometry args={[2.2, 1.3]} />
        <meshStandardMaterial color="#2b3440" metalness={0.3} roughness={0.3} />
      </mesh>
      {/* destination board */}
      <mesh position={[0, 2.88, 5.12]}>
        <planeGeometry args={[1.8, 0.3]} />
        <meshBasicMaterial map={textTexture([{ text: 'BMSIT&M', color: '#c1121f' }], { bg: '#ffffff', w: 512, h: 96 })} />
      </mesh>
      {/* roof + stripe */}
      <mesh position={[0, 3.02, 0]}>
        <boxGeometry args={[2.4, 0.06, 10]} />
        <meshStandardMaterial color="#f8f8f8" />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 1.26, 1.25, 0]}>
          <boxGeometry args={[0.02, 0.15, 10.1]} />
          <meshStandardMaterial color="#c1121f" />
        </mesh>
      ))}
      {[
        [-1.15, 3.4],
        [1.15, 3.4],
        [-1.15, -3.2],
        [1.15, -3.2],
      ].map(([wx, wz], i) => (
        <mesh key={i} position={[wx, 0.5, wz]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.5, 0.5, 0.35, 16]} />
          <meshStandardMaterial color="#1b1b1b" />
        </mesh>
      ))}
    </group>
  )
}

// ── two-wheeler parking ─────────────────────────────────────

const BIKE_COLORS = ['#1d3557', '#d9d9d9', '#111111', '#7b2cbf', '#c1121f', '#457b9d', '#adb5bd', '#264653', '#e9ecef']

function TwoWheelers() {
  const longRoad = ROADS[6]
  const [a, b] = [longRoad.points[1], longRoad.points[2]]

  const { bikes, rows } = useMemo(() => {
    const [ax, az] = toWorld(a)
    const [bx, bz] = toWorld(b)
    const len = Math.hypot(bx - ax, bz - az)
    const dx = (bx - ax) / len
    const dz = (bz - az) / len
    const heading = Math.atan2(dx, dz)
    const off = longRoad.width / 2 - 1.3
    const bikes: { x: number; z: number; rot: number; color: string }[] = []
    const rows: { x: number; z: number; len: number; rot: number }[] = []
    let k = 0
    for (const row of BIKE_ROWS) {
      const t0 = (row.from - a[0]) / (b[0] - a[0])
      const t1 = (row.to - a[0]) / (b[0] - a[0])
      const nx = -dz * row.side
      const nz = dx * row.side
      const rowLen = (t1 - t0) * len
      const count = Math.floor(rowLen / 0.95)
      for (let i = 0; i < count; i++) {
        const t = t0 + ((i + 0.5) / count) * (t1 - t0)
        k = (k * 31 + 7) % 97
        if (k % 9 === 0) continue // a few gaps
        bikes.push({
          x: ax + dx * t * len + nx * off,
          z: az + dz * t * len + nz * off,
          rot: Math.atan2(nx, nz) + 0.45 * row.side + ((k % 5) - 2) * 0.04,
          color: BIKE_COLORS[k % BIKE_COLORS.length],
        })
      }
      const tm = (t0 + t1) / 2
      rows.push({ x: ax + dx * tm * len + nx * off, z: az + dz * tm * len + nz * off, len: rowLen, rot: heading })
    }
    return { bikes, rows }
  }, [a, b, longRoad.width])

  const body = useRef<InstancedMesh>(null)
  const seat = useRef<InstancedMesh>(null)
  const wheel = useRef<InstancedMesh>(null)

  useLayoutEffect(() => {
    const o = new Object3D()
    const c = new Color()
    const child = new Object3D()
    o.add(child)
    bikes.forEach((bk, i) => {
      o.position.set(bk.x, 0, bk.z)
      o.rotation.set(0, bk.rot, 0)
      o.updateMatrixWorld()
      const put = (mesh: InstancedMesh, idx: number, px: number, py: number, pz: number, rz = 0) => {
        child.position.set(px, py, pz)
        child.rotation.set(0, 0, rz)
        child.updateMatrixWorld()
        mesh.setMatrixAt(idx, child.matrixWorld)
      }
      put(body.current!, i, 0, 0.55, 0)
      body.current!.setColorAt(i, c.set(bk.color))
      put(seat.current!, i, 0, 0.88, -0.15)
      put(wheel.current!, i * 2, 0, 0.27, 0.62, Math.PI / 2)
      put(wheel.current!, i * 2 + 1, 0, 0.27, -0.62, Math.PI / 2)
    })
    for (const m of [body.current!, seat.current!, wheel.current!]) m.instanceMatrix.needsUpdate = true
    if (body.current!.instanceColor) body.current!.instanceColor.needsUpdate = true
  }, [bikes])

  return (
    <>
      <instancedMesh ref={body} args={[undefined, undefined, bikes.length]} castShadow>
        <boxGeometry args={[0.38, 0.5, 1.45]} />
        <meshStandardMaterial />
      </instancedMesh>
      <instancedMesh ref={seat} args={[undefined, undefined, bikes.length]}>
        <boxGeometry args={[0.3, 0.12, 0.7]} />
        <meshStandardMaterial color="#151515" />
      </instancedMesh>
      <instancedMesh ref={wheel} args={[undefined, undefined, bikes.length * 2]}>
        <cylinderGeometry args={[0.27, 0.27, 0.1, 10]} />
        <meshStandardMaterial color="#1b1b1b" />
      </instancedMesh>
      <RigidBody type="fixed" colliders={false}>
        {rows.map((r, i) => (
          <CuboidCollider key={i} args={[0.9, 0.6, r.len / 2]} position={[r.x, 0.6, r.z]} rotation={[0, r.rot, 0]} />
        ))}
      </RigidBody>
    </>
  )
}

// ── signboards & benches ────────────────────────────────────

function Signboard({ s }: { s: Sign }) {
  const [x, z] = toWorld(s.at)
  const rot = faceRot(s.at, s.faceTo)
  if (s.kind === 'hostel') {
    return (
      <group position={[x, 0, z]} rotation={[0, rot, 0]}>
        <mesh position={[0, 1.1, -0.06]}>
          <cylinderGeometry args={[0.05, 0.05, 2.2]} />
          <meshStandardMaterial color="#333" />
        </mesh>
        <mesh position={[0, 2.0, 0]}>
          <boxGeometry args={[1.6, 0.6, 0.05]} />
          <meshStandardMaterial color="#f5f5f5" />
        </mesh>
        <mesh position={[0, 2.0, 0.03]}>
          <planeGeometry args={[1.5, 0.52]} />
          <meshBasicMaterial
            map={textTexture([{ text: 'WAY TO BOYS HOSTEL', color: '#5a189a' }], {
              bg: '#ffffff',
              w: 512,
              h: 176,
              font: '900 60px system-ui, sans-serif',
              arrow: '#d62828',
            })}
          />
        </mesh>
      </group>
    )
  }
  return (
    <group position={[x, 0, z]} rotation={[0, rot, 0]}>
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[-0.85, 1.4, 0]} castShadow>
          <boxGeometry args={[0.35, 2.8, 0.35]} />
          <meshStandardMaterial color="#d62828" />
        </mesh>
      </RigidBody>
      <mesh position={[0, 1.5, 0]} castShadow>
        <boxGeometry args={[1.4, 2.2, 0.1]} />
        <meshStandardMaterial color="#e9ecef" />
      </mesh>
      <mesh position={[0, 2.35, 0.06]}>
        <planeGeometry args={[1.35, 0.35]} />
        <meshBasicMaterial map={textTexture([{ text: 'BMSIT&M', color: '#ffffff' }], { bg: '#1f4e9c', w: 512, h: 128 })} />
      </mesh>
      {Array.from({ length: 7 }).map((_, i) => (
        <mesh key={i} position={[0, 2.0 - i * 0.22, 0.06]}>
          <planeGeometry args={[1.2, 0.12]} />
          <meshBasicMaterial color={i % 2 ? '#3a5fa8' : '#1f4e9c'} />
        </mesh>
      ))}
    </group>
  )
}

function Bench({ at, faceTo }: { at: P; faceTo: P }) {
  const [x, z] = toWorld(at)
  return (
    <group position={[x, 0, z]} rotation={[0, faceRot(at, faceTo), 0]}>
      <mesh position={[0, 0.45, 0]} castShadow>
        <boxGeometry args={[1.8, 0.08, 0.45]} />
        <meshStandardMaterial color="#2e9e4f" />
      </mesh>
      <mesh position={[0, 0.8, -0.22]} castShadow>
        <boxGeometry args={[1.8, 0.35, 0.06]} />
        <meshStandardMaterial color="#2e9e4f" />
      </mesh>
      {[-0.75, 0.75].map((lx) => (
        <mesh key={lx} position={[lx, 0.22, 0]}>
          <boxGeometry args={[0.08, 0.44, 0.45]} />
          <meshStandardMaterial color="#f1f1f1" />
        </mesh>
      ))}
    </group>
  )
}

// ── Kuteera canteen: open pavilions with tiled roofs ────────

function Kuteera() {
  const [x, z] = toWorld(CANTEEN.at)
  const rot = -CANTEEN.rot * DEG
  const tiles = useMemo(() => {
    const t = tileTexture().clone()
    t.repeat.set(6, 3)
    t.needsUpdate = true
    return t
  }, [])

  return (
    <group position={[x, 0, z]} rotation={[0, rot, 0]}>
      {[-7.5, 7.5].map((px) => (
        <group key={px} position={[px, 0, 1.5]}>
          {/* floor */}
          <mesh position={[0, 0.08, 0]} receiveShadow>
            <cylinderGeometry args={[6.4, 6.4, 0.16, 8]} />
            <meshStandardMaterial color="#8d8a86" />
          </mesh>
          {/* black steel columns */}
          <RigidBody type="fixed" colliders={false}>
            {Array.from({ length: 8 }).map((_, i) => {
              const a = (i / 8) * Math.PI * 2 + Math.PI / 8
              return <CylinderCollider key={i} args={[1.7, 0.15]} position={[Math.cos(a) * 5.6, 1.7, Math.sin(a) * 5.6]} />
            })}
          </RigidBody>
          {Array.from({ length: 8 }).map((_, i) => {
            const a = (i / 8) * Math.PI * 2 + Math.PI / 8
            return (
              <mesh key={i} position={[Math.cos(a) * 5.6, 1.7, Math.sin(a) * 5.6]} castShadow>
                <boxGeometry args={[0.18, 3.4, 0.18]} />
                <meshStandardMaterial color="#1c1c1c" />
              </mesh>
            )
          })}
          {/* tiled pyramid roof */}
          <mesh position={[0, 3.4 + 1.5, 0]} rotation={[0, Math.PI / 8, 0]} castShadow receiveShadow>
            <coneGeometry args={[7.6, 3, 8]} />
            <meshStandardMaterial map={tiles} />
          </mesh>
          <mesh position={[0, 6.55, 0]}>
            <sphereGeometry args={[0.25, 8, 8]} />
            <meshStandardMaterial color="#6b2d16" />
          </mesh>
          {/* black tables */}
          {[-2.6, 0, 2.6].flatMap((tx) =>
            [-1.6, 1.6].map((tz) => (
              <mesh key={`${tx}${tz}`} position={[tx, 0.78, tz]} castShadow>
                <boxGeometry args={[0.8, 0.07, 2.4]} />
                <meshStandardMaterial color="#202020" />
              </mesh>
            )),
          )}
        </group>
      ))}
      {/* kitchen counters */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[0, 1.6, -8]} castShadow receiveShadow>
          <boxGeometry args={[18, 3.2, 3.6]} />
          <meshStandardMaterial color="#cfe3ec" />
        </mesh>
      </RigidBody>
      <mesh position={[0, 3.35, -8]}>
        <boxGeometry args={[18.6, 0.3, 4.2]} />
        <meshStandardMaterial color="#b9b2a7" />
      </mesh>
      <mesh position={[0, 2.6, -6.18]}>
        <planeGeometry args={[4.5, 0.8]} />
        <meshBasicMaterial map={textTexture([{ text: 'KAAPI KUTEERA', color: '#ffd166' }], { bg: '#7a1f1f', w: 512, h: 96 })} />
      </mesh>
      {!TOP_VIEW && (
        <Html position={[0, 10, 0]} center distanceFactor={60} pointerEvents="none" zIndexRange={[10, 0]}>
          <div className="building-label">Kuteera Canteen</div>
        </Html>
      )}
    </group>
  )
}

// ── double-arm street lamps (seen in rooftop photos of the long road) ──

function StreetLamps() {
  const lamps = useMemo(() => {
    const out: { x: number; z: number; rot: number }[] = []
    LAMP_ROADS.forEach((ri) => {
      const road = ROADS[ri]
      let side = 1
      for (const s of roadSegments(road.points)) {
        const dirX = Math.sin(s.rotY)
        const dirZ = Math.cos(s.rotY)
        for (let along = -s.len / 2 + 8; along < s.len / 2 - 4; along += 24) {
          side = -side
          const nx = dirZ * side
          const nz = -dirX * side
          const off = road.width / 2 + 0.6
          const x = s.x + dirX * along + nx * off
          const z = s.z + dirZ * along + nz * off
          if (insideOtherRoad(x, z, ri)) continue
          out.push({ x, z, rot: s.rotY })
        }
      }
    })
    return out
  }, [])

  const poles = useRef<InstancedMesh>(null)
  const arms = useRef<InstancedMesh>(null)
  const heads = useRef<InstancedMesh>(null)

  useLayoutEffect(() => {
    const o = new Object3D()
    const child = new Object3D()
    o.add(child)
    lamps.forEach((l, i) => {
      o.position.set(l.x, 0, l.z)
      o.rotation.set(0, l.rot, 0)
      o.updateMatrixWorld()
      child.position.set(0, 3.6, 0)
      child.updateMatrixWorld()
      poles.current!.setMatrixAt(i, child.matrixWorld)
      child.position.set(0, 7.1, 0)
      child.updateMatrixWorld()
      arms.current!.setMatrixAt(i, child.matrixWorld)
      for (const k of [0, 1]) {
        child.position.set(k ? 0.95 : -0.95, 7.0, 0)
        child.updateMatrixWorld()
        heads.current!.setMatrixAt(i * 2 + k, child.matrixWorld)
      }
    })
    for (const m of [poles, arms, heads]) m.current!.instanceMatrix.needsUpdate = true
  }, [lamps])

  return (
    <>
      <instancedMesh ref={poles} args={[undefined, undefined, lamps.length]} castShadow>
        <cylinderGeometry args={[0.07, 0.11, 7.2, 6]} />
        <meshStandardMaterial color="#9aa0a6" metalness={0.5} roughness={0.4} />
      </instancedMesh>
      <instancedMesh ref={arms} args={[undefined, undefined, lamps.length]}>
        <boxGeometry args={[2.1, 0.07, 0.07]} />
        <meshStandardMaterial color="#9aa0a6" metalness={0.5} roughness={0.4} />
      </instancedMesh>
      <instancedMesh ref={heads} args={[undefined, undefined, lamps.length * 2]}>
        <boxGeometry args={[0.55, 0.12, 0.28]} />
        <meshStandardMaterial color="#e8ecef" emissive="#fff6d6" emissiveIntensity={0.4} />
      </instancedMesh>
    </>
  )
}

// ── fest buntings: strings of colourful flags across the roads ──

const FLAG_COLORS = ['#ff4757', '#ffa502', '#2ed573', '#1e90ff', '#ff6b81', '#eccc68', '#a29bfe', '#00cec9', '#fd79a8']
const flagGeo = (() => {
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array([-0.22, 0, 0, 0.22, 0, 0, 0, -0.5, 0]), 3))
  g.computeVertexNormals()
  return g
})()

function Buntings() {
  const flags = useMemo(() => {
    const out: { x: number; y: number; z: number; rot: number; color: string }[] = []
    let k = 0
    for (const ri of [1, 6]) {
      const road = ROADS[ri]
      for (const s of roadSegments(road.points)) {
        const dirX = Math.sin(s.rotY)
        const dirZ = Math.cos(s.rotY)
        for (let along = -s.len / 2 + 6; along < s.len / 2 - 3; along += 14) {
          const cx = s.x + dirX * along
          const cz = s.z + dirZ * along
          if (insideOtherRoad(cx, cz, ri)) continue
          // string runs across the road, sagging in the middle
          const half = road.width / 2 + 0.8
          const count = Math.round(half * 2 / 0.7)
          for (let i = 0; i <= count; i++) {
            const u = i / count
            const off = -half + u * half * 2
            const sag = Math.sin(u * Math.PI) * 1.1
            out.push({
              x: cx + dirZ * off,
              z: cz - dirX * off,
              y: 6.2 - sag,
              rot: s.rotY,
              color: FLAG_COLORS[k++ % FLAG_COLORS.length],
            })
          }
        }
      }
    }
    return out
  }, [])

  const ref = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const o = new Object3D()
    const c = new Color()
    flags.forEach((f, i) => {
      o.position.set(f.x, f.y, f.z)
      o.rotation.set(0, f.rot, 0)
      o.updateMatrix()
      ref.current!.setMatrixAt(i, o.matrix)
      ref.current!.setColorAt(i, c.set(f.color))
    })
    ref.current!.instanceMatrix.needsUpdate = true
    if (ref.current!.instanceColor) ref.current!.instanceColor.needsUpdate = true
  }, [flags])

  return (
    <instancedMesh ref={ref} args={[flagGeo, undefined, flags.length]}>
      <meshBasicMaterial side={DoubleSide} />
    </instancedMesh>
  )
}

// ── B.S. Narayan Block entrance (from a photo of the real one) ──
// Local frame: origin on the building face, +z pointing out of the building.

function tiled(base: ReturnType<typeof graniteTexture>, rx: number, ry: number) {
  const t = base.clone()
  t.repeat.set(rx, ry)
  t.needsUpdate = true
  return t
}

const STONE = '#8f9296'

function BsnEntrance() {
  const [x, z] = toWorld(BSN_ENTRANCE.at)
  const rot = Math.PI / 2 - BSN_ENTRANCE.faceDeg * DEG
  const tex = useMemo(
    () => ({
      atrium: tiled(curtainGlassTexture(), 5, 7),
      side: tiled(curtainGlassTexture(), 2, 7),
      graniteTall: tiled(graniteTexture(), 2, 9),
      graniteLow: tiled(graniteTexture(), 3, 1),
      paver: tiled(paverTexture(), 9, 5),
    }),
    [],
  )
  const STEPS = 4
  const RISE = 0.17
  const TREAD = 0.42
  const landingH = STEPS * RISE

  return (
    <group position={[x, 0, z]} rotation={[0, rot, 0]}>
      <RigidBody type="fixed" colliders={false}>
        {/* the whole stair block + side walls: you can't ride up the steps */}
        <CuboidCollider args={[4.6, 0.6, 2.4]} position={[0, 0.6, 2.2]} />
        <CuboidCollider args={[0.7, 5, 0.7]} position={[-4.3, 5, 4.6]} />
        <CuboidCollider args={[0.7, 5, 0.7]} position={[4.3, 5, 4.6]} />
      </RigidBody>

      {/* glass atrium set into the facade */}
      <mesh position={[0, 5.2, 0.25]}>
        <boxGeometry args={[7, 10.4, 0.5]} />
        <meshStandardMaterial map={tex.atrium} metalness={0.4} roughness={0.12} />
      </mesh>
      {/* black granite cladding either side */}
      {[-1, 1].map((sd) => (
        <mesh key={`g${sd}`} position={[sd * 5.1, 5.2, 0.45]} castShadow>
          <boxGeometry args={[3.2, 10.4, 0.9]} />
          <meshStandardMaterial map={tex.graniteTall} metalness={0.3} roughness={0.25} />
        </mesh>
      ))}
      {/* tall white pillars and the canopy slab */}
      {[-1, 1].map((sd) => (
        <mesh key={`p${sd}`} position={[sd * 4.3, 5.4, 4.6]} castShadow>
          <boxGeometry args={[1.3, 10.8, 1.3]} />
          <meshStandardMaterial color="#f4f3ef" />
        </mesh>
      ))}
      <mesh position={[0, 10.9, 2.5]} castShadow receiveShadow>
        <boxGeometry args={[10, 0.9, 5.2]} />
        <meshStandardMaterial color="#f4f3ef" />
      </mesh>
      {/* glass return walls between pillars and facade */}
      {[-1, 1].map((sd) => (
        <mesh key={`r${sd}`} position={[sd * 3.62, 5.4, 2.4]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[4.2, 10.6]} />
          <meshStandardMaterial map={tex.side} metalness={0.4} roughness={0.12} transparent opacity={0.85} />
        </mesh>
      ))}

      {/* doorway with BSN BLOCK sign */}
      <mesh position={[0, 1.95 + landingH, 0.52]}>
        <boxGeometry args={[2.8, 3.1, 0.12]} />
        <meshStandardMaterial color="#e7e1d6" />
      </mesh>
      <mesh position={[0, 1.3 + landingH, 0.6]}>
        <planeGeometry args={[1.5, 2.3]} />
        <meshStandardMaterial color="#5a4630" emissive="#ffcf7a" emissiveIntensity={0.25} />
      </mesh>
      <mesh position={[0, 2.85 + landingH, 0.6]}>
        <planeGeometry args={[1.7, 0.32]} />
        <meshBasicMaterial map={textTexture([{ text: 'BSN BLOCK', color: '#1d3f8f' }], { bg: '#ffffff', w: 512, h: 96 })} />
      </mesh>
      <mesh position={[0, 2.5 + landingH, 0.61]}>
        <planeGeometry args={[0.8, 0.16]} />
        <meshBasicMaterial map={textTexture([{ text: 'LIBRARY', color: '#1d3f8f' }], { bg: '#ffffff', w: 256, h: 64 })} />
      </mesh>

      {/* landing + grey stone steps */}
      <mesh position={[0, landingH / 2, 1.1]} receiveShadow castShadow>
        <boxGeometry args={[7.6, landingH, 1.4]} />
        <meshStandardMaterial color={STONE} />
      </mesh>
      {Array.from({ length: STEPS }).map((_, i) => {
        const h = (STEPS - i) * RISE
        return (
          <mesh key={`s${i}`} position={[0, h / 2, 1.8 + (i + 0.5) * TREAD]} receiveShadow castShadow>
            <boxGeometry args={[7.6 - i * 0.05, h, TREAD]} />
            <meshStandardMaterial color={i % 2 ? '#86898d' : STONE} />
          </mesh>
        )
      })}
      {/* black granite side walls with steel handrails */}
      {[-1, 1].map((sd) => (
        <group key={`w${sd}`} position={[sd * 4.1, 0, 2.4]}>
          <mesh position={[0, 0.55, 0]} castShadow>
            <boxGeometry args={[0.6, 1.1, 3.4]} />
            <meshStandardMaterial map={tex.graniteLow} metalness={0.3} roughness={0.25} />
          </mesh>
          <mesh position={[0, 1.55, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.035, 0.035, 3.2, 8]} />
            <meshStandardMaterial color="#cfd4d9" metalness={0.9} roughness={0.2} />
          </mesh>
          {[-1.4, 1.4].map((pz) => (
            <mesh key={pz} position={[0, 1.3, pz]}>
              <cylinderGeometry args={[0.03, 0.03, 0.5, 6]} />
              <meshStandardMaterial color="#cfd4d9" metalness={0.9} roughness={0.2} />
            </mesh>
          ))}
        </group>
      ))}
      {/* potted plants on the steps and landing */}
      {[
        [-3.2, landingH, 1.2],
        [3.2, landingH, 1.2],
        [-3.4, RISE * 2, 2.9],
        [3.4, RISE * 2, 2.9],
        [-2.4, landingH, 0.9],
        [2.4, landingH, 0.9],
      ].map(([px, py, pz], i) => (
        <group key={`pot${i}`} position={[px, py, pz]}>
          <mesh position={[0, 0.2, 0]} castShadow>
            <cylinderGeometry args={[0.22, 0.17, 0.4, 10]} />
            <meshStandardMaterial color={i % 2 ? '#2d2d2d' : '#c0683f'} />
          </mesh>
          <mesh position={[0, 0.62, 0]} castShadow>
            <icosahedronGeometry args={[0.38, 0]} />
            <meshStandardMaterial color={i % 3 ? '#3f9b3a' : '#5cbf3a'} flatShading />
          </mesh>
        </group>
      ))}
      {/* red paver forecourt */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 5.9]} receiveShadow>
        <planeGeometry args={[9, 3.6]} />
        <meshStandardMaterial map={tex.paver} />
      </mesh>
    </group>
  )
}

// ── a standard entrance: canopy on pillars, glass doors, steps, name board ──
// Local frame: origin on the wall, +z pointing out of the building.

function Entrance({ e }: { e: (typeof ENTRANCES)[number] }) {
  const [x, z] = toWorld(e.at)
  const rot = Math.PI / 2 - e.faceDeg * DEG
  const W = e.width
  const glass = useMemo(() => tiled(curtainGlassTexture(), Math.max(2, Math.round(W / 1.2)), 3), [W])
  return (
    <group position={[x, 0, z]} rotation={[0, rot, 0]}>
      <RigidBody type="fixed" colliders={false}>
        {[-1, 1].map((sd) => (
          <CuboidCollider key={sd} args={[0.3, 2, 0.3]} position={[sd * (W / 2 + 0.6), 2, 2.6]} />
        ))}
      </RigidBody>
      {/* glass doors and surround */}
      <mesh position={[0, 1.8, 0.08]}>
        <boxGeometry args={[W + 0.6, 3.6, 0.12]} />
        <meshStandardMaterial color="#e9e6df" />
      </mesh>
      <mesh position={[0, 1.6, 0.16]}>
        <planeGeometry args={[W, 3]} />
        <meshStandardMaterial map={glass} metalness={0.4} roughness={0.12} />
      </mesh>
      {/* canopy on two pillars */}
      <mesh position={[0, 4.0, 1.45]} castShadow receiveShadow>
        <boxGeometry args={[W + 2.4, 0.4, 3.1]} />
        <meshStandardMaterial color="#f6f5f1" />
      </mesh>
      <mesh position={[0, 3.75, 1.45]}>
        <boxGeometry args={[W + 2.45, 0.12, 3.15]} />
        <meshStandardMaterial color={e.color} />
      </mesh>
      {[-1, 1].map((sd) => (
        <mesh key={sd} position={[sd * (W / 2 + 0.6), 1.9, 2.6]} castShadow>
          <boxGeometry args={[0.45, 3.8, 0.45]} />
          <meshStandardMaterial color="#f6f5f1" />
        </mesh>
      ))}
      {/* name board on the canopy front */}
      <mesh position={[0, 4.0, 3.02]}>
        <planeGeometry args={[Math.min(W + 2, 0.32 * e.name.length + 1), 0.34]} />
        <meshBasicMaterial map={textTexture([{ text: e.name, color: '#ffffff' }], { bg: e.color, w: 1024, h: 112 })} />
      </mesh>
      {/* steps */}
      {[0, 1, 2].map((i) => {
        const h = (3 - i) * 0.14
        return (
          <mesh key={i} position={[0, h / 2, 0.45 + i * 0.4]} receiveShadow castShadow>
            <boxGeometry args={[W + 1.2, h, 0.4]} />
            <meshStandardMaterial color={i % 2 ? '#9a9da1' : '#a9acb0'} />
          </mesh>
        )
      })}
      {/* potted plants either side */}
      {[-1, 1].map((sd) => (
        <group key={`p${sd}`} position={[sd * (W / 2 + 1.25), 0, 1.0]}>
          <mesh position={[0, 0.22, 0]} castShadow>
            <cylinderGeometry args={[0.25, 0.19, 0.44, 10]} />
            <meshStandardMaterial color="#c0683f" />
          </mesh>
          <mesh position={[0, 0.7, 0]} castShadow>
            <icosahedronGeometry args={[0.42, 0]} />
            <meshStandardMaterial color="#4caf50" flatShading />
          </mesh>
        </group>
      ))}
    </group>
  )
}
