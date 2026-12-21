import { useSyncExternalStore } from 'react'

/** Live input, written by keyboard + touch joystick, read every frame by the bike. */
export const input = {
  keys: { up: false, down: false, left: false, right: false, boost: false },
  joy: { x: 0, y: 0 },
}

export function readInput() {
  const k = input.keys
  let forward = (k.up ? 1 : 0) - (k.down ? 1 : 0)
  let turn = (k.left ? 1 : 0) - (k.right ? 1 : 0)
  if (input.joy.x !== 0 || input.joy.y !== 0) {
    const jx = input.joy.x
    const jy = input.joy.y
    forward = -jy
    // pushing sideways keeps you rolling forward (no need to hold a diagonal), unless braking
    if (jy < 0.35 && Math.abs(jx) > 0.15) forward = Math.max(forward, 0.6)
    // squared response: small pushes give gentle turns, full push a sharp one
    turn = -Math.sign(jx) * jx * jx
  }
  return { forward, turn }
}

/** Player position, updated every frame (not React state, for performance). */
export const player = { x: 0, z: 0, speed: 0, heading: 0 }

// Tiny store for UI state that React needs to re-render on.
export const CAMERAS = [
  { id: 'chase', label: 'Chase', icon: '🚲' },
  { id: 'high', label: 'High', icon: '🦅' },
  { id: 'top', label: 'Top', icon: '🗺️' },
  { id: 'first', label: 'First person', icon: '👀' },
] as const
export type CameraMode = (typeof CAMERAS)[number]['id']

function savedCamera(): CameraMode {
  try {
    const c = localStorage.getItem('bmsit-camera')
    if (CAMERAS.some((x) => x.id === c)) return c as CameraMode
  } catch {
    /* storage can be unavailable */
  }
  return 'chase'
}

type GameState = {
  started: boolean
  activeId: string | null
  visited: string[]
  camera: CameraMode
}

let state: GameState = { started: false, activeId: null, visited: [], camera: savedCamera() }

/** Switch to the next camera view and remember the choice. */
export function nextCamera() {
  const i = CAMERAS.findIndex((c) => c.id === state.camera)
  const camera = CAMERAS[(i + 1) % CAMERAS.length].id
  try {
    localStorage.setItem('bmsit-camera', camera)
  } catch {
    /* ignore */
  }
  setGame({ camera })
}
const listeners = new Set<() => void>()

export function setGame(patch: Partial<GameState>) {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

export function getGame() {
  return state
}

export function useGame() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
  )
}

/** Debug: open the page with ?top to see the whole map from above. */
export const TOP_VIEW = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('top')

/** Phone / tablet (touch) player */
export const IS_TOUCH = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0)

/** True when a phone is held upright and the game is drawn turned 90° (see index.css: html.rotated). */
export function isRotated() {
  return document.documentElement.classList.contains('rotated')
}
