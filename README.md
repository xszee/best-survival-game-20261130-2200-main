# Emberwild: Warden of the Vale

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/xszee/best-survival-game-20261130-2200-main/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/xszee/best-survival-game-20261130-2200-main/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A top-down 2D survival game for the [make.fun best-survival-game bounty](https://make.fun/bounty/best-survival-game-20261130-2200). You are the Warden of a small vale, lantern in hand. Gather by day, craft by the fire, and survive the Gloomhounds by night.

## How to play

- **Move** — WASD / arrow keys. **Dodge-roll** — Space.
- **Chop, mine, pick** — click a tree, rock, berry bush, flint shard or moonpetal.
- **Gather** — E picks up what is in reach. **Use food** — Q eats the selected hotbar item.
- **Craft** — C opens the crafting menu, 1–5 crafts. **Roast berries** — F near a campfire.
- **Hotbar** — 1–8 selects a slot.

## Survive the cycle

- **Day (3 min):** chop wood, mine stone, pick berries and flint. The sun is safe; the vale is generous.
- **Craft:** a Wooden Axe (chop faster), a Torch (wide light), a Campfire (light, warmth, cooking, safety), Wooden Spikes (wound hounds), a Lean-to Shelter (rest and mend at night). Wood is the one resource every recipe wants — choose.
- **Night (90 s):** Gloomhounds hunt. They circle the light and strike when it thins. Moonpetals bloom only at night: a healing reward for daring the dark.
- **Hunger** always falls. Berries feed a little; roast them at a campfire for much more. An empty belly eats your health.
- **Rain** comes and goes; fireflies drift after dark.

Die and the vale keeps your tally: days survived, resources gathered, hounds driven off. Press R to wander again.

## Play it

Serve `game/` locally and open it in a desktop browser (no network needed):

```sh
node serve.ts
# http://localhost:8080
```

Screenshots are staged deterministically from the game itself:

- `?shot=start&seed=1` — title over the morning meadow
- `?shot=play&seed=1` — felling a tree in daylight
- `?shot=night&seed=1` — campfire, torch and Gloomhounds at the light's edge
- `?shot=build&seed=1` — dawn of day two: campfire, spikes and shelter

## Build

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library. Two runs produce byte-identical output.

## Layout

- `game/index.html` — the page: a fullscreen canvas and the module entrypoint.
- `game/src/config.js` — every tuning number: cycle lengths, costs, radii.
- `game/src/random.js` — the seeded RNG the whole vale runs on.
- `game/src/world.js` — terrain, resources, the day/night clock, weather.
- `game/src/player.js` — movement, dodge, hunger, gathering, eating.
- `game/src/enemies.js` — Gloomhound AI: chase, circle the light, flee at dawn.
- `game/src/crafting.js` — recipes and their trade-offs.
- `game/src/inventory.js` — the eight-slot pack and hotbar.
- `game/src/input.js` — keyboard and mouse.
- `game/src/render.js` — procedural canvas art, night lighting, HUD.
- `game/src/audio.js` — original synthesized sound (WebAudio, no audio files).
- `game/src/shots.js` — the deterministic screenshot autopilot.
- `game/src/main.js` — the game loop and `?shot=` handling.
- `main.ts` — the entrypoint program. `vendor/makefun-game.ts` — the kit's library, unchanged.

All art, names and sounds are original. No images, fonts or audio are loaded from anywhere: the game runs fully offline.
