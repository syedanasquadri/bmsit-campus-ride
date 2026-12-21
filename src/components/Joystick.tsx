import { useRef, useState } from 'react'
import { input, isRotated } from '../store'

const SIZE = 120
const KNOB = 52

/** On-screen joystick for phones. Up = pedal, down = brake, sideways = steer. */
export function Joystick() {
  const base = useRef<HTMLDivElement>(null)
  const pointerId = useRef<number | null>(null)
  const [knob, setKnob] = useState({ x: 0, y: 0 })

  const update = (clientX: number, clientY: number) => {
    const r = base.current!.getBoundingClientRect()
    const sx = clientX - (r.left + r.width / 2)
    const sy = clientY - (r.top + r.height / 2)
    // when the game is drawn turned 90° clockwise, the game's x runs down the screen and its y runs left
    let dx = isRotated() ? sy : sx
    let dy = isRotated() ? -sx : sy
    const max = SIZE / 2
    const len = Math.hypot(dx, dy)
    if (len > max) {
      dx = (dx / len) * max
      dy = (dy / len) * max
    }
    setKnob({ x: dx, y: dy })
    // small dead zone so the bike doesn't creep
    const nx = Math.abs(dx / max) < 0.12 ? 0 : dx / max
    const ny = Math.abs(dy / max) < 0.12 ? 0 : dy / max
    input.joy.x = nx
    input.joy.y = ny
  }

  const release = () => {
    pointerId.current = null
    setKnob({ x: 0, y: 0 })
    input.joy.x = 0
    input.joy.y = 0
  }

  return (
    <div
      ref={base}
      className="joystick"
      style={{ width: SIZE, height: SIZE }}
      onPointerDown={(e) => {
        pointerId.current = e.pointerId
        e.currentTarget.setPointerCapture(e.pointerId)
        update(e.clientX, e.clientY)
      }}
      onPointerMove={(e) => {
        if (pointerId.current === e.pointerId) update(e.clientX, e.clientY)
      }}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <div
        className="joystick-knob"
        style={{
          width: KNOB,
          height: KNOB,
          transform: `translate(${knob.x}px, ${knob.y}px)`,
        }}
      />
    </div>
  )
}
