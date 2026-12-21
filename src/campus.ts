// ─────────────────────────────────────────────────────────────
// BMSIT&M campus layout.
//
// Everything here is in PIXELS measured on a Google Maps satellite
// screenshot of the campus (north up, ~974 × 741 px, where 1 px ≈ 0.4 m).
// Take your own screenshot at the same zoom, hover a spot in any image
// editor to read its (x, y) pixel position, and edit the numbers below.
// `toWorld()` converts pixels → metres for the 3D scene.
//
// Heights are in metres.
// ─────────────────────────────────────────────────────────────

export type P = [number, number]

/** metres per pixel on the reference screenshot */
export const SCALE = 0.4
/** pixel that becomes the world origin (roughly the middle of campus) */
export const ORIGIN: P = [480, 400]

export const toWorld = ([x, y]: P): P => [(x - ORIGIN[0]) * SCALE, (y - ORIGIN[1]) * SCALE]
export const toMetres = (px: number) => px * SCALE

// ── Buildings ───────────────────────────────────────────────

export type BoxPart = {
  kind: 'box'
  /** centre in px */
  at: P
  /** [width, depth] in px */
  size: P
  height: number
  /** rotation in degrees (clockwise on the map) */
  rot?: number
}

export type ArcPart = {
  kind: 'arc'
  /** centre of the circle the building curves around, in px */
  center: P
  rInner: number
  rOuter: number
  /** start/end angle in degrees, measured on the map: 0 = east, 90 = south */
  from: number
  to: number
  height: number
}

export type Building = {
  id: string
  name: string
  color: string
  roof: string
  parts: (BoxPart | ArcPart)[]
  /** where the floating name label sits, in px */
  label: P
  /** colourful parapet band along the roof edge */
  accent?: string
  /** pyramid skylight on the roof (B.S. Narayan Block) */
  skylight?: P
}

export const BUILDINGS: Building[] = [
  {
    id: 'hostel',
    accent: '#e67e22',
    name: 'Boys Hostel',
    color: '#f2efe6',
    roof: '#c9c6bd',
    parts: [
      { kind: 'box', at: [-78, 160], size: [100, 150], height: 18 },
      { kind: 'box', at: [-90, 320], size: [80, 100], height: 15 },
    ],
    label: [-78, 160],
  },
  {
    id: 'lab',
    accent: '#ff7f50',
    name: 'Lab Block',
    color: '#f2f1ec',
    roof: '#c9c6bd',
    parts: [{ kind: 'arc', center: [395, 360], rInner: 180, rOuter: 236, from: -126, to: -48, height: 21 }],
    label: [395, 150],
  },
  {
    id: 'bsn',
    accent: '#3867d6',
    name: 'B.S. Narayan Block',
    color: '#f2f1ec',
    roof: '#c9c6bd',
    parts: [
      { kind: 'box', at: [372, 312], size: [128, 118], height: 25 },
      { kind: 'box', at: [300, 330], size: [18, 40], height: 12 },
    ],
    label: [372, 312],
    skylight: [362, 330],
  },
  {
    id: 'ece',
    accent: '#20bf6b',
    name: 'Department of ECE',
    color: '#f2f1ec',
    roof: '#c9c6bd',
    parts: [{ kind: 'box', at: [160, 375], size: [110, 92], height: 18 }],
    label: [160, 375],
  },
  {
    id: 'amphi',
    accent: '#a55eea',
    name: 'Amphitheatre',
    color: '#f2f1ec',
    roof: '#c9c6bd',
    parts: [{ kind: 'box', at: [150, 452], size: [140, 56], height: 10 }],
    label: [150, 452],
  },
  {
    id: 'south',
    accent: '#fa8231',
    name: 'Academic Block',
    color: '#f2f1ec',
    roof: '#c9c6bd',
    parts: [{ kind: 'box', at: [162, 530], size: [145, 96], height: 18 }],
    label: [162, 530],
  },
  {
    id: 'library',
    accent: '#0fb9b1',
    name: 'BMSSA Library',
    color: '#f2f1ec',
    roof: '#c9c6bd',
    parts: [{ kind: 'arc', center: [420, 520], rInner: 148, rOuter: 195, from: 97, to: 158, height: 14 }],
    label: [320, 665],
  },
  {
    id: 'arch',
    accent: '#eb3b5a',
    name: 'BMS School of Architecture',
    color: '#f2f1ec',
    roof: '#7fae79',
    parts: [{ kind: 'box', at: [455, 695], size: [90, 58], height: 8 }],
    label: [455, 695],
  },
]

/** Plain blocks outside campus, across the main road (no labels). */
export const TOWN: BoxPart[] = [
  { kind: 'box', at: [895, 40], size: [40, 70], height: 12, rot: 17 },
  { kind: 'box', at: [870, 135], size: [85, 40], height: 10, rot: 17 },
  { kind: 'box', at: [905, 200], size: [85, 60], height: 14, rot: 17 },
  { kind: 'box', at: [930, 300], size: [50, 40], height: 7, rot: 17 },
  { kind: 'box', at: [950, 400], size: [45, 50], height: 9, rot: 17 },
]

// ── Grounds, courts and parking ─────────────────────────────

export type Field = {
  id: string
  shape: 'rect' | 'ellipse'
  at: P
  size: P
  rot?: number
  color: string
  lines?: 'basketball' | 'mudvolley' | 'cricket'
}

export const FIELDS: Field[] = [
  { id: 'ground', shape: 'ellipse', at: [205, 172], size: [150, 262], rot: 8, color: '#d9915a', lines: 'cricket' },
  { id: 'parking', shape: 'ellipse', at: [612, 250], size: [150, 100], rot: -25, color: '#6b6e73' },
  { id: 'basketball', shape: 'rect', at: [630, 562], size: [50, 76], color: '#8f8a84', lines: 'basketball' },
  { id: 'volleyball', shape: 'rect', at: [697, 568], size: [70, 76], color: '#c4744a', lines: 'mudvolley' },
]

// ── Roads & paths (polylines in px, width in metres) ────────

export type Road = { points: P[]; width: number; surface: 'asphalt' | 'dirt' | 'paver' }

export const MAIN_ROAD: Road = { points: [[690, -40], [975, 780]], width: 20, surface: 'asphalt' }

export const ROADS: Road[] = [
  // wide apron in front of the main gate
  { points: [[805, 293], [738, 297]], width: 22, surface: 'asphalt' },
  // gate 1 → into campus
  { points: [[740, 297], [700, 300], [640, 322], [560, 340], [470, 382]], width: 8, surface: 'asphalt' },
  // into the parking lot
  { points: [[640, 322], [622, 285]], width: 7, surface: 'asphalt' },
  // up to the Lab Block's east end
  { points: [[560, 340], [522, 256]], width: 6, surface: 'asphalt' },
  // south of B.S. Narayan, then north to the sports ground
  { points: [[470, 382], [290, 386], [270, 255]], width: 6, surface: 'asphalt' },
  // down to the long road
  { points: [[470, 382], [452, 440]], width: 7, surface: 'asphalt' },
  // the long road lined with two-wheelers → gate 2
  { points: [[245, 442], [450, 440], [790, 432], [845, 436]], width: 15, surface: 'asphalt' },
  // to the ECE block
  { points: [[245, 442], [242, 398]], width: 6, surface: 'asphalt' },
  // to the library courtyard
  { points: [[420, 440], [395, 575]], width: 5, surface: 'paver' },
  // south past the volleyball court to Architecture
  { points: [[600, 436], [600, 612], [478, 642]], width: 6, surface: 'asphalt' },
  // red paved walkway to Kuteera (kept last: see WALK_ROADS indexes)
  { points: [[775, 434], [782, 560]], width: 4, surface: 'paver' },
  // red paved walkway to the B.S. Narayan Block entrance
  { points: [[446, 314], [470, 330], [506, 361]], width: 4, surface: 'paver' },
  // outer road: parking → round the Lab Block → north of the sports ground → Boys Hostel → Academic Block
  {
    points: [
      [582, 226],
      [590, 160],
      [488, 104],
      [395, 90],
      [300, 66],
      [222, 24],
      [120, 22],
      [40, 58],
      [8, 120],
      [14, 300],
      [40, 420],
      [48, 530],
      [92, 530],
    ],
    width: 8,
    surface: 'asphalt',
  },
]

// ── Compound wall along Doddaballapura Main Road, with two gates ──

export const WALL: { from: P; to: P; gates: { y: number; width: number; name: string }[] } = {
  from: [665, -20],
  to: [890, 760],
  gates: [
    { y: 295, width: 21, name: 'BMSIT&M' },
    { y: 433, width: 12, name: 'Gate 2' },
  ],
}

/** x (px) of the wall line at a given y (px) */
export function wallXAt(y: number) {
  const [x1, y1] = WALL.from
  const [x2, y2] = WALL.to
  return x1 + ((y - y1) / (y2 - y1)) * (x2 - x1)
}

/** unit vector along the wall, and the inward normal (pointing into campus), in world axes */
const wdx = WALL.to[0] - WALL.from[0]
const wdy = WALL.to[1] - WALL.from[1]
const wlen = Math.hypot(wdx, wdy)
export const WALL_DIR: P = [wdx / wlen, wdy / wlen]
export const WALL_INWARD: P = [-wdy / wlen, wdx / wlen]

// ── Start: on the main road, just outside gate 1, facing in ──

const gate1 = toWorld([wallXAt(WALL.gates[0].y), WALL.gates[0].y])
const spawn = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('spawn') : null

/** Debug: ?spawn=x,y,deg starts the ride at map pixel (x, y), heading deg (0 = east, 90 = south). */
export const START: { pos: P; heading: number } = spawn
  ? (() => {
      const [x, y, deg = 0] = spawn.split(',').map(Number)
      const a = (deg * Math.PI) / 180
      return { pos: toWorld([x, y]), heading: Math.atan2(Math.cos(a), Math.sin(a)) }
    })()
  : {
      pos: [gate1[0] - WALL_INWARD[0] * 16 + WALL_DIR[0] * 5, gate1[1] - WALL_INWARD[1] * 16 + WALL_DIR[1] * 5],
      heading: Math.atan2(WALL_INWARD[0], WALL_INWARD[1]),
    }

// ── Landmarks: glowing rings you ride into ──────────────────

export type Landmark = { id: string; name: string; info: string; marker: P; emoji: string; color: string }

export const LANDMARKS: Landmark[] = [
  {
    id: 'hostel',
    emoji: '🛏️',
    color: '#e67e22',
    name: 'Boys Hostel',
    info: 'Home for hostel students, at the far end of the outer road past the sports ground.',
    marker: [12, 205],
  },
  {
    id: 'gate',
    emoji: '🏛️',
    color: '#ff6b6b',
    name: 'Main Gate',
    info: 'Welcome to BMS Institute of Technology & Management, right on Doddaballapura Main Road.',
    marker: [728, 297],
  },
  {
    id: 'parking',
    emoji: '🚗',
    color: '#feca57',
    name: 'Parking',
    info: 'Find a spot before the 9 AM rush, or good luck.',
    marker: [628, 300],
  },
  {
    id: 'lab',
    emoji: '🔬',
    color: '#48dbfb',
    name: 'Lab Block',
    info: 'The long curved block of labs. Motor Heads, the college motorsport team, works out of here too.',
    marker: [522, 262],
  },
  {
    id: 'bsn',
    emoji: '🏢',
    color: '#ff9ff3',
    name: 'B.S. Narayan Block',
    info: 'The big block with the pyramid skylight on top. Classrooms, offices and the NCC office.',
    marker: [452, 372],
  },
  {
    id: 'ground',
    emoji: '🏏',
    color: '#1dd1a1',
    name: 'BMSIT Sports Ground',
    info: 'Cricket in the evenings, football on weekends, and every fest crowd.',
    marker: [274, 262],
  },
  {
    id: 'ece',
    emoji: '📡',
    color: '#54a0ff',
    name: 'Department of ECE',
    info: 'Labs full of oscilloscopes, breadboards and the smell of solder.',
    marker: [243, 405],
  },
  {
    id: 'amphi',
    emoji: '🎭',
    color: '#5f27cd',
    name: 'Amphitheatre',
    info: 'Open-air stage for cultural fests, talks and performances.',
    marker: [262, 448],
  },
  {
    id: 'library',
    emoji: '📚',
    color: '#00d2d3',
    name: 'BMSSA Library',
    info: 'The curved library building. Quiet floors and last-minute exam prep.',
    marker: [396, 570],
  },
  {
    id: 'basketball',
    emoji: '🏀',
    color: '#ff9f43',
    name: 'Basketball Court',
    info: 'Pick-up games between classes, and the loudest crowd during fests.',
    marker: [600, 560],
  },
  {
    id: 'volleyball',
    emoji: '🏐',
    color: '#f368e0',
    name: 'Volleyball Ground',
    info: 'Just red mud, two poles and a net. Evening matches go on until it gets dark.',
    marker: [742, 560],
  },
  {
    id: 'arch',
    emoji: '📐',
    color: '#10ac84',
    name: 'BMS School of Architecture',
    info: 'Our neighbours on the same BMS campus.',
    marker: [488, 640],
  },
  {
    id: 'canteen',
    emoji: '🍛',
    color: '#ee5253',
    name: 'Kuteera Canteen',
    info: 'Chai, snacks and the best conversations on campus. End of the ride!',
    marker: [782, 555],
  },
]

/** playable area in world metres: [minX, maxX, minZ, maxZ] */
export const BOUNDS = (() => {
  const [x0, z0] = toWorld([-200, -40])
  const [x1, z1] = toWorld([985, 745])
  return [x0, x1, z0, z1] as const
})()

// ── Street details (from photos of the campus) ──────────────

/** Kuteera: open pavilions with tiled roofs, plus the kitchen block */
export const CANTEEN = { at: [808, 572] as P, rot: 17 }

/** Two-wheeler parking along the long road: x-ranges (px) and side (-1 north, 1 south) */
export const BIKE_ROWS: { from: number; to: number; side: 1 | -1 }[] = [
  { from: 478, to: 584, side: -1 },
  { from: 618, to: 760, side: -1 },
  { from: 478, to: 584, side: 1 },
  { from: 618, to: 760, side: 1 },
]

/** The yellow college bus, parked by the entrance road */
export const BUS = { at: [676, 292] as P, faceTo: [644, 304] as P }

export type Sign = { kind: 'hostel' | 'directory'; at: P; faceTo: P }
export const SIGNS: Sign[] = [
  { kind: 'hostel', at: [566, 330], faceTo: [600, 330] },
  { kind: 'directory', at: [470, 415], faceTo: [490, 440] },
]

export const BENCHES: { at: P; faceTo: P }[] = [
  { at: [548, 330], faceTo: [550, 345] },
  { at: [520, 424], faceTo: [520, 440] },
  { at: [655, 422], faceTo: [655, 440] },
  { at: [760, 548], faceTo: [782, 548] },
]

/** Roads (index into ROADS) that get double-arm street lamps along both edges */
export const LAMP_ROADS = [1, 3, 4, 6, 9, 12]

// ── People ──────────────────────────────────────────────────

/** Groups of students hanging out (px position, how many) */
export const PEOPLE_GROUPS: { at: P; count: number }[] = [
  { at: [722, 280], count: 3 }, // inside the main gate
  { at: [652, 270], count: 3 }, // parking
  { at: [540, 276], count: 5 }, // Lab Block
  { at: [462, 352], count: 4 }, // B.S. Narayan
  { at: [290, 236], count: 4 }, // sports ground edge
  { at: [228, 426], count: 4 }, // ECE
  { at: [272, 466], count: 6 }, // Amphitheatre
  { at: [548, 470], count: 4 }, // by the two-wheeler parking
  { at: [372, 594], count: 4 }, // library courtyard
  { at: [612, 592], count: 3 }, // basketball spectators
  { at: [500, 656], count: 3 }, // Architecture
  { at: [760, 536], count: 3 }, // Kuteera path
  { at: [-20, 250], count: 5 }, // outside the Boys Hostel
  { at: [-25, 120], count: 3 },
]

/** Roads (index into ROADS) whose footpaths get walking students */
export const WALK_ROADS = [1, 3, 4, 5, 6, 7, 9, 12]

/** Jogging loop just inside the sports ground (world metres) */
export const RUN_LOOP = (() => {
  const f = FIELDS.find((x) => x.id === 'ground')!
  const [cx, cz] = toWorld(f.at)
  return { cx, cz, a: toMetres(f.size[0]) / 2 - 4, b: toMetres(f.size[1]) / 2 - 4, rot: -((f.rot ?? 0) * Math.PI) / 180 }
})()

/** B.S. Narayan Block main entrance: point on the building face (px) and the direction it faces (deg, 0 = east) */
export const BSN_ENTRANCE = { at: [436, 314] as P, faceDeg: 0 }

/** The tree belt between the Lab Block and B.S. Narayan Block (px rectangle) gets extra trees */
export const TREE_BELT = { from: [300, 188] as P, to: [520, 250] as P }
