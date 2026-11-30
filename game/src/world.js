// Emberwild — the vale itself: terrain, resources, the day/night clock and
// the weather. Everything here is a pure function of the seed, so a fresh
// world with seed 1 is the same world on every machine and every run.

import {
  TILE,
  WORLD_W,
  WORLD_H,
  WORLD_PX_W,
  WORLD_PX_H,
  DAY_SECONDS,
  NIGHT_SECONDS,
  CYCLE_SECONDS,
} from './config.js';
import { makeRng } from './random.js';

// Tile kinds. Meadow is walkable, forest floor is walkable, pond blocks
// movement (and sparkles), rock blocks movement.
export const TILES = {
  MEADOW: 0,
  FOREST: 1,
  POND: 2,
  ROCK: 3,
};

export function isSolidTile(tile) {
  return tile === TILES.POND || tile === TILES.ROCK;
}

// Resource kinds found in the vale.
export const RESOURCE_KINDS = ['tree', 'rock', 'bush', 'flint', 'moonpetal'];

export function createWorld(seed) {
  const rng = makeRng(seed);
  const tiles = new Uint8Array(WORLD_W * WORLD_H);
  const moisture = new Float32Array(WORLD_W * WORLD_H);

  // Rolling moisture field: a few soft blobs decide where forest and ponds grow.
  const blobs = [];
  for (let i = 0; i < 9; i++) {
    blobs.push({ x: rng.range(0, WORLD_W), y: rng.range(0, WORLD_H), r: rng.range(7, 15), v: rng.range(0.5, 1) });
  }
  for (let y = 0; y < WORLD_H; y++) {
    for (let x = 0; x < WORLD_W; x++) {
      let m = 0.25;
      for (const b of blobs) {
        const dx = x - b.x;
        const dy = y - b.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < b.r * b.r) m += b.v * (1 - d2 / (b.r * b.r));
      }
      moisture[y * WORLD_W + x] = m;
    }
  }

  // A pond in the south-west, a second smaller one north-east, both placed by
  // the seed so the layout changes but the vale always has water.
  const ponds = [
    { x: WORLD_W * 0.24 + rng.range(-3, 3), y: WORLD_H * 0.72 + rng.range(-3, 3), r: rng.range(5, 7) },
    { x: WORLD_W * 0.74 + rng.range(-3, 3), y: WORLD_H * 0.28 + rng.range(-3, 3), r: rng.range(3.5, 5) },
  ];
  for (let y = 0; y < WORLD_H; y++) {
    for (let x = 0; x < WORLD_W; x++) {
      const i = y * WORLD_W + x;
      let tile = moisture[i] > 0.62 ? TILES.FOREST : TILES.MEADOW;
      for (const p of ponds) {
        const dx = x - p.x;
        const dy = y - p.y;
        if (dx * dx + dy * dy < p.r * p.r) tile = TILES.POND;
      }
      tiles[i] = tile;
    }
  }

  // A few rocky outcrops on dry ground.
  for (let i = 0; i < 7; i++) {
    const cx = rng.int(4, WORLD_W - 5);
    const cy = rng.int(4, WORLD_H - 5);
    const r = rng.range(1.2, 2.2);
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        if (x < 1 || y < 1 || x >= WORLD_W - 1 || y >= WORLD_H - 1) continue;
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy < r * r && tiles[y * WORLD_W + x] !== TILES.POND) {
          tiles[y * WORLD_W + x] = TILES.ROCK;
        }
      }
    }
  }

  const resources = [];
  const addResource = (kind, x, y, extra = {}) => {
    resources.push({ kind, x, y, hp: extra.hp ?? 3, maxHp: extra.hp ?? 3, ...extra });
  };

  // Trees cluster in the forest, rocks on the outcrops, bushes on the meadow.
  for (let n = 0; n < 240; n++) {
    const tx = rng.int(2, WORLD_W - 3);
    const ty = rng.int(2, WORLD_H - 3);
    const tile = tiles[ty * WORLD_W + tx];
    if (tile === TILES.FOREST && rng.chance(0.75)) {
      addResource('tree', (tx + 0.5) * TILE + rng.range(-8, 8), (ty + 0.5) * TILE + rng.range(-8, 8), {
        hp: 3,
        size: rng.range(0.85, 1.25),
      });
    }
  }
  for (let n = 0; n < 90; n++) {
    const tx = rng.int(2, WORLD_W - 3);
    const ty = rng.int(2, WORLD_H - 3);
    const tile = tiles[ty * WORLD_W + tx];
    if (tile === TILES.ROCK && rng.chance(0.6)) {
      addResource('rock', (tx + 0.5) * TILE + rng.range(-6, 6), (ty + 0.5) * TILE + rng.range(-6, 6), {
        hp: 3,
        size: rng.range(0.8, 1.2),
      });
    }
  }
  for (let n = 0; n < 70; n++) {
    const tx = rng.int(2, WORLD_W - 3);
    const ty = rng.int(2, WORLD_H - 3);
    const tile = tiles[ty * WORLD_W + tx];
    if (tile === TILES.MEADOW && rng.chance(0.55)) {
      addResource('bush', (tx + 0.5) * TILE + rng.range(-8, 8), (ty + 0.5) * TILE + rng.range(-8, 8), {
        hp: 1,
        berries: 3,
        size: rng.range(0.9, 1.2),
      });
    }
  }
  for (let n = 0; n < 26; n++) {
    const tx = rng.int(2, WORLD_W - 3);
    const ty = rng.int(2, WORLD_H - 3);
    const tile = tiles[ty * WORLD_W + tx];
    if (tile !== TILES.POND && rng.chance(0.7)) {
      addResource('flint', (tx + 0.5) * TILE + rng.range(-10, 10), (ty + 0.5) * TILE + rng.range(-10, 10), {
        hp: 1,
        size: rng.range(0.8, 1.1),
      });
    }
  }

  // Decorative grass tufts and flowers, drawn but never harvested.
  const decos = [];
  for (let n = 0; n < 420; n++) {
    const x = rng.range(TILE, WORLD_PX_W - TILE);
    const y = rng.range(TILE, WORLD_PX_H - TILE);
    const tile = tileAtCoords(tiles, x, y);
    if (tile === TILES.POND || tile === TILES.ROCK) continue;
    decos.push({
      x,
      y,
      kind: rng.chance(0.22) ? 'flower' : 'grass',
      hue: rng.range(-14, 14),
      size: rng.range(0.7, 1.3),
      phase: rng.range(0, Math.PI * 2),
    });
  }

  // The warden starts in the middle of the central meadow, on dry ground.
  let startX = WORLD_PX_W / 2;
  let startY = WORLD_PX_H / 2;
  for (let tries = 0; tries < 40; tries++) {
    const x = WORLD_PX_W / 2 + rng.range(-160, 160);
    const y = WORLD_PX_H / 2 + rng.range(-160, 160);
    if (tileAtCoords(tiles, x, y) === TILES.MEADOW) {
      startX = x;
      startY = y;
      break;
    }
  }

  return {
    seed,
    tiles,
    resources,
    decos,
    structures: [], // campfires, spike rings, shelters placed by crafting
    startX,
    startY,
    // Clock: seconds since dawn of day 1. Day 1 starts at 30 s into daylight.
    time: 30,
    day: 1,
    raining: false,
    rainT: 0,
    rainNext: 45,
    // Moonpetals only bloom at night; they are spawned by the clock.
    moonpetalsSpawned: false,
  };
}

export function tileAtCoords(tiles, x, y) {
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return TILES.ROCK;
  return tiles[ty * WORLD_W + tx];
}

export function tileAt(world, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return TILES.ROCK;
  return world.tiles[ty * WORLD_W + tx];
}

// 0..1 through the cycle: 0 is dawn, DAY_SECONDS/CYCLE is dusk.
export function cycleT(world) {
  return (world.time % CYCLE_SECONDS) / CYCLE_SECONDS;
}

export function isNight(world) {
  return (world.time % CYCLE_SECONDS) >= DAY_SECONDS;
}

// 1 at noon, 0 in the deep night, smooth at the edges.
export function lightLevel(world) {
  const t = world.time % CYCLE_SECONDS;
  if (t < DAY_SECONDS - 20) return 1;
  if (t < DAY_SECONDS) return 1 - (t - (DAY_SECONDS - 20)) / 20;
  if (t < DAY_SECONDS + 20) return (t - DAY_SECONDS) / 20;
  if (t < CYCLE_SECONDS - 20) return 0;
  return (t - (CYCLE_SECONDS - 20)) / 20;
}

export function dayProgress(world) {
  const t = world.time % CYCLE_SECONDS;
  return t < DAY_SECONDS ? t / DAY_SECONDS : 1;
}

// Advance the clock, roll the weather and bloom moonpetals at dusk.
export function advanceTime(world, dt, rng) {
  const before = world.time % CYCLE_SECONDS;
  world.time += dt;
  const after = world.time % CYCLE_SECONDS;
  if (Math.floor(world.time / CYCLE_SECONDS) + 1 > world.day) {
    world.day = Math.floor(world.time / CYCLE_SECONDS) + 1;
  }
  // Weather: rain comes and goes on a slow timer.
  world.rainNext -= dt;
  if (world.rainNext <= 0) {
    world.raining = !world.raining;
    world.rainNext = world.raining ? rng.range(25, 60) : rng.range(60, 140);
  }
  if (world.raining) world.rainT += dt;
  // Dusk crossing: bloom a few moonpetals near the warden's start.
  if (before < DAY_SECONDS && after >= DAY_SECONDS && !world.moonpetalsSpawned) {
    world.moonpetalsSpawned = true;
    bloomMoonpetals(world, rng);
  }
  if (after < DAY_SECONDS) world.moonpetalsSpawned = false;
}

export function bloomMoonpetals(world, rng) {
  // Moonpetals bloom in the open meadow: a risky night reward.
  let placed = 0;
  for (let tries = 0; tries < 60 && placed < 5; tries++) {
    const x = world.startX + rng.range(-420, 420);
    const y = world.startY + rng.range(-420, 420);
    if (x < TILE || y < TILE || x > WORLD_PX_W - TILE || y > WORLD_PX_H - TILE) continue;
    if (tileAtCoords(world.tiles, x, y) !== TILES.MEADOW) continue;
    if (world.resources.some((r) => r.kind === 'moonpetal' && Math.hypot(r.x - x, r.y - y) < 90)) continue;
    world.resources.push({ kind: 'moonpetal', x, y, hp: 1, maxHp: 1, size: 1, bloom: 0 });
    placed++;
  }
}

// The nearest harvestable resource within range of a point, if any.
export function nearestResource(world, x, y, range) {
  let best = null;
  let bestD = range;
  for (const r of world.resources) {
    const d = Math.hypot(r.x - x, r.y - y);
    if (d < bestD) {
      best = r;
      bestD = d;
    }
  }
  return best;
}

// A structure of a given kind near a point (campfire, spikes, shelter).
export function nearestStructure(world, kind, x, y, range) {
  let best = null;
  let bestD = range;
  for (const s of world.structures) {
    if (s.kind !== kind) continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestD) {
      best = s;
      bestD = d;
    }
  }
  return best;
}

export function removeResource(world, res) {
  const i = world.resources.indexOf(res);
  if (i >= 0) world.resources.splice(i, 1);
}
