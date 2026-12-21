import { Suspense, useEffect, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import type { DirectionalLight } from 'three'
import { Sky } from '@react-three/drei'
import { Physics } from '@react-three/rapier'
import { Bike } from './components/Bike'
import { Campus } from './components/Campus'
import { Details } from './components/Details'
import { People } from './components/People'
import { Traffic } from './components/Cars'
import { Landmarks } from './components/Landmarks'
import { Hud } from './components/Hud'
import { input, IS_TOUCH, nextCamera, player, TOP_VIEW } from './store'

const KEYMAP: Record<string, keyof typeof input.keys> = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  ShiftLeft: 'boost',
  ShiftRight: 'boost',
}

function useKeyboard() {
  useEffect(() => {
    const set = (v: boolean) => (e: KeyboardEvent) => {
      const k = KEYMAP[e.code]
      if (k) {
        input.keys[k] = v
        e.preventDefault()
      }
    }
    const camKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyC' && !e.repeat) nextCamera()
    }
    window.addEventListener('keydown', camKey)
    const down = set(true)
    const up = set(false)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('keydown', camKey)
    }
  }, [])
}

/**
 * Phones always play landscape. Held upright, the whole game is drawn turned 90°
 * (html.rotated), so people turn the phone sideways to play, even with rotation lock on.
 * Short landscape screens get a compact HUD (html.compact).
 */
function usePhoneLayout() {
  useEffect(() => {
    const apply = () => {
      const w = window.innerWidth
      const h = window.innerHeight
      const rotated = IS_TOUCH && h > w
      const compact = IS_TOUCH && Math.min(w, h) <= 520
      document.documentElement.classList.toggle('rotated', rotated)
      document.documentElement.classList.toggle('compact', compact)
    }
    apply()
    window.addEventListener('resize', apply)
    window.addEventListener('orientationchange', apply)
    return () => {
      window.removeEventListener('resize', apply)
      window.removeEventListener('orientationchange', apply)
    }
  }, [])
}

export default function App() {
  useKeyboard()
  usePhoneLayout()
  return (
    <>
      <Canvas
        shadows
        dpr={[1, 1.5]}
        resize={{ offsetSize: true }}
        orthographic={TOP_VIEW}
        camera={TOP_VIEW ? { zoom: 2.0, position: [-35, 300, -19], rotation: [-Math.PI / 2, 0, 0], near: 1, far: 1000 } : { fov: 60, near: 0.1, far: 500 }}
      >
        <color attach="background" args={['#8fd3ff']} />
        {!TOP_VIEW && <fog attach="fog" args={['#bfe6ff', 110, 300]} />}
        {!TOP_VIEW && <Sky sunPosition={[60, 40, 30]} turbidity={2} rayleigh={1.6} mieCoefficient={0.004} mieDirectionalG={0.8} />}
        <hemisphereLight args={['#e6f4ff', '#c2c9b0', 0.9]} />
        <SunLight />
        <Suspense fallback={null}>
          <Physics gravity={[0, -20, 0]} timeStep="vary">
            <Campus />
            <Details />
            <Bike />
          </Physics>
          {!TOP_VIEW && <Landmarks />}
          <People />
          <Traffic />
        </Suspense>
      </Canvas>
      {!TOP_VIEW && <Hud />}
    </>
  )
}

/** Sun with a small shadow area that follows the rider (sharp shadows, cheap on phones). */
function SunLight() {
  const light = useRef<DirectionalLight>(null)
  useFrame(() => {
    const l = light.current
    if (!l || TOP_VIEW) return
    l.position.set(player.x + 40, 70, player.z + 25)
    l.target.position.set(player.x, 0, player.z)
    l.target.updateMatrixWorld()
  })
  const r = TOP_VIEW ? 220 : 70
  return (
    <directionalLight
      ref={light}
      position={[40, 70, 25]}
      intensity={1.9}
      color="#fff2d9"
      castShadow
      shadow-mapSize={[2048, 2048]}
      shadow-camera-left={-r}
      shadow-camera-right={r}
      shadow-camera-top={r}
      shadow-camera-bottom={-r}
      shadow-camera-far={250}
      shadow-bias={-0.0005}
    />
  )
}
