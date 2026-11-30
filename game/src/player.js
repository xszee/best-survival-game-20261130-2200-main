// Emberwild — the Warden: movement, dodge-roll, hunger and health, and the
// hands that gather. The warden carries a lantern; everything else is earned.

import {
  TILE,
  WORLD_PX_W,
  WORLD_PX_H,
  PLAYER_SPEED,
  PLAYER_RADIUS,
  DODGE_SPEED,
  DODGE_TIME,
  DODGE_COOLDOWN,
  INTERACT_RANGE,
  START_HP,
  START_HUNGER,
  HUNGER_DRAIN_PER_S,
  STARVE_DPS,
  AXE_DAMAGE,
  HAND_DAMAGE,
  CHOP_TIME,
  SHELTER_HEAL_PER_S,
  CAMPFIRE_HEAL_PER_S,
  BERRY_FOOD,
  COOKED_FOOD,
  MOONPETAL_HEAL,
} from './config.js';
import { tileAtCoords, isSolidTile, nearestResource, nearestStructure, removeResource } from './world.js';
import { addItem, removeItem, hasTool, countItem } from './inventory.js';

export function createPlayer(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    facing: 1, // -1 left, 1 right (for the sprite flip)
    moving: false,
    hp: START_HP,
    maxHp: START_HP,
    hunger: START_HUNGER,
    maxHunger: START_HUNGER,
    dodgeT: 0, // >0 while rolling
    dodgeCd: 0,
    dodgeDx: 0,
    dodgeDy: 0,
    swingT: 0, // >0 while the chop/attack animation plays
    swingTarget: null,
    hurtT: 0, // red flash timer after a bite
    dead: false,
    walkPhase: 0,
  };
}

// Axis-separated movement with tile + resource collision.
function tryMove(player, dx, dy, world) {
  const nx = player.x + dx;
  if (!hitsSolid(nx, player.y, world)) player.x = nx;
  const ny = player.y + dy;
  if (!hitsSolid(player.x, ny, world)) player.y = ny;
  player.x = Math.max(PLAYER_RADIUS, Math.min(WORLD_PX_W - PLAYER_RADIUS, player.x));
  player.y = Math.max(PLAYER_RADIUS, Math.min(WORLD_PX_H - PLAYER_RADIUS, player.y));
}

function hitsSolid(x, y, world) {
  const r = PLAYER_RADIUS - 2;
  for (const [ox, oy] of [[-r, -r], [r, -r], [-r, r], [r, r], [0, -r], [0, r], [-r, 0], [r, 0]]) {
    if (isSolidTile(tileAtCoords(world.tiles, x + ox, y + oy))) return true;
  }
  for (const res of world.resources) {
    if (res.kind !== 'tree' && res.kind !== 'rock') continue;
    const rr = (res.kind === 'tree' ? 13 : 16) * (res.size ?? 1);
    if (Math.hypot(res.x - x, res.y - y) < rr + PLAYER_RADIUS - 4) return true;
  }
  for (const s of world.structures) {
    if (s.kind === 'shelter') {
      if (Math.hypot(s.x - x, s.y - y) < 26 + PLAYER_RADIUS - 6) return true;
    }
  }
  return false;
}

export function updatePlayer(player, dt, input, world, game) {
  if (player.dead) return;
  if (player.hurtT > 0) player.hurtT -= dt;
  if (player.dodgeCd > 0) player.dodgeCd -= dt;
  if (player.swingT > 0) player.swingT -= dt;

  // Hunger always falls; an empty belly eats health.
  player.hunger = Math.max(0, player.hunger - HUNGER_DRAIN_PER_S * dt);
  if (player.hunger <= 0) {
    player.hp -= STARVE_DPS * dt;
  }

  // Shelter and campfire mend the warden at night.
  const shelter = nearestStructure(world, 'shelter', player.x, player.y, 60);
  if (shelter) player.hp = Math.min(player.maxHp, player.hp + SHELTER_HEAL_PER_S * dt);
  const fire = nearestStructure(world, 'campfire', player.x, player.y, 120);
  if (fire && player.hp < player.maxHp) {
    player.hp = Math.min(player.maxHp, player.hp + CAMPFIRE_HEAL_PER_S * dt);
  }

  // Dodge-roll: a short burst in the current move direction (or facing).
  if (input.consume('dodge') && player.dodgeCd <= 0 && player.dodgeT <= 0) {
    let dx = input.axisX;
    let dy = input.axisY;
    if (dx === 0 && dy === 0) {
      dx = player.facing;
      dy = 0;
    }
    const len = Math.hypot(dx, dy) || 1;
    player.dodgeDx = dx / len;
    player.dodgeDy = dy / len;
    player.dodgeT = DODGE_TIME;
    player.dodgeCd = DODGE_COOLDOWN;
    game.audio?.roll();
  }

  if (player.dodgeT > 0) {
    player.dodgeT -= dt;
    tryMove(player, player.dodgeDx * DODGE_SPEED * dt, player.dodgeDy * DODGE_SPEED * dt, world);
    player.moving = true;
  } else {
    const mx = input.axisX;
    const my = input.axisY;
    const len = Math.hypot(mx, my);
    player.moving = len > 0;
    if (len > 0) {
      const nx = mx / len;
      const ny = my / len;
      tryMove(player, nx * PLAYER_SPEED * dt, ny * PLAYER_SPEED * dt, world);
      if (Math.abs(nx) > 0.2) player.facing = nx > 0 ? 1 : -1;
      player.walkPhase += dt * 11;
    }
  }

  if (player.hp <= 0) {
    player.hp = 0;
    player.dead = true;
    game.onDeath?.();
  }
}

// The warden's hands: chop, mine, pick. Returns a short event string the
// caller turns into sound, floating text and the stats tally.
export function gatherAt(player, wx, wy, game) {
  const world = game.world;
  const inv = game.inv;
  const res = nearestResource(world, wx, wy, INTERACT_RANGE + 26);
  if (!res) return null;
  const d = Math.hypot(res.x - player.x, res.y - player.y);
  if (d > INTERACT_RANGE + 30) return null;

  const hasAxe = hasTool(inv, 'axe');
  player.swingT = CHOP_TIME;
  player.swingTarget = res;

  if (res.kind === 'tree') {
    res.hp -= 1;
    game.audio?.chop();
    if (res.hp <= 0) {
      removeResource(world, res);
      const n = hasAxe ? 3 : 2;
      addItem(inv, 'wood', n);
      game.stats.gathered += n;
      game.addFloater(res.x, res.y - 20, `+${n} Wood`, '#e8b25c');
      return 'tree-felled';
    }
    return 'chop';
  }
  if (res.kind === 'rock') {
    res.hp -= 1;
    game.audio?.mine();
    if (res.hp <= 0) {
      removeResource(world, res);
      const n = 2;
      addItem(inv, 'stone', n);
      game.stats.gathered += n;
      game.addFloater(res.x, res.y - 20, `+${n} Stone`, '#cfcfd6');
      return 'rock-mined';
    }
    return 'mine';
  }
  if (res.kind === 'bush') {
    const n = res.berries ?? 2;
    removeResource(world, res);
    addItem(inv, 'berry', n);
    game.stats.gathered += n;
    game.audio?.pickup();
    game.addFloater(res.x, res.y - 20, `+${n} Berries`, '#e0709a');
    return 'picked-berries';
  }
  if (res.kind === 'flint') {
    removeResource(world, res);
    addItem(inv, 'flint', 1);
    game.stats.gathered += 1;
    game.audio?.pickup();
    game.addFloater(res.x, res.y - 20, '+1 Flint', '#d8d2c0');
    return 'picked-flint';
  }
  if (res.kind === 'moonpetal') {
    removeResource(world, res);
    addItem(inv, 'moonpetal', 1);
    game.stats.gathered += 1;
    game.audio?.pickup();
    game.addFloater(res.x, res.y - 20, '+1 Moonpetal', '#c9b8ff');
    return 'picked-moonpetal';
  }
  return null;
}

// Eat the selected food, or use a moonpetal, from the hotbar.
export function useSelected(player, game) {
  const inv = game.inv;
  const slot = inv.slots[inv.selected];
  if (!slot) return null;
  if (slot.id === 'berry') {
    removeItem(inv, 'berry', 1);
    player.hunger = Math.min(player.maxHunger, player.hunger + BERRY_FOOD);
    game.audio?.eat();
    game.addFloater(player.x, player.y - 26, `+${BERRY_FOOD} food`, '#e0709a');
    return 'ate-berry';
  }
  if (slot.id === 'cooked') {
    removeItem(inv, 'cooked', 1);
    player.hunger = Math.min(player.maxHunger, player.hunger + COOKED_FOOD);
    game.audio?.eat();
    game.addFloater(player.x, player.y - 26, `+${COOKED_FOOD} food`, '#e08a3c');
    return 'ate-cooked';
  }
  if (slot.id === 'moonpetal') {
    removeItem(inv, 'moonpetal', 1);
    player.hp = Math.min(player.maxHp, player.hp + MOONPETAL_HEAL);
    player.hunger = Math.min(player.maxHunger, player.hunger + 20);
    game.audio?.eat();
    game.addFloater(player.x, player.y - 26, `+${MOONPETAL_HEAL} health`, '#c9b8ff');
    return 'ate-moonpetal';
  }
  return null;
}

// Roast berries at a campfire: one berry in, one roast berry out.
export function cookAtFire(player, game) {
  const fire = nearestStructure(game.world, 'campfire', player.x, player.y, 110);
  if (!fire) return null;
  if (countItem(game.inv, 'berry') < 1) return 'no-berries';
  removeItem(game.inv, 'berry', 1);
  addItem(game.inv, 'cooked', 1);
  game.audio?.cook();
  game.addFloater(fire.x, fire.y - 30, 'Roasted +1', '#e08a3c');
  return 'cooked';
}

export function damagePlayer(player, amount, game) {
  if (player.dead || player.dodgeT > 0) return; // a roll dodges the bite
  player.hp -= amount;
  player.hurtT = 0.35;
  game.audio?.hurt();
  if (player.hp <= 0) {
    player.hp = 0;
    player.dead = true;
    game.onDeath?.();
  }
}

export function attackDamage(game) {
  return hasTool(game.inv, 'axe') ? AXE_DAMAGE : HAND_DAMAGE;
}
