import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CuboidCollider, RigidBody, type RapierRigidBody } from '@react-three/rapier'
import { Euler, Group, Quaternion, Vector3 } from 'three'
import { START } from '../campus'
import { getGame, input, IS_TOUCH, player, readInput, TOP_VIEW } from '../store'

// Phones get a calmer ride: touch steering is less precise than a keyboard.
const MAX_SPEED = IS_TOUCH ? 7 : 22 // m/s (~25 / ~80 km/h)
const BOOST_SPEED = IS_TOUCH ? 11 : 30 // with Shift / the ⚡ button
const MAX_REVERSE = 4
const ACCEL = IS_TOUCH ? 5 : 14
const BRAKE = 26
const TURN_RATE = IS_TOUCH ? 1.6 : 2.2 // rad/s at cruising speed
const WHEEL_R = 0.45

const tmpQuat = new Quaternion()
const tmpEuler = new Euler()
const camTarget = new Vector3()
const lookTarget = new Vector3()

export function Bike() {
  const body = useRef<RapierRigidBody>(null)
  const lean = useRef<Group>(null)
  const frontWheel = useRef<Group>(null)
  const backWheel = useRef<Group>(null)
  const pedals = useRef<Group>(null)
  const s = useRef({ heading: START.heading, speed: 0, lean: 0, snapped: false, lastMode: '' as string, steer: 0 })

  useFrame(({ camera }, rawDt) => {
    const b = body.current
    if (!b) return
    const dt = Math.min(rawDt, 0.1)
    const st = s.current
    const { forward, turn } = getGame().started ? readInput() : { forward: 0, turn: 0 }

    // ── speed ──
    if (forward > 0) st.speed += ACCEL * forward * dt
    else if (forward < 0) st.speed += (st.speed > 0 ? BRAKE : ACCEL * 0.6) * forward * dt
    else st.speed *= 1 - 1.2 * dt // coast to a stop
    const top = input.keys.boost && forward > 0 ? BOOST_SPEED : MAX_SPEED
    if (input.keys.boost && forward > 0) st.speed += ACCEL * 0.8 * dt
    st.speed = Math.max(-MAX_REVERSE, Math.min(top, st.speed))

    // ── steering (only turns while moving, like a real bike) ──
    const grip = Math.max(-1, Math.min(1, st.speed / (IS_TOUCH ? 3 : 5)))
    st.steer += (turn - st.steer) * Math.min(1, (IS_TOUCH ? 5 : 12) * dt)
    st.heading += st.steer * TURN_RATE * grip * dt

    const dir = { x: Math.sin(st.heading), z: Math.cos(st.heading) }

    // If we hit a wall, the physics engine slows us; sync our speed to it.
    const v = b.linvel()
    const actual = v.x * dir.x + v.z * dir.z
    if (Math.abs(actual) + 1.5 < Math.abs(st.speed)) st.speed = actual

    b.setLinvel({ x: dir.x * st.speed, y: v.y, z: dir.z * st.speed }, true)
    tmpQuat.setFromEuler(tmpEuler.set(0, st.heading, 0))
    b.setRotation(tmpQuat, true)

    // ── visuals: lean into turns, spin wheels ──
    const targetLean = -st.steer * Math.min(1, Math.abs(st.speed) / (IS_TOUCH ? 6 : 10)) * 0.35
    st.lean += (targetLean - st.lean) * Math.min(1, 6 * dt)
    if (lean.current) lean.current.rotation.z = st.lean
    const spin = (st.speed * dt) / WHEEL_R
    if (frontWheel.current) frontWheel.current.rotation.x += spin
    if (backWheel.current) backWheel.current.rotation.x += spin
    if (pedals.current) pedals.current.rotation.x += spin * 0.5

    // ── share position with the rest of the game ──
    const p = b.translation()
    player.x = p.x
    player.z = p.z
    player.speed = st.speed
    player.heading = st.heading

    // ── camera: chase / high / top / first person, chosen by the player ──
    if (TOP_VIEW) return
    const mode = getGame().camera
    const spd = Math.abs(st.speed)
    let follow = 4
    camera.up.set(0, 1, 0)
    if (mode === 'high') {
      const d = 15 + spd * 0.2
      camTarget.set(p.x - dir.x * d, p.y + 11 + spd * 0.1, p.z - dir.z * d)
      lookTarget.set(p.x + dir.x * 6, p.y, p.z + dir.z * 6)
    } else if (mode === 'top') {
      // straight down, map turns with the bike so it always points up the screen
      camTarget.set(p.x + dir.x * 4, p.y + 42 + spd * 0.6, p.z + dir.z * 4)
      lookTarget.set(p.x + dir.x * 4, p.y, p.z + dir.z * 4)
      camera.up.set(dir.x, 0, dir.z)
      follow = 6
    } else if (mode === 'first') {
      camTarget.set(p.x + dir.x * 0.45, p.y + 1.95, p.z + dir.z * 0.45)
      lookTarget.set(p.x + dir.x * 12, p.y + 1.4, p.z + dir.z * 12)
      follow = 30
    } else {
      const d = 8 + spd * 0.15
      camTarget.set(p.x - dir.x * d, p.y + 4 + spd * 0.05, p.z - dir.z * d)
      lookTarget.set(p.x + dir.x * 3, p.y + 1.2, p.z + dir.z * 3)
    }
    if (!st.snapped || st.lastMode !== mode) {
      camera.position.copy(camTarget)
      st.snapped = true
      st.lastMode = mode
    }
    camera.position.lerp(camTarget, 1 - Math.exp(-follow * dt))
    camera.lookAt(lookTarget)
    // hide the rider's own body in first person so it doesn't fill the screen
    if (lean.current) lean.current.visible = mode !== 'first'
  })

  return (
    <RigidBody
      ref={body}
      colliders={false}
      position={[START.pos[0], 0.1, START.pos[1]]}
      rotation={[0, START.heading, 0]}
      enabledRotations={[false, false, false]}
      friction={0}
      linearDamping={0}
      ccd
    >
      <CuboidCollider args={[0.35, 0.7, 1.0]} position={[0, 0.7, 0]} />
      <group ref={lean}>
        <BikeModel frontWheel={frontWheel} backWheel={backWheel} pedals={pedals} />
      </group>
    </RigidBody>
  )
}

/** A simple low-poly bicycle + rider built from primitives. Local +z is forward. */
function BikeModel({
  frontWheel,
  backWheel,
  pedals,
}: {
  frontWheel: React.RefObject<Group | null>
  backWheel: React.RefObject<Group | null>
  pedals: React.RefObject<Group | null>
}) {
  const frame = '#1f6feb'
  const dark = '#222'
  return (
    <group>
      {/* wheels */}
      {[
        { ref: frontWheel, z: 0.75 },
        { ref: backWheel, z: -0.75 },
      ].map(({ ref, z }) => (
        <group key={z} ref={ref} position={[0, WHEEL_R, z]}>
          <mesh rotation={[0, Math.PI / 2, 0]} castShadow>
            <torusGeometry args={[WHEEL_R, 0.06, 8, 24]} />
            <meshStandardMaterial color={dark} />
          </mesh>
          {[0, 1, 2].map((i) => (
            <mesh key={i} rotation={[(i * Math.PI) / 3, 0, 0]}>
              <boxGeometry args={[0.02, WHEEL_R * 2, 0.02]} />
              <meshStandardMaterial color="#aaa" />
            </mesh>
          ))}
        </group>
      ))}

      {/* frame */}
      <mesh position={[0, 0.78, 0.05]} rotation={[0.25, 0, 0]} castShadow>
        <boxGeometry args={[0.07, 0.07, 1.1]} />
        <meshStandardMaterial color={frame} />
      </mesh>
      <mesh position={[0, 0.6, -0.3]} rotation={[-0.5, 0, 0]} castShadow>
        <boxGeometry args={[0.07, 0.07, 0.75]} />
        <meshStandardMaterial color={frame} />
      </mesh>
      <mesh position={[0, 0.7, 0.68]} rotation={[-0.3, 0, 0]} castShadow>
        <boxGeometry args={[0.06, 0.7, 0.06]} />
        <meshStandardMaterial color={frame} />
      </mesh>
      <mesh position={[0, 0.6, -0.55]} rotation={[0.6, 0, 0]} castShadow>
        <boxGeometry args={[0.06, 0.6, 0.06]} />
        <meshStandardMaterial color={frame} />
      </mesh>

      {/* handlebar */}
      <mesh position={[0, 1.08, 0.58]} castShadow>
        <boxGeometry args={[0.6, 0.05, 0.05]} />
        <meshStandardMaterial color={dark} />
      </mesh>

      {/* seat */}
      <mesh position={[0, 1.0, -0.32]} castShadow>
        <boxGeometry args={[0.18, 0.06, 0.3]} />
        <meshStandardMaterial color={dark} />
      </mesh>

      {/* pedals */}
      <group ref={pedals} position={[0, 0.45, -0.05]}>
        <mesh>
          <boxGeometry args={[0.35, 0.04, 0.04]} />
          <meshStandardMaterial color="#555" />
        </mesh>
      </group>

      {/* rider */}
      <group position={[0, 0, -0.1]}>
        {/* legs */}
        <mesh position={[0.12, 0.72, -0.05]} rotation={[0.3, 0, 0]} castShadow>
          <capsuleGeometry args={[0.07, 0.45, 4, 8]} />
          <meshStandardMaterial color="#2b2b3a" />
        </mesh>
        <mesh position={[-0.12, 0.72, -0.05]} rotation={[0.3, 0, 0]} castShadow>
          <capsuleGeometry args={[0.07, 0.45, 4, 8]} />
          <meshStandardMaterial color="#2b2b3a" />
        </mesh>
        {/* torso */}
        <mesh position={[0, 1.38, 0.08]} rotation={[0.45, 0, 0]} castShadow>
          <capsuleGeometry args={[0.18, 0.4, 4, 8]} />
          <meshStandardMaterial color="#e63946" />
        </mesh>
        {/* arms */}
        <mesh position={[0.22, 1.32, 0.38]} rotation={[1.1, 0, 0]} castShadow>
          <capsuleGeometry args={[0.05, 0.4, 4, 8]} />
          <meshStandardMaterial color="#e63946" />
        </mesh>
        <mesh position={[-0.22, 1.32, 0.38]} rotation={[1.1, 0, 0]} castShadow>
          <capsuleGeometry args={[0.05, 0.4, 4, 8]} />
          <meshStandardMaterial color="#e63946" />
        </mesh>
        {/* head + helmet */}
        <mesh position={[0, 1.82, 0.3]} castShadow>
          <sphereGeometry args={[0.14, 12, 12]} />
          <meshStandardMaterial color="#c68c5a" />
        </mesh>
        <mesh position={[0, 1.88, 0.28]} castShadow>
          <sphereGeometry args={[0.16, 12, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#ffd166" />
        </mesh>
      </group>
    </group>
  )
}
