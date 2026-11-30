// Emberwild — screenshot staging. Each shot builds a fresh world from the
// seed and then plays it with the game's own rules (chop, craft, spawn), so
// every screenshot is real gameplay, frozen at a chosen moment. No frame
// depends on the wall clock: the same seed stages the same shot anywhere.

import { DAY_SECONDS, CYCLE_SECONDS, TILE } from './config.js';
import { createGame, focusCamera } from './state.js';
import { nearestResource } from './world.js';
import { gatherAt } from './player.js';
import { spawnHounds } from './enemies.js';
import { addItem } from './inventory.js';
import { craft } from './crafting.js';

// A click at world coordinates, through the same code path as a live click.
function clickAt(game, x, y) {
  gatherAt(game.player, x, y, game);
}

// Find the nearest tree to the warden and fell it with real swings.
function fellNearestTree(game) {
  let tree = null;
  let best = 500;
  for (const r of game.world.resources) {
    if (r.kind !== 'tree') continue;
    const d = Math.hypot(r.x - game.player.x, r.y - game.player.y);
    if (d < best) {
      best = d;
      tree = r;
    }
  }
  if (!tree) return null;
  game.player.x = tree.x - 46;
  game.player.y = tree.y + 10;
  while (game.world.resources.includes(tree)) clickAt(game, tree.x, tree.y);
  return tree;
}

function give(game, id, n) {
  addItem(game.inv, id, n);
}

function placeStructure(game, kind, x, y) {
  game.world.structures.push({ kind, x, y, born: game.world.time });
}

export function stageShot(name, seed = 1) {
  const game = createGame(seed);
  game.started = true;
  const w = game.world;
  const p = game.player;

  if (name === 'start') {
    // Title screen over a sunny meadow: the vale at its most inviting.
    game.started = false;
    w.time = 40;
    focusCamera(game, p.x, p.y);
    return game;
  }

  if (name === 'play') {
    // Mid-morning: the warden fells a tree and the wood lands in the pack.
    w.time = 110;
    fellNearestTree(game);
    // A berry bush beside the path, mid-pick.
    const bush = nearestResource(w, p.x, p.y, 300);
    if (bush && bush.kind === 'bush') clickAt(game, bush.x, bush.y);
    focusCamera(game, p.x, p.y);
    return game;
  }

  if (name === 'night') {
    // Deep night: a campfire, the torch lit, two Gloomhounds at the edge
    // of the glow, a moonpetal blooming just beyond the light.
    w.time = DAY_SECONDS + 35;
    w.raining = false;
    give(game, 'wood', 8);
    give(game, 'stone', 3);
    give(game, 'flint', 1);
    craft('torch', game);
    craft('campfire', game);
    const fire = w.structures.find((s) => s.kind === 'campfire');
    const fx = fire ? fire.x : p.x + 64;
    const fy = fire ? fire.y : p.y + 40;
    // Two hounds hold at the rim of the firelight, eyes burning.
    const hounds = spawnHounds(w, p, 2, game.rng);
    hounds[0].x = fx + 185;
    hounds[0].y = fy - 55;
    hounds[1].x = fx - 178;
    hounds[1].y = fy + 80;
    game.hounds = hounds;
    // A moonpetal blooms beyond the fire's edge: the night's reward.
    w.resources.push({ kind: 'moonpetal', x: fx + 120, y: fy + 150, hp: 1, maxHp: 1, size: 1, bloom: 0 });
    give(game, 'berry', 2);
    game.floaters.length = 0; // a clean frame: the scene speaks for itself
    focusCamera(game, fx, fy);
    return game;
  }

  if (name === 'build') {
    // Dawn of day two: a little homestead — campfire, spike ring, shelter —
    // and a full pack. Something was built here, and it held the night.
    w.day = 2;
    w.time = 12;
    w.raining = false;
    give(game, 'wood', 21);
    give(game, 'stone', 6);
    give(game, 'berry', 3);
    give(game, 'flint', 2);
    craft('axe', game);
    craft('campfire', game);
    craft('spikes', game);
    craft('shelter', game);
    give(game, 'cooked', 2);
    give(game, 'moonpetal', 1);
    // The spike ring guards the fire; the shelter stands behind it.
    const fire = w.structures.find((s) => s.kind === 'campfire');
    const fx = fire ? fire.x : p.x + 64;
    const fy = fire ? fire.y : p.y + 40;
    const spikes = w.structures.find((s) => s.kind === 'spikes');
    if (spikes) {
      spikes.x = fx - 10;
      spikes.y = fy + 66;
    }
    const shelter = w.structures.find((s) => s.kind === 'shelter');
    if (shelter) {
      shelter.x = fx + 150;
      shelter.y = fy - 60;
    }
    p.x = fx - 70;
    p.y = fy + 30;
    p.facing = 1;
    game.floaters.length = 0; // a clean frame: the homestead speaks for itself
    focusCamera(game, fx + 40, fy);
    return game;
  }

  // Unknown shot name: fall back to the opening scene.
  w.time = 40;
  focusCamera(game, p.x, p.y);
  return game;
}
