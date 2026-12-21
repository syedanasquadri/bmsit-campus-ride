import { CanvasTexture, RepeatWrapping, SRGBColorSpace, type Texture } from 'three'

const cache = new Map<string, Texture>()

function make(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat = false) {
  const hit = cache.get(key)
  if (hit) return hit
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 4
  if (repeat) t.wrapS = t.wrapT = RepeatWrapping
  cache.set(key, t)
  return t
}

/** Sign text. `parts` lets one line mix colours, e.g. red "BMS " + blue "INSTITUTE…". */
export function textTexture(
  parts: { text: string; color: string }[],
  opts: { bg?: string; w?: number; h?: number; font?: string; arrow?: string } = {},
) {
  const { bg, w = 1024, h = 128, font = '800 72px system-ui, sans-serif', arrow } = opts
  return make(`txt:${JSON.stringify(parts)}:${bg}:${w}:${h}:${font}:${arrow}`, w, h, (g) => {
    if (bg) {
      g.fillStyle = bg
      g.fillRect(0, 0, w, h)
    }
    g.font = font
    g.textBaseline = 'middle'
    const total = parts.reduce((n, p) => n + g.measureText(p.text).width, 0)
    const scale = Math.min(1, (w * 0.94) / total)
    g.save()
    g.translate(w / 2 - (total * scale) / 2, arrow ? h * 0.36 : h / 2)
    g.scale(scale, scale)
    let x = 0
    for (const p of parts) {
      g.fillStyle = p.color
      g.fillText(p.text, x, 0)
      x += g.measureText(p.text).width
    }
    g.restore()
    if (arrow) {
      g.strokeStyle = arrow
      g.fillStyle = arrow
      g.lineWidth = h * 0.06
      g.beginPath()
      g.moveTo(w * 0.25, h * 0.78)
      g.lineTo(w * 0.72, h * 0.78)
      g.stroke()
      g.beginPath()
      g.moveTo(w * 0.76, h * 0.78)
      g.lineTo(w * 0.68, h * 0.68)
      g.lineTo(w * 0.68, h * 0.88)
      g.fill()
    }
  })
}

/** Dark lattice ("jali") panel from the main gate walls, optionally with a gold letter. */
export function latticeTexture(letter = '') {
  return make(`jali:${letter}`, 128, 192, (g) => {
    g.fillStyle = '#e9e1d0'
    g.fillRect(0, 0, 128, 192)
    g.fillStyle = '#2c2f45'
    g.fillRect(6, 6, 116, 180)
    g.strokeStyle = '#6e7391'
    g.lineWidth = 3
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 2; x++) {
        const cx = 36 + x * 56
        const cy = 30 + y * 44
        g.beginPath()
        g.moveTo(cx, cy - 20)
        g.lineTo(cx + 22, cy)
        g.lineTo(cx, cy + 20)
        g.lineTo(cx - 22, cy)
        g.closePath()
        g.stroke()
        g.beginPath()
        g.arc(cx, cy, 9, 0, Math.PI * 2)
        g.stroke()
      }
    if (letter) {
      g.font = '900 78px Georgia, serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.lineWidth = 6
      g.strokeStyle = '#6b4a0b'
      g.strokeText(letter, 64, 98)
      g.fillStyle = '#e8b62c'
      g.fillText(letter, 64, 98)
    }
  })
}

/** Painted kerb stones: alternating colours, one stripe per metre. */
export function kerbTexture(a: string, b: string) {
  return make(
    `kerb:${a}:${b}`,
    64,
    8,
    (g) => {
      g.fillStyle = a
      g.fillRect(0, 0, 32, 8)
      g.fillStyle = b
      g.fillRect(32, 0, 32, 8)
    },
    true,
  )
}

/** Red brick pavers for footpaths. */
export function paverTexture() {
  return make(
    'paver',
    64,
    64,
    (g) => {
      g.fillStyle = '#b4644c'
      g.fillRect(0, 0, 64, 64)
      g.strokeStyle = '#8f4a37'
      g.lineWidth = 2
      for (let y = 0; y < 64; y += 16) {
        g.beginPath()
        g.moveTo(0, y)
        g.lineTo(64, y)
        g.stroke()
        for (let x = (y / 16) % 2 ? 16 : 0; x < 64; x += 32) {
          g.beginPath()
          g.moveTo(x, y)
          g.lineTo(x, y + 16)
          g.stroke()
        }
      }
    },
    true,
  )
}

/** Clay roof tiles for the Kuteera pavilions. */
export function tileTexture() {
  return make(
    'tiles',
    64,
    64,
    (g) => {
      g.fillStyle = '#a4522f'
      g.fillRect(0, 0, 64, 64)
      for (let y = 0; y < 64; y += 8) {
        g.fillStyle = 'rgba(60,20,5,0.35)'
        g.fillRect(0, y + 6, 64, 2)
        g.fillStyle = 'rgba(255,190,150,0.15)'
        for (let x = 0; x < 64; x += 8) g.fillRect(x + 1, y, 3, 6)
      }
    },
    true,
  )
}

/** Grass mixed with red laterite soil and leaf litter, like the ground under campus trees. */
export function groundTexture(rx: number, ry: number) {
  const base = make(
    'ground',
    256,
    256,
    (g) => {
      g.fillStyle = '#7cb342'
      g.fillRect(0, 0, 256, 256)
      let seed = 11
      const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
      for (let i = 0; i < 90; i++) {
        const x = r() * 256
        const y = r() * 256
        const rad = 8 + r() * 34
        g.fillStyle = r() < 0.4 ? 'rgba(190,96,50,0.38)' : 'rgba(104,170,62,0.55)'
        for (const [ox, oy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) {
          g.beginPath()
          g.ellipse(x + ox, y + oy, rad, rad * (0.6 + r() * 0.5), r() * 3, 0, Math.PI * 2)
          g.fill()
        }
      }
      for (let i = 0; i < 1400; i++) {
        g.fillStyle = r() < 0.5 ? 'rgba(140,80,30,0.3)' : 'rgba(180,220,90,0.4)'
        g.fillRect(r() * 256, r() * 256, 2, 2)
      }
    },
    true,
  )
  const t = base.clone()
  t.repeat.set(rx, ry)
  t.needsUpdate = true
  return t
}

/** Curtain-wall glass: tinted panes with light mullions. One tile = one pane. */
export function curtainGlassTexture() {
  return make(
    'curtain',
    64,
    64,
    (g) => {
      const grad = g.createLinearGradient(0, 0, 64, 64)
      grad.addColorStop(0, '#2f7f99')
      grad.addColorStop(0.55, '#1b4f66')
      grad.addColorStop(1, '#3a9bb8')
      g.fillStyle = grad
      g.fillRect(0, 0, 64, 64)
      g.fillStyle = 'rgba(255,255,255,0.12)'
      g.beginPath()
      g.moveTo(8, 64)
      g.lineTo(30, 0)
      g.lineTo(42, 0)
      g.lineTo(20, 64)
      g.fill()
      g.fillStyle = '#d5dde1'
      g.fillRect(0, 0, 64, 3)
      g.fillRect(0, 0, 3, 64)
    },
    true,
  )
}

/** Polished black granite cladding tiles. */
export function graniteTexture() {
  return make(
    'granite',
    64,
    64,
    (g) => {
      g.fillStyle = '#1d2129'
      g.fillRect(0, 0, 64, 64)
      g.fillStyle = 'rgba(255,255,255,0.05)'
      for (let i = 0; i < 40; i++) g.fillRect((i * 37) % 64, (i * 23) % 64, 2, 1)
      g.fillStyle = '#3b414c'
      g.fillRect(0, 0, 64, 2)
      g.fillRect(0, 32, 64, 2)
      g.fillRect(0, 0, 2, 32)
      g.fillRect(32, 32, 2, 32)
    },
    true,
  )
}
