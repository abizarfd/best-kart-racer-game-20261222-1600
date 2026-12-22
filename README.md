# SENJA KART GP — Sari vs Bimo, Rani, Dimas, Laras, Yoga, Tari & Fajar: 2 Circuits (Pantai Senja Sunset Beach, Pasar Malam Lantern Night Market), 8-Kart Grid, 3 Laps, 15 Item Boxes, Sambal Boost / Es Teh Shield / Petasan / Pisang Peel, Drift-Charge Boost, Live Standings, Minimap & Podium

A complete, original kart racer that plays offline in a desktop browser
from static files. You are **Sari**, racing seven named rivals over three
laps. Cross the checkered finish first to lift the Senja Cup.

## Play

Serve `game/` with any static HTTP server and open `game/index.html`:

- **Drive:** W A S D or arrow keys
- **Drift:** hold SHIFT through a corner, release for a boost
- **Item:** SPACE or mouse click
- **Pause** P · **Reset to track** R · **Mute** M · **Menu** ESC
- Pick the circuit (keys 1/2 or click) and difficulty
  (Chill / Spicy / Sambal Hot) on the menu, then START RACE.

## What's in the race

- Two hand-shaped circuits sampled from Catmull-Rom control points:
  a sunset beach loop with palms, umbrellas, a grandstand and the sea,
  and a night-market loop with lantern posts and market stalls.
- Eight karts on a starting grid, countdown, lap counter with best-lap
  timing, live position (P1–P8), full standings, wrong-way and
  off-track warnings, and a minimap with every rival.
- Fifteen item boxes per circuit. Items are weighted by position:
  leaders draw defensive Pisang Peels and Es Teh Shields, the back of
  the pack draws Sambal Boosts and Petasan fireworks that stun the
  kart ahead. Shields block one hit.
- AI rivals with individual skill, preferred racing lines, item use,
  kart-to-kart contact and mild rubber-banding, so the pack stays
  honest but beatable. Finishers keep driving; the podium lists every
  driver and time.
- Synthesized WebAudio engine, countdown, item and fanfare sounds.
  No network requests, no external assets, no build step.

## Layout

- `game/index.html` — page shell
- `game/src/track.js` — circuit geometry and checkpoints
- `game/src/race.js` — simulation: karts, AI, items, laps, standings
- `game/src/render.js` — all drawing: world, HUD, menu, podium
- `game/src/audio.js` — WebAudio synth
- `game/src/main.js` — input, camera, loop, screenshot states
- `main.ts` — hand-in: copies `game/` + `screenshots/`, writes the dossier
- `screenshots/` — four real renders (`?shot=cover|play|items|finish`)
