// ─────────────────────────────────────────────────────────────
// Campus layout. Edit this file to match the real BMSIT&M campus.
//
// Coordinates are in metres on the ground plane:
//   x → left (-) / right (+)
//   z → towards the gate (+) / deeper into campus (-)
// The rider starts at the main gate (z ≈ 70) facing into campus.
//
// TIP: open the campus in Google Maps satellite view, trace the
// building footprints, and copy approximate positions/sizes here.
// ─────────────────────────────────────────────────────────────

export type Building = {
  id: string
  name: string
  info: string
  /** centre of the footprint [x, z] */
  pos: [number, number]
  /** [width (x), height, depth (z)] */
  size: [number, number, number]
  color: string
  /** where the glowing landmark ring sits [x, z] (usually by the road) */
  marker: [number, number]
}

export const START: { pos: [number, number]; heading: number } = {
  pos: [0, 76],
  heading: Math.PI, // facing -z, into campus
}

export const GATE = { z: 68, width: 14 }

export const BUILDINGS: Building[] = [
  {
    id: 'admin',
    name: 'Admin Block',
    info: 'Where every admission story begins: fees, ID cards and the principal’s office.',
    pos: [-24, 42],
    size: [22, 14, 14],
    color: '#d9c7a7',
    marker: [-9, 42],
  },
  {
    id: 'library',
    name: 'Central Library',
    info: 'Quiet floors, last-minute exam prep and that one corner seat everyone wants.',
    pos: [24, 42],
    size: [20, 11, 16],
    color: '#c9b08a',
    marker: [9, 42],
  },
  {
    id: 'cse',
    name: 'CSE Block',
    info: 'Labs that never sleep during hackathon season.',
    pos: [-26, 6],
    size: [24, 18, 16],
    color: '#b8c4d6',
    marker: [-9, 6],
  },
  {
    id: 'ece',
    name: 'ECE Block',
    info: 'Oscilloscopes, breadboards and the smell of solder.',
    pos: [26, 6],
    size: [24, 16, 16],
    color: '#c4b8d6',
    marker: [9, 6],
  },
  {
    id: 'eee',
    name: 'EEE Block',
    info: 'Machines lab, power systems, and plenty of viva nerves.',
    pos: [-26, -30],
    size: [22, 15, 16],
    color: '#d6c2b8',
    marker: [-9, -30],
  },
  {
    id: 'mech',
    name: 'Mechanical Block',
    info: 'Workshops, lathes and the loudest lab on campus.',
    pos: [26, -30],
    size: [22, 13, 18],
    color: '#b8d6c4',
    marker: [9, -30],
  },
  {
    id: 'canteen',
    name: 'Canteen',
    info: 'Chai, samosas and the best conversations between classes. End of the ride!',
    pos: [-22, -64],
    size: [18, 6, 12],
    color: '#e8b27a',
    marker: [-9, -64],
  },
]

export const SPORTS_GROUND = {
  id: 'ground',
  name: 'Sports Ground',
  info: 'Cricket, football and fest-night crowds.',
  pos: [30, -66] as [number, number],
  size: [34, 24] as [number, number],
  marker: [9, -64] as [number, number],
}

/** Roads as flat rectangles: [centerX, centerZ, width(x), depth(z)] */
export const ROADS: [number, number, number, number][] = [
  [0, 0, 10, 160], // main spine road from the gate
  [0, 24, 80, 7], // cross roads
  [0, -12, 80, 7],
  [0, -48, 80, 7],
]

/** Size of the playable area (half-extent in metres) */
export const WORLD_HALF = 80

export type Landmark = { id: string; name: string; info: string; marker: [number, number] }

export const LANDMARKS: Landmark[] = [
  ...BUILDINGS.map(({ id, name, info, marker }) => ({ id, name, info, marker })),
  { id: SPORTS_GROUND.id, name: SPORTS_GROUND.name, info: SPORTS_GROUND.info, marker: SPORTS_GROUND.marker },
]
