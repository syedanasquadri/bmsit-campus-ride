import { Suspense, useEffect } from 'react'
import { Canvas } from '@react-three/fiber'
import { Sky } from '@react-three/drei'
import { Physics } from '@react-three/rapier'
import { Bike } from './components/Bike'
import { Campus } from './components/Campus'
import { Landmarks } from './components/Landmarks'
import { Hud } from './components/Hud'
import { input } from './store'

const KEYMAP: Record<string, keyof typeof input.keys> = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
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
    const down = set(true)
    const up = set(false)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [])
}

export default function App() {
  useKeyboard()
  return (
    <>
      <Canvas shadows dpr={[1, 1.5]} camera={{ fov: 60, near: 0.1, far: 400, position: [0, 6, 88] }}>
        <color attach="background" args={['#bfe3ff']} />
        <fog attach="fog" args={['#bfe3ff', 60, 180]} />
        <Sky sunPosition={[60, 40, 30]} turbidity={4} rayleigh={0.8} />
        <hemisphereLight args={['#ffffff', '#6b8e4e', 0.7]} />
        <directionalLight
          position={[60, 80, 40]}
          intensity={1.6}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-90}
          shadow-camera-right={90}
          shadow-camera-top={90}
          shadow-camera-bottom={-90}
          shadow-camera-far={250}
          shadow-bias={-0.0005}
        />
        <Suspense fallback={null}>
          <Physics gravity={[0, -20, 0]}>
            <Campus />
            <Bike />
          </Physics>
          <Landmarks />
        </Suspense>
      </Canvas>
      <Hud />
    </>
  )
}
