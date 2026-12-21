import { useMemo } from 'react'
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier'
import { Html } from '@react-three/drei'
import { BUILDINGS, GATE, ROADS, SPORTS_GROUND, WORLD_HALF, type Building } from '../campus'

export function Campus() {
  return (
    <>
      <Ground />
      <Roads />
      <Gate />
      {BUILDINGS.map((b) => (
        <BuildingMesh key={b.id} b={b} />
      ))}
      <SportsGround />
      <Trees />
      <Boundary />
    </>
  )
}

function Ground() {
  return (
    <RigidBody type="fixed" colliders={false}>
      <CuboidCollider args={[WORLD_HALF + 20, 0.5, WORLD_HALF + 20]} position={[0, -0.5, 0]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[(WORLD_HALF + 60) * 2, (WORLD_HALF + 60) * 2]} />
        <meshStandardMaterial color="#7cb26a" />
      </mesh>
    </RigidBody>
  )
}

function Roads() {
  return (
    <group>
      {ROADS.map(([x, z, w, d], i) => (
        <group key={i}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.01 + i * 0.001, z]} receiveShadow>
            <planeGeometry args={[w, d]} />
            <meshStandardMaterial color="#5b5f66" />
          </mesh>
          {/* dashed centre line */}
          {Array.from({ length: Math.floor(Math.max(w, d) / 6) }).map((_, j) => {
            const along = -Math.max(w, d) / 2 + 3 + j * 6
            const vertical = d > w
            return (
              <mesh
                key={j}
                rotation={[-Math.PI / 2, 0, 0]}
                position={[vertical ? x : x + along, 0.02 + i * 0.001, vertical ? z + along : z]}
              >
                <planeGeometry args={vertical ? [0.25, 2.5] : [2.5, 0.25]} />
                <meshStandardMaterial color="#f1f1f1" />
              </mesh>
            )
          })}
        </group>
      ))}
    </group>
  )
}

function Gate() {
  const half = GATE.width / 2
  return (
    <group position={[0, 0, GATE.z]}>
      <RigidBody type="fixed" colliders="cuboid">
        {[-half - 1, half + 1].map((x) => (
          <mesh key={x} position={[x, 3.5, 0]} castShadow>
            <boxGeometry args={[2, 7, 2]} />
            <meshStandardMaterial color="#8b2e2e" />
          </mesh>
        ))}
      </RigidBody>
      <mesh position={[0, 7.6, 0]} castShadow>
        <boxGeometry args={[GATE.width + 6, 1.6, 1.4]} />
        <meshStandardMaterial color="#8b2e2e" />
      </mesh>
      <Html position={[0, 7.6, 0.75]} transform distanceFactor={8} occlude={false} pointerEvents="none">
        <div className="gate-sign">BMSIT&amp;M</div>
      </Html>
      {/* compound wall either side */}
      <RigidBody type="fixed" colliders="cuboid">
        {[-1, 1].map((side) => {
          const len = WORLD_HALF - half - 2
          return (
            <mesh key={side} position={[side * (half + 2 + len / 2), 1.2, 0]} castShadow receiveShadow>
              <boxGeometry args={[len, 2.4, 0.6]} />
              <meshStandardMaterial color="#d8cfc0" />
            </mesh>
          )
        })}
      </RigidBody>
    </group>
  )
}

function BuildingMesh({ b }: { b: Building }) {
  const [w, h, d] = b.size
  const floors = Math.max(1, Math.round(h / 3.5))
  // windows face the road (the side nearest x = 0)
  const faceSign = b.pos[0] < 0 ? 1 : -1
  return (
    <group position={[b.pos[0], 0, b.pos[1]]}>
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[w, h, d]} />
          <meshStandardMaterial color={b.color} />
        </mesh>
      </RigidBody>
      {/* roof trim */}
      <mesh position={[0, h + 0.25, 0]} castShadow>
        <boxGeometry args={[w + 0.6, 0.5, d + 0.6]} />
        <meshStandardMaterial color="#6d6259" />
      </mesh>
      {/* window bands on the road-facing side */}
      {Array.from({ length: floors }).map((_, i) => (
        <mesh key={i} position={[faceSign * (w / 2 + 0.02), 2 + i * 3.5, 0]} rotation={[0, (faceSign * Math.PI) / 2, 0]}>
          <planeGeometry args={[d * 0.85, 1.3]} />
          <meshStandardMaterial color="#3d5a80" metalness={0.3} roughness={0.2} />
        </mesh>
      ))}
      {/* window bands on the gate-facing side */}
      {Array.from({ length: floors }).map((_, i) => (
        <mesh key={`f${i}`} position={[0, 2 + i * 3.5, d / 2 + 0.02]}>
          <planeGeometry args={[w * 0.85, 1.3]} />
          <meshStandardMaterial color="#3d5a80" metalness={0.3} roughness={0.2} />
        </mesh>
      ))}
      {/* name on the roof edge */}
      <Html position={[0, h + 2.2, 0]} center distanceFactor={40} pointerEvents="none" zIndexRange={[10, 0]}>
        <div className="building-label">{b.name}</div>
      </Html>
    </group>
  )
}

function SportsGround() {
  const [x, z] = SPORTS_GROUND.pos
  const [w, d] = SPORTS_GROUND.size
  return (
    <group position={[x, 0, z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]} receiveShadow>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial color="#4f9a4a" />
      </mesh>
      {/* outline + centre line */}
      {[
        [0, d / 2, w, 0.3],
        [0, -d / 2, w, 0.3],
        [w / 2, 0, 0.3, d],
        [-w / 2, 0, 0.3, d],
        [0, 0, 0.3, d],
      ].map(([px, pz, sw, sd], i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[px, 0.02, pz]}>
          <planeGeometry args={[sw, sd]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
      ))}
      {/* goal posts */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * (w / 2 - 0.5), 0, 0]}>
          {[-2, 2].map((pz) => (
            <mesh key={pz} position={[0, 1.2, pz]} castShadow>
              <cylinderGeometry args={[0.08, 0.08, 2.4]} />
              <meshStandardMaterial color="#fff" />
            </mesh>
          ))}
          <mesh position={[0, 2.4, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.08, 0.08, 4.1]} />
            <meshStandardMaterial color="#fff" />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Deterministic pseudo-random so trees are in the same place every load. */
function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
}

function isFree(x: number, z: number) {
  for (const [rx, rz, w, d] of ROADS) {
    if (Math.abs(x - rx) < w / 2 + 2.5 && Math.abs(z - rz) < d / 2 + 2.5) return false
  }
  for (const b of BUILDINGS) {
    if (Math.abs(x - b.pos[0]) < b.size[0] / 2 + 3 && Math.abs(z - b.pos[1]) < b.size[2] / 2 + 3) return false
  }
  const [sx, sz] = SPORTS_GROUND.pos
  const [sw, sd] = SPORTS_GROUND.size
  if (Math.abs(x - sx) < sw / 2 + 2 && Math.abs(z - sz) < sd / 2 + 2) return false
  if (Math.abs(z - GATE.z) < 4) return false
  return true
}

function Trees() {
  const trees = useMemo(() => {
    const r = rng(42)
    const out: { x: number; z: number; s: number }[] = []
    let tries = 0
    while (out.length < 70 && tries < 3000) {
      tries++
      const x = (r() * 2 - 1) * (WORLD_HALF - 4)
      const z = (r() * 2 - 1) * (WORLD_HALF - 4)
      if (z > GATE.z) continue // nothing outside the gate except the approach
      if (isFree(x, z)) out.push({ x, z, s: 0.8 + r() * 0.6 })
    }
    return out
  }, [])

  return (
    <RigidBody type="fixed" colliders={false}>
      {trees.map((t, i) => (
        <group key={i} position={[t.x, 0, t.z]} scale={t.s}>
          <CylinderCollider args={[1.5, 0.35]} position={[0, 1.5, 0]} />
          <mesh position={[0, 1.2, 0]} castShadow>
            <cylinderGeometry args={[0.2, 0.3, 2.4, 6]} />
            <meshStandardMaterial color="#7a5230" />
          </mesh>
          <mesh position={[0, 3.4, 0]} castShadow>
            <icosahedronGeometry args={[1.6, 0]} />
            <meshStandardMaterial color={i % 3 === 0 ? '#3f7d3a' : '#4c9145'} flatShading />
          </mesh>
        </group>
      ))}
    </RigidBody>
  )
}

/** Invisible walls so you can't ride off the edge of the world. */
function Boundary() {
  const H = WORLD_HALF
  return (
    <RigidBody type="fixed" colliders={false}>
      <CuboidCollider args={[H, 3, 0.5]} position={[0, 3, -H]} />
      <CuboidCollider args={[H, 3, 0.5]} position={[0, 3, H + 10]} />
      <CuboidCollider args={[0.5, 3, H + 10]} position={[-H, 3, 5]} />
      <CuboidCollider args={[0.5, 3, H + 10]} position={[H, 3, 5]} />
    </RigidBody>
  )
}
