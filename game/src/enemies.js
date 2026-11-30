// Emberwild — Gloomhounds: shadow wolves with burning eyes that hunt the
// warden after dark. They circle the light and strike when it thins.

import {
  HOUND_SPEED,
  HOUND_HP,
  HOUND_BITE_DAMAGE,
  HOUND_BITE_COOLDOWN,
  CAMPFIRE_RADIUS,
  TORCH_RADIUS,
  LANTERN_RADIUS,
  SPIKE_DAMAGE,
  SPIKE_HIT_COOLDOWN,
  WORLD_PX_W,
  WORLD_PX_H,
} from './config.js';
import { isNight, nearestStructure } from './world.js';
import { hasTool } from './inventory.js';
import { damagePlayer } from './player.js';

export function createHound(x, y) {
  return {
    x,
    y,
    hp: HOUND_HP,
    maxHp: HOUND_HP,
    state: 'stalk', // stalk | chase | flee | dead
    biteCd: 0,
    spikeCd: 0,
    phase: 0, // set by the caller from the seeded RNG (see spawnHounds)
    wanderA: 0,
    wanderT: 0,
    dead: false,
    flashT: 0,
  };
}

// Spawn a night's hounds just outside the warden's view, at the dark edge.
export function spawnHounds(world, player, count, rng) {
  const hounds = [];
  for (let i = 0; i < count; i++) {
    const angle = rng.range(0, Math.PI * 2);
    const dist = rng.range(560, 720);
    const x = Math.max(40, Math.min(WORLD_PX_W - 40, player.x + Math.cos(angle) * dist));
    const y = Math.max(40, Math.min(WORLD_PX_H - 40, player.y + Math.sin(angle) * dist));
    const h = createHound(x, y);
    h.phase = rng.range(0, Math.PI * 2);
    h.wanderA = rng.range(0, Math.PI * 2);
    hounds.push(h);
  }
  return hounds;
}

// How strongly the light pushes a hound back at a point: 1 inside a campfire's
// glow, less for a torch, least for the lantern.
export function lightPush(world, player, inv, x, y) {
  let push = 0;
  for (const s of world.structures) {
    if (s.kind !== 'campfire') continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < CAMPFIRE_RADIUS) push = Math.max(push, 1 - d / CAMPFIRE_RADIUS + 0.55);
  }
  const torchD = Math.hypot(player.x - x, player.y - y);
  const radius = hasTool(inv, 'torch') ? TORCH_RADIUS : LANTERN_RADIUS;
  if (torchD < radius) push = Math.max(push, 0.45 * (1 - torchD / radius) + 0.25);
  return Math.min(push, 1);
}

export function updateHounds(hounds, dt, game, rng) {
  const { world, player, inv } = game;
  const night = isNight(world);
  for (const h of hounds) {
    if (h.dead) continue;
    if (h.flashT > 0) h.flashT -= dt;
    if (h.biteCd > 0) h.biteCd -= dt;
    if (h.spikeCd > 0) h.spikeCd -= dt;

    const dPlayer = Math.hypot(player.x - h.x, player.y - h.y);
    const push = lightPush(world, player, inv, h.x, h.y);

    if (!night || player.dead) {
      // Dawn breaks the hunt: hounds melt back into the dark.
      h.state = 'flee';
      const away = Math.atan2(h.y - player.y, h.x - player.x);
      h.x += Math.cos(away) * HOUND_SPEED * 1.4 * dt;
      h.y += Math.sin(away) * HOUND_SPEED * 1.4 * dt;
      if (Math.hypot(h.x - player.x, h.y - player.y) > 900) h.dead = true;
      continue;
    }

    if (push > 0.62) {
      // Held at the edge of the light: circle, waiting for an opening.
      h.state = 'stalk';
      h.wanderT -= dt;
      if (h.wanderT <= 0) {
        h.wanderT = rng.range(0.8, 1.6);
        h.wanderA = Math.atan2(player.y - h.y, player.x - h.x) + rng.range(-0.9, 0.9);
      }
      const orbit = Math.atan2(h.y - player.y, h.x - player.x) + 0.55 * dt;
      const r = Math.max(dPlayer, 150);
      const tx = player.x + Math.cos(orbit) * r;
      const ty = player.y + Math.sin(orbit) * r;
      h.x += (tx - h.x) * 0.9 * dt;
      h.y += (ty - h.y) * 0.9 * dt;
    } else {
      h.state = 'chase';
      const a = Math.atan2(player.y - h.y, player.x - h.x);
      const speed = HOUND_SPEED * (0.9 + 0.2 * Math.sin(h.phase + world.time));
      h.x += Math.cos(a) * speed * dt;
      h.y += Math.sin(a) * speed * dt;
      if (dPlayer < 30 && h.biteCd <= 0) {
        h.biteCd = HOUND_BITE_COOLDOWN;
        damagePlayer(player, HOUND_BITE_DAMAGE, game);
        game.addFloater(player.x, player.y - 30, `-${HOUND_BITE_DAMAGE}`, '#ff5a4e');
      }
    }

    // Spikes wound any hound that steps on them.
    const spikes = nearestStructure(world, 'spikes', h.x, h.y, 34);
    if (spikes && h.spikeCd <= 0) {
      h.spikeCd = SPIKE_HIT_COOLDOWN;
      hurtHound(h, SPIKE_DAMAGE, game);
    }
  }
  return hounds.filter((h) => !h.dead);
}

// The warden's swing: hurt every hound in reach of the click.
export function swingAtHounds(hounds, wx, wy, damage, game) {
  let hit = false;
  for (const h of hounds) {
    if (h.dead) continue;
    if (Math.hypot(h.x - wx, h.y - wy) < 52) {
      hurtHound(h, damage, game);
      hit = true;
    }
  }
  return hit;
}

export function hurtHound(h, damage, game) {
  h.hp -= damage;
  h.flashT = 0.15;
  game.audio?.houndHit();
  if (h.hp <= 0) {
    h.dead = true;
    game.stats.houndsDriven += 1;
    game.addFloater(h.x, h.y - 24, 'Driven off!', '#ffd76a');
  }
}
