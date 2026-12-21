import { useEffect, useRef } from 'react'
import { LANDMARKS } from '../campus'
import { player, setGame, useGame } from '../store'
import { Joystick } from './Joystick'

const isTouch = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0)

export function Hud() {
  const game = useGame()
  const active = LANDMARKS.find((l) => l.id === game.activeId)
  const done = game.visited.length === LANDMARKS.length

  if (!game.started) {
    return (
      <div className="overlay">
        <div className="start-card">
          <p className="eyebrow">BMS Institute of Technology &amp; Management</p>
          <h1>Ride through BMSIT&amp;M 🚲</h1>
          <p>
            Enter from the main gate, ride past the blocks, find your department and end up at the canteen. Visit every
            glowing ring to complete the tour.
          </p>
          <button className="primary" onClick={() => setGame({ started: true })}>
            Start riding
          </button>
          <p className="hint">{isTouch ? 'Use the joystick: up to pedal, sideways to steer.' : 'W / ↑ pedal · S / ↓ brake · A D / ← → steer'}</p>
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="hud-top">
        <div className="pill">
          📍 {game.visited.length}/{LANDMARKS.length} spots
        </div>
        <Speedo />
      </div>

      {active && (
        <div className="info-card" key={active.id}>
          <h2>{active.name}</h2>
          <p>{active.info}</p>
        </div>
      )}

      {done && !active && (
        <div className="info-card done">
          <h2>Campus complete 🎓</h2>
          <p>You visited every spot. Which one would you go back to first?</p>
        </div>
      )}

      {isTouch ? <Joystick /> : <p className="keys-hint">W/↑ pedal · S/↓ brake · A D/← → steer</p>}
    </>
  )
}

/** Speed readout updated straight from the frame loop, without React re-renders. */
function Speedo() {
  const el = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let raf = 0
    const tick = () => {
      if (el.current) el.current.textContent = `${Math.round(Math.abs(player.speed) * 3.6)} km/h`
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [])
  return <div className="pill" ref={el} />
}
