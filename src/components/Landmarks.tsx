import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Mesh, MeshStandardMaterial } from 'three'
import { LANDMARKS, toWorld } from '../campus'
import { getGame, player, setGame, useGame } from '../store'

const RADIUS = 5

/** Glowing rings by each landmark. Riding into one opens its info card. */
export function Landmarks() {
  const rings = useRef<(Mesh | null)[]>([])
  const { visited: visitedIds } = useGame()

  const spots = LANDMARKS.map((l) => ({ ...l, w: toWorld(l.marker) }))

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    let nearest: string | null = null
    let best = RADIUS
    spots.forEach((l, i) => {
      const d = Math.hypot(player.x - l.w[0], player.z - l.w[1])
      if (d < best) {
        best = d
        nearest = l.id
      }
      const ring = rings.current[i]
      if (ring) {
        const visited = getGame().visited.includes(l.id)
        ring.position.y = 0.15 + Math.sin(t * 2 + i) * 0.08
        ring.rotation.z = t * 0.6
        const mat = ring.material as MeshStandardMaterial
        mat.emissiveIntensity = visited ? 0.4 : 1.2 + Math.sin(t * 3 + i) * 0.5
      }
    })

    const g = getGame()
    if (nearest !== g.activeId) {
      const patch: Parameters<typeof setGame>[0] = { activeId: nearest }
      if (nearest && !g.visited.includes(nearest)) patch.visited = [...g.visited, nearest]
      setGame(patch)
    }
  })

  return (
    <>
      {spots.map((l, i) => {
        const visited = visitedIds.includes(l.id)
        const color = visited ? '#2ec4b6' : '#ffb703'
        return (
          <group key={l.id} position={[l.w[0], 0, l.w[1]]}>
            <mesh ref={(m) => void (rings.current[i] = m)} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[RADIUS - 1.2, RADIUS - 0.6, 40]} />
              <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.2} transparent opacity={0.85} />
            </mesh>
            {/* light beam */}
            <mesh position={[0, 6, 0]}>
              <cylinderGeometry args={[0.25, 0.25, 12, 8, 1, true]} />
              <meshBasicMaterial color={color} transparent opacity={0.25} depthWrite={false} />
            </mesh>
          </group>
        )
      })}
    </>
  )
}
