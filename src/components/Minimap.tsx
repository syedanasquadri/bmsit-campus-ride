import { useEffect, useRef, useState } from 'react'
import { BUILDINGS, FIELDS, LANDMARKS, MAIN_ROAD, ORIGIN, ROADS, SCALE, WALL, type Road } from '../campus'
import { getGame, player } from '../store'

const MAP_X0 = -210 // the map now extends west of the reference screenshot (Boys Hostel)
const MAP_Y0 = -50
const MAP_W = 1200
const MAP_H = 800
const ROAD_COLOR: Record<Road['surface'], string> = { asphalt: '#6b6f76', dirt: '#c98d5c', paver: '#c0664a' }

/** Draw the static campus map once (in map pixels, same as campus.ts). */
function drawStatic(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = MAP_W
  c.height = MAP_H
  const g = c.getContext('2d')!
  g.fillStyle = '#7cc35a'
  g.fillRect(0, 0, MAP_W, MAP_H)
  g.translate(-MAP_X0, -MAP_Y0)

  for (const f of FIELDS) {
    g.save()
    g.translate(f.at[0], f.at[1])
    g.rotate(((f.rot ?? 0) * Math.PI) / 180)
    g.fillStyle = f.color
    g.beginPath()
    if (f.shape === 'ellipse') g.ellipse(0, 0, f.size[0] / 2, f.size[1] / 2, 0, 0, Math.PI * 2)
    else g.rect(-f.size[0] / 2, -f.size[1] / 2, f.size[0], f.size[1])
    g.fill()
    g.restore()
  }

  g.lineCap = 'round'
  g.lineJoin = 'round'
  for (const r of [MAIN_ROAD, ...ROADS]) {
    g.strokeStyle = ROAD_COLOR[r.surface]
    g.lineWidth = r.width / SCALE
    g.beginPath()
    r.points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
    g.stroke()
  }

  g.strokeStyle = '#efe8da'
  g.lineWidth = 3
  g.beginPath()
  g.moveTo(...WALL.from)
  g.lineTo(...WALL.to)
  g.stroke()

  for (const b of BUILDINGS) {
    for (const p of b.parts) {
      if (p.kind === 'box') {
        g.save()
        g.translate(p.at[0], p.at[1])
        g.rotate(((p.rot ?? 0) * Math.PI) / 180)
        g.fillStyle = '#ffffff'
        g.strokeStyle = b.accent ?? '#999'
        g.lineWidth = 4
        g.fillRect(-p.size[0] / 2, -p.size[1] / 2, p.size[0], p.size[1])
        g.strokeRect(-p.size[0] / 2, -p.size[1] / 2, p.size[0], p.size[1])
        g.restore()
      } else {
        const rm = (p.rInner + p.rOuter) / 2
        const a0 = (p.from * Math.PI) / 180
        const a1 = (p.to * Math.PI) / 180
        g.strokeStyle = b.accent ?? '#999'
        g.lineWidth = p.rOuter - p.rInner + 6
        g.lineCap = 'butt'
        g.beginPath()
        g.arc(p.center[0], p.center[1], rm, a0, a1)
        g.stroke()
        g.strokeStyle = '#ffffff'
        g.lineWidth = p.rOuter - p.rInner - 2
        g.beginPath()
        g.arc(p.center[0], p.center[1], rm, a0, a1)
        g.stroke()
      }
    }
  }
  return c
}

const LM = LANDMARKS

export function Minimap() {
  const ref = useRef<HTMLCanvasElement>(null)
  const [zoomed, setZoomed] = useState(true)
  const zoomRef = useRef(zoomed)
  zoomRef.current = zoomed

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const base = drawStatic()
    let raf = 0
    const dpr = Math.min(2, window.devicePixelRatio || 1)

    const frame = () => {
      const size = canvas.clientWidth
      if (canvas.width !== size * dpr) {
        canvas.width = size * dpr
        canvas.height = size * dpr
      }
      const px = player.x / SCALE + ORIGIN[0]
      const py = player.z / SCALE + ORIGIN[1]
      const visited = getGame().visited
      const t = performance.now() / 1000

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, size, size)
      ctx.save()
      ctx.beginPath()
      ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2)
      ctx.clip()
      ctx.fillStyle = '#7cc35a'
      ctx.fillRect(0, 0, size, size)

      const zoom = zoomRef.current ? 0.5 * (size / 170) : size / MAP_W
      const cx = zoomRef.current ? px : MAP_X0 + MAP_W / 2
      const cy = zoomRef.current ? py : MAP_Y0 + MAP_H / 2
      ctx.translate(size / 2, size / 2)
      ctx.scale(zoom, zoom)
      ctx.translate(-cx, -cy)
      ctx.drawImage(base, MAP_X0, MAP_Y0)

      // landmark dots: unvisited pulse in their colour, visited get a green tick
      for (const l of LM) {
        const done = visited.includes(l.id)
        const r = (done ? 9 : 10 + Math.sin(t * 4) * 2.5) / zoom ** 0.5
        ctx.fillStyle = done ? '#2ed573' : l.color
        ctx.strokeStyle = '#ffffff'
        ctx.lineWidth = 3 / zoom ** 0.5
        ctx.beginPath()
        ctx.arc(l.marker[0], l.marker[1], r, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
      }

      // player arrow
      const ang = Math.atan2(Math.cos(player.heading), Math.sin(player.heading))
      ctx.save()
      ctx.translate(px, py)
      ctx.rotate(ang)
      const s = 14 / zoom ** 0.6
      ctx.fillStyle = '#ff3f34'
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 3 / zoom ** 0.5
      ctx.beginPath()
      ctx.moveTo(s, 0)
      ctx.lineTo(-s * 0.7, s * 0.65)
      ctx.lineTo(-s * 0.35, 0)
      ctx.lineTo(-s * 0.7, -s * 0.65)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.restore()
      ctx.restore()

      raf = requestAnimationFrame(frame)
    }
    frame()
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <button className="minimap" onClick={() => setZoomed((z) => !z)} aria-label="Toggle map zoom">
      <canvas ref={ref} />
      <span className="minimap-n">N</span>
      <span className="minimap-hint">{zoomed ? 'tap: full map' : 'tap: zoom in'}</span>
    </button>
  )
}
