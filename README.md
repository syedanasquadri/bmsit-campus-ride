# Ride through BMSIT&M 🚲

A small 3D browser game: ride a bicycle through the BMS Institute of Technology & Management campus, from the main gate past every block to the canteen. Works on desktop and phones.

**Play:** https://syedanasquadri.github.io/bmsit-campus-ride/

## Controls

| Desktop | Phone |
| --- | --- |
| `W` / `↑` pedal, `S` / `↓` brake | On-screen joystick: push up to pedal |
| `A` `D` / `←` `→` steer | Push sideways to steer |
| `Shift` boost | Hold ⚡ to boost |
| `C` change camera (chase, high, top, first person) | Tap 🎥 |

Start outside the main gate on Doddaballapura Main Road. Ride into a glowing ring to learn about that spot. Visit all of them to complete the tour.

## Tech

- [React Three Fiber](https://r3f.docs.pmnd.rs/) (Three.js in React) + [drei](https://github.com/pmndrs/drei)
- [Rapier](https://rapier.rs/) physics via `@react-three/rapier`
- Vite + TypeScript, deployed to GitHub Pages with GitHub Actions

## Project structure

```
src/
  campus.ts              ← campus layout: buildings, roads, landmarks (edit this!)
  store.ts               ← input + game state
  components/
    Bike.tsx             ← bike + rider model, riding physics, chase camera
    Campus.tsx           ← ground, roads, gate, buildings, sports ground, trees
    Details.tsx          ← main gate, kerbs, bus, two-wheelers, signs, Kuteera, lamps, buntings
    People.tsx           ← students walking, chatting, eating and playing
    Cars.tsx             ← parked cars and main-road traffic
    Minimap.tsx          ← round minimap drawn from campus.ts
    Landmarks.tsx        ← glowing rings + proximity detection
    Hud.tsx              ← start screen, info cards, speedometer
    Joystick.tsx         ← touch joystick for phones
```

## Editing the campus layout

The layout in `src/campus.ts` was traced from a Google Maps satellite screenshot: every position is a **pixel** on that screenshot (north up, 1 px ≈ 0.4 m). To move a building, change its pixel numbers.

- Buildings can be boxes or curved arcs (the Lab Block and BMSSA Library are arcs).
- Roads are polylines of pixel points with a width in metres.
- Open the game with **`?top`** at the end of the URL to see the whole map from above and compare it with the satellite view.
- Open it with **`?spawn=x,y,deg`** to start riding at any map pixel (deg: 0 = east, 90 = south), e.g. `?spawn=780,520,95` starts at Kuteera.

Street details (gate, kerbs, bus, parked two-wheelers, signboards, benches, Kuteera pavilions) are in `src/components/Details.tsx`, modelled on photos of the campus.

## Run locally

```bash
npm install
npm run dev
```
