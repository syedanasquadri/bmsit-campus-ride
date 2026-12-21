# Ride through BMSIT&M 🚲

A small 3D browser game: ride a bicycle through the BMS Institute of Technology & Management campus, from the main gate past every block to the canteen. Works on desktop and phones.

**Play:** https://syedanasquadri.github.io/bmsit-campus-ride/

## Controls

| Desktop | Phone |
| --- | --- |
| `W` / `↑` pedal, `S` / `↓` brake | On-screen joystick: push up to pedal |
| `A` `D` / `←` `→` steer | Push sideways to steer |

Ride into a glowing ring to learn about that spot. Visit all of them to complete the tour.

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
    Landmarks.tsx        ← glowing rings + proximity detection
    Hud.tsx              ← start screen, info cards, speedometer
    Joystick.tsx         ← touch joystick for phones
```

## Making it match the real campus

The current layout is a **placeholder**. To make it accurate:

1. Open the campus in Google Maps satellite view.
2. Measure building positions and sizes in metres (right-click → *Measure distance*).
3. Update `BUILDINGS`, `ROADS` and `SPORTS_GROUND` in `src/campus.ts`.
4. Later: replace the boxes with low-poly Blender models (`.glb`) loaded with drei's `useGLTF`.

## Run locally

```bash
npm install
npm run dev
```
