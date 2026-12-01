# Lumen Rush

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/c/best-arcade-game-20261201-2000) [![rank](https://make.fun/badge/best-arcade-game-20261201-2000/L200150013/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/c/best-arcade-game-20261201-2000) [![reward](https://make.fun/badge/best-arcade-game-20261201-2000/L200150013/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/c/best-arcade-game-20261201-2000)

A 2D arena shooter in plain canvas. You are the last lantern in a night arena,
and the shades keep coming: burn them with light, catch the embers they drop,
and chain the embers into a combo — every ember falls exactly where its shade
died, so the points are always standing next to the danger.

## How to play

- **Move:** WASD or the arrow keys
- **Aim:** the mouse
- **Fire:** hold click or hold Space
- **Start / restart:** click, Enter, or R
- **Pause:** P or Escape

## The rules

- **3 lives.** A shade that touches the lantern costs one life and breaks the
  combo. A short shield follows every hit.
- **Shades:** drifters drift toward you (50 points); darters telegraph a line
  and then lunge, from wave 3 (80 points); splitters take two hits and burst
  into two drifters, from wave 5 (120 points).
- **Embers:** every dead shade drops one. Catching one is worth 10 points
  times your combo; each ember caught within 3 seconds of the last raises
  the combo, up to x8.
- **Waves:** clear every shade in a wave for a bonus of 100 points times the
  wave number, then the next wave arrives, faster and fuller.
- **Game over** shows the final score, the wave reached, and the best combo.

## Structure

- `game/index.html` — one canvas, one module script
- `game/src/config.js` — every tunable number and colour
- `game/src/random.js` — the seeded generator (same seed, same game)
- `game/src/input.js` — keyboard and mouse as one control per frame
- `game/src/world.js` — the rules and state, no drawing, no browser
- `game/src/render.js` — all the 2D canvas drawing, including the HUD
- `game/src/shots.js` — the three screenshot scenes and the autopilot
- `game/src/audio.js` — synthesized Web Audio blips, no audio files
- `game/src/main.js` — boot, the frame loop, `?shot=` scenes, `?bot=1`
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes
  `dossier.json` with the kit's vendored library

## Running it

Serve `game/` from any static server and open it in a desktop browser, for
example with the kit's server from the repository root:

```
node serve.ts
```

then open `http://localhost:8080`. The game needs nothing from the network:
everything it loads is a file under `game/`.

## Reproducible scenes

- `?shot=start&seed=1` — the title screen over a drifting arena
- `?shot=play&seed=1` — mid-game, autopilot playing
- `?shot=end&seed=1` — game over after a sloppy autopilot run
- `?bot=1&seed=7` — the autopilot plays a whole game and writes the result
  (score, wave, best combo) into the page title
- Every scene above is deterministic: the same seed always stages the same
  frame, because every shade, ember, and spawn comes from the seeded generator
  in `game/src/random.js`, never from `Math.random`.
