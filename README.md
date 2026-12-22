# Ember Coast Kart GP

[![make.fun competition](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![make.fun rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/bbrightpv/ember-coast-kart-gp/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![make.fun reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/bbrightpv/ember-coast-kart-gp/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

Entered in the make.fun bounty: https://make.fun/bounty/best-kart-racer-game-20261222-1600

A complete kart racer that plays offline in a desktop browser from its
own static files — no network request, no build step, no image or sound
assets. Every kart, palm, lighthouse and sunset is canvas vector art;
every sound is generated with WebAudio.

Race 3 laps of a sunset coastal circuit against 7 rival karts. Drift
through corners and release for a boost, grab the glowing item boxes,
and use what you get: Ember Boost, a homing Tide Orb, a Kelp Slick, a
Sun Charm shield, or the Storm Bell that slows everyone ahead. Items
are weighted by race position, so the back of the field gets the
comeback tools.

## Play

Open `game/index.html` in Chrome, or serve the folder:

```sh
npx serve game        # any static server works
```

- Drive: arrow keys / WASD, or hold the mouse to steer
- Drift: hold Shift or Space through a corner, release to boost
- Item: E, Enter, or click
- Pause: P · Sound: M
- Touch: on-screen pedals on coarse-pointer devices

## Layout

- `game/index.html` — page shell and touch controls
- `game/src/config.js` — constants, palette, kart roster
- `game/src/track.js` — the Ember Coast circuit and minimap outline
- `game/src/karts.js` — driving model and rival drivers
- `game/src/items.js` — item roulette and effects
- `game/src/render.js` — pseudo-3D road, scenery, karts, particles
- `game/src/hud.js` — HUD, standings, minimap, title and finish screens
- `game/src/input.js` — keyboard, mouse and touch
- `game/src/audio.js` — generated engine, jingles and music
- `game/src/main.js` — race director and screenshot staging
  (`?shot=grid|race|items|finish&seed=7`)
- `main.ts` — hands the entry in: copies `game/` and `screenshots/`
  to `/output` and writes `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — real renders of the game's own code

Local hand-in check (Node 22):

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed; see `LICENSE`.
