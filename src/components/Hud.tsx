import { useEffect, useRef, useState } from 'react'
import { LANDMARKS } from '../campus'
import { CAMERAS, input, nextCamera, player, setGame, useGame } from '../store'
import { Joystick } from './Joystick'
import { Minimap } from './Minimap'

const isTouch = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0)

export function Hud() {
  const game = useGame()
  const active = LANDMARKS.find((l) => l.id === game.activeId)
  const total = LANDMARKS.length
  const done = game.visited.length
  const [listOpen, setListOpen] = useState(false)
  const [toast, setToast] = useState<(typeof LANDMARKS)[number] | null>(null)
  const [celebrate, setCelebrate] = useState(false)
  const prev = useRef(done)

  // a toast each time a new spot is unlocked, confetti when all are done
  useEffect(() => {
    if (done > prev.current) {
      const latest = LANDMARKS.find((l) => l.id === game.visited[game.visited.length - 1])
      if (latest) setToast(latest)
      const id = setTimeout(() => setToast(null), 2600)
      if (done === total) setTimeout(() => setCelebrate(true), 900)
      prev.current = done
      return () => clearTimeout(id)
    }
    prev.current = done
  }, [done, total, game.visited])

  if (!game.started) return <StartScreen />

  return (
    <>
      <div className="hud-left">
        <button className="progress-card" onClick={() => setListOpen((o) => !o)}>
          <div className="progress-top">
            <span>🏆 Spots found</span>
            <b>
              {done}/{total}
            </b>
          </div>
          <div className="progress-bar">
            <div style={{ width: `${(done / total) * 100}%` }} />
          </div>
          <span className="progress-more">{listOpen ? 'hide list ▲' : 'show list ▼'}</span>
        </button>
        {listOpen && (
          <ul className="spot-list">
            {LANDMARKS.map((l) => {
              const got = game.visited.includes(l.id)
              return (
                <li key={l.id} className={got ? 'got' : ''}>
                  <span className="spot-emoji" style={{ background: got ? '#2ed573' : l.color }}>
                    {got ? '✓' : l.emoji}
                  </span>
                  {l.name}
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <div className="hud-right">
        <Minimap />
        <Speedo />
        <CameraButton mode={game.camera} />
      </div>

      {toast && (
        <div className="toast" key={toast.id} style={{ ['--c' as string]: toast.color }}>
          🎉 New spot unlocked: <b>{toast.name}</b>
        </div>
      )}

      {active && (
        <div className="info-card" key={active.id} style={{ ['--c' as string]: active.color }}>
          <div className="info-emoji">{active.emoji}</div>
          <div>
            <h2>{active.name}</h2>
            <p>{active.info}</p>
          </div>
        </div>
      )}

      {celebrate && (
        <div className="overlay celebrate">
          <Confetti />
          <div className="start-card">
            <div className="big-emoji">🎓</div>
            <h1>Campus complete!</h1>
            <p>You found all {total} spots of BMSIT&amp;M. Which one would you visit first?</p>
            <div className="btn-row">
              <button
                className="primary"
                onClick={() => {
                  setCelebrate(false)
                  prev.current = 0
                  setGame({ visited: [] })
                }}
              >
                Ride again 🔁
              </button>
              <button className="ghost" onClick={() => setCelebrate(false)}>
                Keep exploring
              </button>
            </div>
          </div>
        </div>
      )}

      <RotateHint />
      {isTouch ? (
        <>
          <Joystick />
          <button
            className="boost"
            onPointerDown={() => (input.keys.boost = true)}
            onPointerUp={() => (input.keys.boost = false)}
            onPointerCancel={() => (input.keys.boost = false)}
            onPointerLeave={() => (input.keys.boost = false)}
          >
            ⚡
          </button>
        </>
      ) : (
        <div className="keys-hint">
          <kbd>W</kbd>
          <kbd>↑</kbd> pedal <span className="sep" /> <kbd>S</kbd>
          <kbd>↓</kbd> brake <span className="sep" /> <kbd>A</kbd>
          <kbd>D</kbd> steer <span className="sep" /> <kbd>Shift</kbd> boost <span className="sep" /> <kbd>C</kbd> camera
        </div>
      )}
    </>
  )
}

/** On phones: go fullscreen and lock to landscape where the browser allows it (Android Chrome). */
function startRiding() {
  setGame({ started: true })
  if (!isTouch) return
  const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> }
  const full = el.requestFullscreen?.bind(el) ?? el.webkitRequestFullscreen?.bind(el)
  Promise.resolve(full?.())
    .then(() => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> })?.lock?.('landscape'))
    .catch(() => {
      /* not supported (e.g. iPhone): the rotate hint takes over */
    })
}

/** Asks phone players in portrait to turn sideways; they can choose to stay in portrait. */
function RotateHint() {
  const [portrait, setPortrait] = useState(() => window.innerHeight > window.innerWidth)
  const [dismissed, setDismissed] = useState(false)
  useEffect(() => {
    const on = () => setPortrait(window.innerHeight > window.innerWidth)
    window.addEventListener('resize', on)
    window.addEventListener('orientationchange', on)
    return () => {
      window.removeEventListener('resize', on)
      window.removeEventListener('orientationchange', on)
    }
  }, [])
  if (!isTouch || !portrait || dismissed) return null
  return (
    <div className="overlay rotate">
      <div className="start-card">
        <div className="rotate-phone">📱</div>
        <h1>Turn your phone sideways</h1>
        <p>The ride feels best in landscape: more road, bigger view.</p>
        <button className="ghost" onClick={() => setDismissed(true)}>
          Play in portrait anyway
        </button>
      </div>
    </div>
  )
}

function StartScreen() {
  return (
    <div className="overlay start">
      <div className="start-card">
        <p className="eyebrow">BMS Institute of Technology &amp; Management</p>
        <h1>
          Ride through <span className="grad">BMSIT&amp;M</span> 🚲
        </h1>
        <p>Roll in through the main gate, cruise the long road past hundreds of parked scooters, and find every spot on campus.</p>
        <div className="chips">
          {LANDMARKS.map((l) => (
            <span key={l.id} className="chip" style={{ background: l.color }} title={l.name}>
              {l.emoji}
            </span>
          ))}
        </div>
        <button className="primary big" onClick={startRiding}>
          Start riding
        </button>
        <p className="hint">
          {isTouch ? (
            'Joystick: push up to pedal, sideways to steer. Hold ⚡ to boost. 🎥 changes the camera. Tap the map to zoom.'
          ) : (
            <>
              <kbd>W</kbd> pedal · <kbd>S</kbd> brake · <kbd>A</kbd> <kbd>D</kbd> steer · <kbd>Shift</kbd> boost · <kbd>C</kbd> camera · click the map to zoom
            </>
          )}
        </p>
      </div>
    </div>
  )
}

/** Round speed gauge, updated from the frame loop without React re-renders. */
function Speedo() {
  const num = useRef<HTMLSpanElement>(null)
  const arc = useRef<SVGCircleElement>(null)
  useEffect(() => {
    let raf = 0
    const C = 2 * Math.PI * 26
    const tick = () => {
      const kmh = Math.round(Math.abs(player.speed) * 3.6)
      if (num.current) num.current.textContent = String(kmh)
      if (arc.current) arc.current.style.strokeDashoffset = String(C * (1 - Math.min(1, kmh / 110) * 0.75))
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [])
  return (
    <div className="speedo">
      <svg viewBox="0 0 64 64">
        <circle cx="32" cy="32" r="26" className="speedo-track" />
        <circle ref={arc} cx="32" cy="32" r="26" className="speedo-arc" />
      </svg>
      <div className="speedo-text">
        <span ref={num}>0</span>
        <small>km/h</small>
      </div>
    </div>
  )
}

const CONFETTI_COLORS = ['#ff4757', '#ffa502', '#2ed573', '#1e90ff', '#ff6b81', '#eccc68', '#a29bfe', '#00cec9']

function Confetti() {
  return (
    <div className="confetti" aria-hidden>
      {Array.from({ length: 60 }).map((_, i) => (
        <i
          key={i}
          style={{
            left: `${(i * 37) % 100}%`,
            background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
            animationDelay: `${(i % 12) * 0.15}s`,
            animationDuration: `${2.4 + (i % 5) * 0.4}s`,
          }}
        />
      ))}
    </div>
  )
}

function CameraButton({ mode }: { mode: (typeof CAMERAS)[number]['id'] }) {
  const cam = CAMERAS.find((c) => c.id === mode)!
  return (
    <button className="cam-btn" onClick={nextCamera} title="Change camera (C)">
      <span className="cam-icon">🎥</span>
      <span className="cam-label">
        {cam.icon} {cam.label}
      </span>
    </button>
  )
}
