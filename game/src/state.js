// Emberwild — the game state: one object every module reads and writes.
// Built by createGame so the live game and the screenshot autopilot stage
// exactly the same shape of world.

import { createWorld } from './world.js';
import { createPlayer } from './player.js';
import { createInventory } from './inventory.js';
import { createAudio } from './audio.js';
import { makeRng } from './random.js';
import { VIEW_W, VIEW_H, WORLD_PX_W, WORLD_PX_H } from './config.js';

export function createGame(seed) {
  const world = createWorld(seed);
  const player = createPlayer(world.startX, world.startY);
  const game = {
    seed,
    world,
    player,
    inv: createInventory(),
    hounds: [],
    stats: { gathered: 0, houndsDriven: 0, crafted: 0 },
    floaters: [],
    started: false,
    craftOpen: false,
    cameraOverride: null,
    wasNight: false,
    audio: createAudio(),
    // Gameplay randomness (weather rolls, hound wander) runs on its own
    // stream so it never disturbs the world's seeded layout.
    rng: makeRng(seed * 31 + 7),
    onDeath: null,
  };
  game.addFloater = (x, y, text, color) => {
    game.floaters.push({ x, y, text, color, life: 1.6 });
    if (game.floaters.length > 12) game.floaters.shift();
  };
  return game;
}

// Centre the camera on a point, clamped to the vale.
export function focusCamera(game, x, y) {
  game.cameraOverride = {
    x: Math.max(0, Math.min(WORLD_PX_W - VIEW_W, x - VIEW_W / 2)),
    y: Math.max(0, Math.min(WORLD_PX_H - VIEW_H, y - VIEW_H / 2)),
  };
}
