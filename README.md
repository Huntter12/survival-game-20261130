# Lanternfall: Warden of the Ember Vale

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Huntter12/survival-game-20261130/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Huntter12/survival-game-20261130/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A top-down 2D survival game for the make.fun campaign
[best-survival-game-20261130-2200](https://make.fun/bounty/best-survival-game-20261130-2200).
You are the Warden of an ash vale: gather wood, stone, ember-shards, berries
and fiber by day, craft torches, campfires,
lantern posts, spike walls, cooked meals and bandages — and keep the lanterns
lit, because at night the Gloomwisps come out of the dark and they hate the
light. Survive until dawn. Raise 2 lanterns.

Original procedural canvas art (ember-purple-moss-green palette), original
WebAudio sound effects, no external assets, no network requests.

## How to run

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Or open `game/index.html` directly in desktop Chrome (ES modules need to be
served over HTTP, so use the server above or any static server). Node 22+ is
required for `main.ts` (the make.fun dossier builder).

## Controls

- **WASD / arrows** — move
- **Mouse click** — gather, chop, mine, or swing at a creature
- **E** — interact with the nearest node
- **Space** — short dash (cooldown)
- **C** — crafting menu (click a recipe or press 1–6)
- **1–5** — hotbar: torch (toggle light), berries, cooked meal, bandage, meat
- **P / Esc** — pause · **M** — mute

## How it plays

- **Day (90 s):** chop pines for wood, mine rocks for stone, pick berries and
  embergrass, harvest ember vents. A Cinder Boar sometimes wanders in — hunt
  it for meat, or keep your distance.
- **Dusk:** light falls. Get back inside your lantern light.
- **Night (60 s):** Gloomwisps spawn from the dark. They will not enter
  lantern, campfire or torch light — they circle the edge waiting for a flame
  to die. Swing your torch to knock them back; a wisp slain drops an ember.
- **Survival:** hunger drains constantly. Eat berries or cooked meals (cook
  berries at a lit campfire). Rest near a lit campfire while fed to mend
  health. Starving drains health.
- **Crafting:** torch (2 wood + 1 fiber), campfire (3 stone + 3 wood), lantern
  post (2 wood + 2 ember), spike wall (3 wood + 2 stone), cooked meal
  (3 berries, needs a lit campfire nearby), bandage (2 fiber + 1 berry).

## Screenshots

Staged deterministically with `?shot=<name>&seed=1`:

- `1-dusk.jpg` — dusk cover: lantern lit, campfire burning, wisps at the treeline
- `2-day.jpg` — daytime gathering
- `3-night.jpg` — night combat in the dark
- `4-craft.jpg` — crafting menu open with a stocked inventory

## Source layout

```
game/src/config.js     tunables: cycle, speeds, costs, palette
game/src/random.js     seeded RNG (mulberry32)
game/src/world.js      state, generation, time, hunger, gathering, combat
game/src/player.js     movement, dash, collision
game/src/creatures.js  Gloomwisp and Cinder Boar behaviour
game/src/crafting.js   recipes, crafting, using items
game/src/render.js     canvas painting: world, light, sky, particles
game/src/hud.js        hearts, hunger, day dial, hotbar, craft menu
game/src/audio.js      original WebAudio bleeps
game/src/input.js      keyboard + mouse
game/src/shots.js      ?shot= staging scenes (deterministic autopilot)
game/src/main.js       boot, fixed-step loop, screens
```

## License

MIT — see `LICENSE`.
