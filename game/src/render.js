// Emberwild — everything the eye sees: the vale, its creatures, the night
// light, and the HUD. All art is drawn procedurally on the canvas; there
// are no image files. Flicker and drift come from world.time, never from
// the wall clock, so a staged screenshot is the same on every run.

import {
  TILE,
  VIEW_W,
  VIEW_H,
  WORLD_PX_W,
  WORLD_PX_H,
  PLAYER_RADIUS,
  LANTERN_RADIUS,
  TORCH_RADIUS,
  CAMPFIRE_RADIUS,
  CYCLE_SECONDS,
  DAY_SECONDS,
  ITEMS,
  RECIPES,
  INVENTORY_SLOTS,
} from './config.js';
import { TILES, tileAt, isNight, lightLevel, cycleT } from './world.js';
import { hasTool } from './inventory.js';
import { costLabel, canCraft } from './crafting.js';

const FONT = (px, weight = 600) => `${weight} ${px}px system-ui, -apple-system, "Segoe UI", sans-serif`;

// A tiny deterministic hash for decorative placement (fireflies, sparkles).
function hash01(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

export function cameraFor(game) {
  if (game.cameraOverride) return game.cameraOverride;
  const p = game.player;
  return {
    x: clamp(p.x - VIEW_W / 2, 0, WORLD_PX_W - VIEW_W),
    y: clamp(p.y - VIEW_H / 2, 0, WORLD_PX_H - VIEW_H),
  };
}

// ---------------------------------------------------------------- terrain

function drawTiles(ctx, world, cam) {
  const x0 = Math.max(0, Math.floor(cam.x / TILE));
  const y0 = Math.max(0, Math.floor(cam.y / TILE));
  const x1 = Math.min(63, Math.ceil((cam.x + VIEW_W) / TILE));
  const y1 = Math.min(63, Math.ceil((cam.y + VIEW_H) / TILE));
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const tile = world.tiles[ty * 64 + tx];
      const px = tx * TILE - cam.x;
      const py = ty * TILE - cam.y;
      const v = hash01(tx * 73 + ty * 131);
      if (tile === TILES.MEADOW) {
        ctx.fillStyle = v < 0.5 ? '#5d8a43' : '#648f49';
        ctx.fillRect(px, py, TILE, TILE);
        if (v > 0.72) {
          ctx.fillStyle = '#547e3c';
          ctx.fillRect(px + 8 + v * 16, py + 10, 10, 4);
        }
      } else if (tile === TILES.FOREST) {
        ctx.fillStyle = v < 0.5 ? '#3f6b34' : '#466f38';
        ctx.fillRect(px, py, TILE, TILE);
        ctx.fillStyle = 'rgba(20, 50, 20, 0.35)';
        ctx.beginPath();
        ctx.arc(px + 10 + v * 20, py + 12 + v * 16, 5, 0, Math.PI * 2);
        ctx.fill();
      } else if (tile === TILES.POND) {
        const shimmer = 0.5 + 0.5 * Math.sin(world.time * 1.4 + tx * 0.7 + ty * 0.9);
        ctx.fillStyle = shimmer > 0.6 ? '#4d8fb5' : '#3f7ea6';
        ctx.fillRect(px, py, TILE, TILE);
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fillRect(px + 6 + shimmer * 14, py + 8, 12, 2);
        ctx.fillRect(px + 16 - shimmer * 8, py + 26, 10, 2);
      } else {
        ctx.fillStyle = v < 0.5 ? '#7d7a72' : '#86837a';
        ctx.fillRect(px, py, TILE, TILE);
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.fillRect(px, py + TILE - 6, TILE, 6);
      }
    }
  }
}

function drawDecos(ctx, world, cam) {
  for (const d of world.decos) {
    const sx = d.x - cam.x;
    const sy = d.y - cam.y;
    if (sx < -20 || sy < -20 || sx > VIEW_W + 20 || sy > VIEW_H + 20) continue;
    const sway = Math.sin(world.time * 0.9 + d.phase) * 2;
    if (d.kind === 'grass') {
      ctx.strokeStyle = `hsl(${95 + d.hue}, 42%, ${34 + d.size * 6}%)`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + sway, sy - 9 * d.size);
      ctx.moveTo(sx + 4, sy);
      ctx.lineTo(sx + 4 + sway, sy - 7 * d.size);
      ctx.stroke();
    } else {
      ctx.fillStyle = ['#e8e26a', '#e58bb0', '#f2f2f2'][Math.floor(d.hue + 14) % 3];
      ctx.beginPath();
      ctx.arc(sx + sway, sy - 4, 3.2 * d.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f5c542';
      ctx.beginPath();
      ctx.arc(sx + sway, sy - 4, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// ---------------------------------------------------------------- resources

function drawTree(ctx, r, cam, time) {
  const sx = r.x - cam.x;
  const sy = r.y - cam.y;
  const s = r.size;
  const sway = Math.sin(time * 0.8 + r.x * 0.05) * 2 * s;
  ctx.fillStyle = '#5a3d22';
  ctx.fillRect(sx - 4 * s, sy - 6, 8 * s, 16);
  ctx.fillStyle = '#2f5d28';
  ctx.beginPath();
  ctx.arc(sx + sway, sy - 18 * s, 17 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a702f';
  ctx.beginPath();
  ctx.arc(sx - 8 * s + sway, sy - 10 * s, 11 * s, 0, Math.PI * 2);
  ctx.arc(sx + 9 * s + sway, sy - 12 * s, 10 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.arc(sx - 5 * s + sway, sy - 24 * s, 6 * s, 0, Math.PI * 2);
  ctx.fill();
  if (r.hp < r.maxHp) drawHpPips(ctx, sx, sy - 40 * s, r.hp, r.maxHp);
}

function drawRock(ctx, r, cam) {
  const sx = r.x - cam.x;
  const sy = r.y - cam.y;
  const s = r.size;
  ctx.fillStyle = '#8d8d94';
  ctx.beginPath();
  ctx.moveTo(sx - 16 * s, sy + 8);
  ctx.lineTo(sx - 10 * s, sy - 12 * s);
  ctx.lineTo(sx + 4 * s, sy - 16 * s);
  ctx.lineTo(sx + 16 * s, sy - 4 * s);
  ctx.lineTo(sx + 12 * s, sy + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a9a9b0';
  ctx.beginPath();
  ctx.moveTo(sx - 10 * s, sy - 12 * s);
  ctx.lineTo(sx + 4 * s, sy - 16 * s);
  ctx.lineTo(sx + 8 * s, sy - 6 * s);
  ctx.lineTo(sx - 4 * s, sy - 4 * s);
  ctx.closePath();
  ctx.fill();
  if (r.hp < r.maxHp) drawHpPips(ctx, sx, sy - 26 * s, r.hp, r.maxHp);
}

function drawBush(ctx, r, cam) {
  const sx = r.x - cam.x;
  const sy = r.y - cam.y;
  const s = r.size;
  ctx.fillStyle = '#2c5c26';
  ctx.beginPath();
  ctx.arc(sx - 8 * s, sy - 2, 11 * s, 0, Math.PI * 2);
  ctx.arc(sx + 8 * s, sy - 2, 11 * s, 0, Math.PI * 2);
  ctx.arc(sx, sy - 10 * s, 12 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3f7a34';
  ctx.beginPath();
  ctx.arc(sx - 4 * s, sy - 8 * s, 6 * s, 0, Math.PI * 2);
  ctx.arc(sx + 6 * s, sy - 4 * s, 5 * s, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < (r.berries ?? 0); i++) {
    const bx = sx + [-9, 2, 9][i] * s;
    const by = sy - [4, 10, 3][i] * s;
    ctx.fillStyle = '#d84f7e';
    ctx.beginPath();
    ctx.arc(bx, by, 3.4 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.arc(bx - 1, by - 1, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFlint(ctx, r, cam) {
  const sx = r.x - cam.x;
  const sy = r.y - cam.y;
  ctx.fillStyle = '#b9b3a4';
  ctx.beginPath();
  ctx.moveTo(sx, sy - 9);
  ctx.lineTo(sx + 8, sy + 4);
  ctx.lineTo(sx - 6, sy + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d8d2c0';
  ctx.beginPath();
  ctx.moveTo(sx, sy - 9);
  ctx.lineTo(sx + 8, sy + 4);
  ctx.lineTo(sx + 1, sy + 1);
  ctx.closePath();
  ctx.fill();
}

function drawMoonpetal(ctx, r, cam, time) {
  const sx = r.x - cam.x;
  const sy = r.y - cam.y;
  const glow = 0.6 + 0.4 * Math.sin(time * 2.2 + r.x);
  const grad = ctx.createRadialGradient(sx, sy - 6, 2, sx, sy - 6, 26);
  grad.addColorStop(0, `rgba(185,167,255,${0.5 * glow})`);
  grad.addColorStop(1, 'rgba(185,167,255,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(sx, sy - 6, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c9b8ff';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.ellipse(sx + Math.cos(a) * 6, sy - 6 + Math.sin(a) * 6, 4.5, 3, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff3c9';
  ctx.beginPath();
  ctx.arc(sx, sy - 6, 2.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawHpPips(ctx, x, y, hp, maxHp) {
  const w = 26;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, 6);
  ctx.fillStyle = '#ff5a4e';
  ctx.fillRect(x - w / 2, y, (w * hp) / maxHp, 4);
}

function drawResources(ctx, world, cam) {
  const sorted = [...world.resources].sort((a, b) => a.y - b.y);
  for (const r of sorted) {
    const sx = r.x - cam.x;
    const sy = r.y - cam.y;
    if (sx < -60 || sy < -60 || sx > VIEW_W + 60 || sy > VIEW_H + 60) continue;
    if (r.kind === 'tree') drawTree(ctx, r, cam, world.time);
    else if (r.kind === 'rock') drawRock(ctx, r, cam);
    else if (r.kind === 'bush') drawBush(ctx, r, cam);
    else if (r.kind === 'flint') drawFlint(ctx, r, cam);
    else if (r.kind === 'moonpetal') drawMoonpetal(ctx, r, cam, world.time);
  }
}

// ---------------------------------------------------------------- structures

function drawCampfire(ctx, s, cam, time) {
  const sx = s.x - cam.x;
  const sy = s.y - cam.y;
  const flick = 0.75 + 0.25 * Math.sin(time * 9 + s.x) * Math.sin(time * 5.3 + s.y);
  const glow = ctx.createRadialGradient(sx, sy - 8, 4, sx, sy - 8, 90 * flick);
  glow.addColorStop(0, 'rgba(255,170,60,0.55)');
  glow.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy - 8, 90 * flick, 0, Math.PI * 2);
  ctx.fill();
  // Stone ring.
  ctx.fillStyle = '#8d8d94';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(sx + Math.cos(a) * 16, sy + Math.sin(a) * 10, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Logs.
  ctx.strokeStyle = '#5a3d22';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(sx - 10, sy + 4);
  ctx.lineTo(sx + 10, sy - 4);
  ctx.moveTo(sx + 10, sy + 4);
  ctx.lineTo(sx - 10, sy - 4);
  ctx.stroke();
  // Flame.
  ctx.fillStyle = '#ff9a3c';
  ctx.beginPath();
  ctx.moveTo(sx, sy - 26 * flick);
  ctx.quadraticCurveTo(sx + 9, sy - 10, sx + 4, sy);
  ctx.quadraticCurveTo(sx, sy + 3, sx - 4, sy);
  ctx.quadraticCurveTo(sx - 9, sy - 10, sx, sy - 26 * flick);
  ctx.fill();
  ctx.fillStyle = '#ffe08a';
  ctx.beginPath();
  ctx.moveTo(sx, sy - 16 * flick);
  ctx.quadraticCurveTo(sx + 5, sy - 6, sx + 2, sy);
  ctx.quadraticCurveTo(sx, sy + 2, sx - 2, sy);
  ctx.quadraticCurveTo(sx - 5, sy - 6, sx, sy - 16 * flick);
  ctx.fill();
}

function drawSpikes(ctx, s, cam) {
  const sx = s.x - cam.x;
  const sy = s.y - cam.y;
  ctx.fillStyle = '#6b4a26';
  for (let i = 0; i < 5; i++) {
    const ox = -18 + i * 9;
    const oy = (i % 2 === 0 ? -4 : 4);
    ctx.beginPath();
    ctx.moveTo(sx + ox - 4, sy + 8 + oy);
    ctx.lineTo(sx + ox, sy - 12 + oy);
    ctx.lineTo(sx + ox + 4, sy + 8 + oy);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c9b8a0';
    ctx.beginPath();
    ctx.moveTo(sx + ox - 1.5, sy - 8 + oy);
    ctx.lineTo(sx + ox, sy - 12 + oy);
    ctx.lineTo(sx + ox + 1.5, sy - 8 + oy);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#6b4a26';
  }
}

function drawShelter(ctx, s, cam) {
  const sx = s.x - cam.x;
  const sy = s.y - cam.y;
  ctx.fillStyle = '#7a5a34';
  ctx.beginPath();
  ctx.moveTo(sx - 30, sy + 12);
  ctx.lineTo(sx - 24, sy - 22);
  ctx.lineTo(sx + 26, sy - 22);
  ctx.lineTo(sx + 30, sy + 12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5a3d22';
  ctx.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    const x = sx - 24 + i * 12;
    ctx.beginPath();
    ctx.moveTo(x, sy - 22 + (i % 2) * 4);
    ctx.lineTo(x - 4, sy + 12);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(20,12,6,0.85)';
  ctx.beginPath();
  ctx.moveTo(sx - 18, sy + 12);
  ctx.lineTo(sx - 14, sy - 12);
  ctx.lineTo(sx + 16, sy - 12);
  ctx.lineTo(sx + 18, sy + 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e8b25c';
  ctx.beginPath();
  ctx.arc(sx + 2, sy - 2, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawStructures(ctx, world, cam) {
  const sorted = [...world.structures].sort((a, b) => a.y - b.y);
  for (const s of sorted) {
    if (s.kind === 'campfire') drawCampfire(ctx, s, cam, world.time);
    else if (s.kind === 'spikes') drawSpikes(ctx, s, cam);
    else if (s.kind === 'shelter') drawShelter(ctx, s, cam);
  }
}

// ---------------------------------------------------------------- creatures

function drawHound(ctx, h, cam, time, playerX) {
  const sx = h.x - cam.x;
  const sy = h.y - cam.y;
  if (sx < -60 || sy < -60 || sx > VIEW_W + 60 || sy > VIEW_H + 60) return;
  const run = h.state === 'chase' ? Math.sin(time * 14 + h.phase) * 3 : 0;
  const dir = playerX >= h.x ? 1 : -1;
  ctx.save();
  ctx.translate(sx, sy);
  if (h.flashT > 0) ctx.globalAlpha = 0.65;
  // Body, dark as the night it came from.
  ctx.fillStyle = '#241d33';
  ctx.beginPath();
  ctx.ellipse(0, -6 + run * 0.3, 20, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head with snout and ears.
  ctx.beginPath();
  ctx.arc(16 * dir, -12, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(16 * dir - 12, -8);
  ctx.lineTo(16 * dir + 12, -10);
  ctx.lineTo(16 * dir + 12, -4);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(10, -20);
  ctx.lineTo(13, -28);
  ctx.lineTo(16, -19);
  ctx.moveTo(18, -20);
  ctx.lineTo(22, -27);
  ctx.lineTo(24, -18);
  ctx.fill();
  // Tail.
  ctx.strokeStyle = '#241d33';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-18, -8);
  ctx.quadraticCurveTo(-28, -14 + run, -26, -4);
  ctx.stroke();
  // Legs.
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-10, 2);
  ctx.lineTo(-10 + run, 10);
  ctx.moveTo(10, 2);
  ctx.lineTo(10 - run, 10);
  ctx.stroke();
  // Burning eyes — the only bright thing on it.
  ctx.fillStyle = '#ffcf3d';
  ctx.beginPath();
  ctx.arc(14, -14, 2.4, 0, Math.PI * 2);
  ctx.arc(19, -14, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,207,61,0.35)';
  ctx.beginPath();
  ctx.arc(14, -14, 5, 0, Math.PI * 2);
  ctx.arc(19, -14, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (h.hp < h.maxHp) drawHpPips(ctx, sx, sy - 36, h.hp, h.maxHp);
}

function drawPlayer(ctx, player, cam, inv, time) {
  const sx = player.x - cam.x;
  const sy = player.y - cam.y;
  const bob = player.moving ? Math.sin(player.walkPhase) * 2 : Math.sin(time * 1.6) * 0.8;
  const rolling = player.dodgeT > 0;
  ctx.save();
  ctx.translate(sx, sy + bob * 0.4);
  if (rolling) ctx.rotate(player.dodgeDx * 0.9);
  // Soft shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 12 - bob * 0.4, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = player.hurtT > 0 ? '#8a2f2a' : '#3d5a3a';
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.quadraticCurveTo(12, -12, 12, 10);
  ctx.lineTo(-12, 10);
  ctx.quadraticCurveTo(-12, -12, 0, -20);
  ctx.fill();
  // Hood + face.
  ctx.fillStyle = '#33502f';
  ctx.beginPath();
  ctx.arc(0, -16, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f0c8a0';
  ctx.beginPath();
  ctx.arc(player.facing * 2, -15, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#20242a';
  ctx.beginPath();
  ctx.arc(player.facing * 2 - 2, -16, 1.1, 0, Math.PI * 2);
  ctx.arc(player.facing * 2 + 2.5, -16, 1.1, 0, Math.PI * 2);
  ctx.fill();
  // Lantern in the leading hand, warm glow.
  const lx = player.facing * 14;
  const lg = ctx.createRadialGradient(lx, -4, 2, lx, -4, 26);
  lg.addColorStop(0, 'rgba(255,205,110,0.5)');
  lg.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.arc(lx, -4, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5a3d22';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(player.facing * 8, -6);
  ctx.lineTo(lx, -8);
  ctx.stroke();
  ctx.fillStyle = '#3a2c18';
  ctx.fillRect(lx - 3, -10, 6, 9);
  ctx.fillStyle = '#ffd76a';
  ctx.fillRect(lx - 1.5, -7, 3, 5);
  // Axe in hand when owned and swinging.
  if (hasTool(inv, 'axe')) {
    const swing = player.swingT > 0 ? (0.45 - player.swingT) * 5 : 0;
    ctx.save();
    ctx.translate(-player.facing * 12, -4);
    ctx.rotate(-player.facing * (0.6 + swing));
    ctx.strokeStyle = '#6b4a26';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -14);
    ctx.stroke();
    ctx.fillStyle = '#b9b3a4';
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(9, -12);
    ctx.lineTo(0, -8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- night light

let lightCanvas = null;
let lightCtx = null;

function getLightCanvas() {
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = VIEW_W;
    lightCanvas.height = VIEW_H;
    lightCtx = lightCanvas.getContext('2d');
  }
  return { c: lightCanvas, ctx: lightCtx };
}

function punchLight(ctx, x, y, radius, strength) {
  const g = ctx.createRadialGradient(x, y, 4, x, y, radius);
  g.addColorStop(0, `rgba(0,0,0,${strength})`);
  g.addColorStop(0.7, `rgba(0,0,0,${strength * 0.55})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawNight(ctx, game, cam) {
  const { world, player, inv } = game;
  const level = lightLevel(world);
  const darkness = (1 - level) * 0.92;
  if (darkness <= 0.01) return;
  const { c, ctx: lc } = getLightCanvas();
  lc.globalCompositeOperation = 'source-over';
  lc.clearRect(0, 0, VIEW_W, VIEW_H);
  lc.fillStyle = `rgba(8,10,32,${darkness})`;
  lc.fillRect(0, 0, VIEW_W, VIEW_H);
  lc.globalCompositeOperation = 'destination-out';
  const px = player.x - cam.x;
  const py = player.y - cam.y;
  const torch = hasTool(inv, 'torch');
  punchLight(lc, px, py, torch ? TORCH_RADIUS : LANTERN_RADIUS, 0.96);
  for (const s of world.structures) {
    if (s.kind === 'campfire') punchLight(lc, s.x - cam.x, s.y - cam.y, CAMPFIRE_RADIUS, 0.98);
    if (s.kind === 'shelter') punchLight(lc, s.x - cam.x, s.y - cam.y, 90, 0.7);
  }
  for (const r of world.resources) {
    if (r.kind === 'moonpetal') punchLight(lc, r.x - cam.x, r.y - cam.y, 60, 0.6);
  }
  ctx.drawImage(c, 0, 0);
  // Warm tint around the campfire so the light feels like fire, not a hole.
  for (const s of world.structures) {
    if (s.kind !== 'campfire') continue;
    const sx = s.x - cam.x;
    const sy = s.y - cam.y;
    const g = ctx.createRadialGradient(sx, sy - 8, 4, sx, sy - 8, 150);
    g.addColorStop(0, 'rgba(255,150,50,0.14)');
    g.addColorStop(1, 'rgba(255,150,50,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy - 8, 150, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---------------------------------------------------------------- weather

function drawRain(ctx, world) {
  if (!world.raining) return;
  ctx.strokeStyle = 'rgba(180,200,230,0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 130; i++) {
    const x = ((i * 97.3 + world.rainT * 620) % (VIEW_W + 60)) - 30;
    const y = ((i * 57.7 + world.rainT * 1150) % (VIEW_H + 60)) - 30;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 5, y + 14);
  }
  ctx.stroke();
}

function drawFireflies(ctx, world, cam) {
  if (!isNight(world)) return;
  for (let i = 0; i < 42; i++) {
    const bx = hash01(i * 3 + 1) * WORLD_PX_W;
    const by = hash01(i * 7 + 2) * WORLD_PX_H;
    const sx = bx - cam.x + Math.sin(world.time * 0.7 + i * 2.1) * 26;
    const sy = by - cam.y + Math.cos(world.time * 0.5 + i * 1.3) * 20;
    if (sx < 0 || sy < 0 || sx > VIEW_W || sy > VIEW_H) continue;
    const a = 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(world.time * 2.4 + i * 1.7));
    ctx.fillStyle = `rgba(220,255,140,${a})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStars(ctx, world) {
  if (!isNight(world)) return;
  const level = lightLevel(world);
  ctx.fillStyle = `rgba(255,255,255,${0.75 * (1 - level)})`;
  for (let i = 0; i < 70; i++) {
    const x = hash01(i * 5 + 11) * VIEW_W;
    const y = hash01(i * 9 + 23) * VIEW_H * 0.55;
    const tw = 0.5 + 0.5 * Math.sin(world.time * 1.8 + i);
    ctx.globalAlpha = 0.35 + 0.45 * tw * (1 - level);
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- HUD

function drawItemIcon(ctx, id, x, y, size) {
  const s = size / 16;
  ctx.save();
  ctx.translate(x, y);
  if (id === 'wood') {
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(-7 * s, -3 * s, 14 * s, 6 * s);
    ctx.fillStyle = '#c9a06a';
    ctx.beginPath();
    ctx.arc(7 * s, 0, 3 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'stone') {
    ctx.fillStyle = '#8d8d94';
    ctx.beginPath();
    ctx.moveTo(-6 * s, 4 * s);
    ctx.lineTo(-3 * s, -5 * s);
    ctx.lineTo(5 * s, -4 * s);
    ctx.lineTo(7 * s, 4 * s);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'berry') {
    ctx.fillStyle = '#c94f7c';
    ctx.beginPath();
    ctx.arc(-3 * s, 1 * s, 4 * s, 0, Math.PI * 2);
    ctx.arc(4 * s, -1 * s, 4 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'cooked') {
    ctx.fillStyle = '#e08a3c';
    ctx.beginPath();
    ctx.arc(0, 0, 5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(-8 * s, 6 * s);
    ctx.lineTo(8 * s, -6 * s);
    ctx.stroke();
  } else if (id === 'flint') {
    ctx.fillStyle = '#b9b3a4';
    ctx.beginPath();
    ctx.moveTo(0, -7 * s);
    ctx.lineTo(6 * s, 4 * s);
    ctx.lineTo(-5 * s, 5 * s);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'moonpetal') {
    ctx.fillStyle = '#c9b8ff';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * 4 * s, Math.sin(a) * 4 * s, 3 * s, 2 * s, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fff3c9';
    ctx.beginPath();
    ctx.arc(0, 0, 2 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'axe') {
    ctx.strokeStyle = '#6b4a26';
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(-4 * s, 7 * s);
    ctx.lineTo(4 * s, -5 * s);
    ctx.stroke();
    ctx.fillStyle = '#b9b3a4';
    ctx.beginPath();
    ctx.moveTo(4 * s, -7 * s);
    ctx.lineTo(9 * s, -2 * s);
    ctx.lineTo(4 * s, 1 * s);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'torch') {
    ctx.strokeStyle = '#6b4a26';
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(0, 7 * s);
    ctx.lineTo(0, -1 * s);
    ctx.stroke();
    ctx.fillStyle = '#ff9a3c';
    ctx.beginPath();
    ctx.arc(0, -4 * s, 4.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath();
    ctx.arc(0, -4 * s, 2 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawHeart(ctx, x, y, fill, size = 11) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 11, size / 11);
  ctx.beginPath();
  ctx.moveTo(0, 4);
  ctx.bezierCurveTo(-11, -4, -6, -11, 0, -5);
  ctx.bezierCurveTo(6, -11, 11, -4, 0, 4);
  ctx.closePath();
  ctx.fillStyle = fill > 0.66 ? '#ff5a6e' : fill > 0.33 ? '#ff8a7a' : '#3a2a2e';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function objectiveText(game) {
  const { world, player, inv } = game;
  const wood = inv ? countOf(inv, 'wood') : 0;
  const hasFire = world.structures.some((s) => s.kind === 'campfire');
  const hasShelter = world.structures.some((s) => s.kind === 'shelter');
  const hasAxe = inv ? hasTool(inv, 'axe') : false;
  if (player.dead) return '';
  if (!hasFire && wood < 5) return `Gather wood  ${wood}/5  —  craft a campfire before night`;
  if (!hasFire) return 'Press C — craft a Campfire before nightfall';
  if (isNight(world) && game.hounds.length > 0) return 'Night falls — drive off the Gloomhounds!';
  if (!hasAxe) return 'Craft a Wooden Axe (C) to chop faster';
  if (!hasShelter) return 'Build a Lean-to Shelter (C) to rest through the night';
  return `Survive the vale  —  Day ${world.day}`;
}

function countOf(inv, id) {
  let n = 0;
  for (const s of inv.slots) if (s && s.id === id) n += s.n;
  return n;
}

function drawHUD(ctx, game) {
  const { player, inv, world } = game;
  ctx.save();
  // Top-left panel: health, hunger, objective.
  ctx.fillStyle = 'rgba(12,16,12,0.62)';
  roundRect(ctx, 14, 12, 360, 92, 10);
  ctx.fill();
  // Hearts: 5 hearts, 20 hp each.
  for (let i = 0; i < 5; i++) {
    const fill = clamp((player.hp - i * 20) / 20, 0, 1);
    drawHeart(ctx, 40 + i * 30, 40, fill, 12);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = FONT(15, 700);
  ctx.textAlign = 'left';
  ctx.fillText(`${Math.ceil(player.hp)}`, 196, 45);
  // Hunger bar.
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, 26, 58, 200, 14, 7);
  ctx.fill();
  ctx.fillStyle = player.hunger < 25 ? '#ff8a3c' : '#e8b25c';
  roundRect(ctx, 26, 58, Math.max(4, (200 * player.hunger) / player.maxHunger), 14, 7);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = FONT(12, 700);
  ctx.fillText('HUNGER', 234, 70);
  // Objective line.
  ctx.font = FONT(14, 600);
  ctx.fillStyle = '#ffe9b0';
  ctx.fillText(objectiveText(game), 26, 94);

  // Top-right: day dial (sun/moon) + day counter.
  const cx = VIEW_W - 64;
  const cy = 56;
  ctx.fillStyle = 'rgba(12,16,12,0.62)';
  ctx.beginPath();
  ctx.arc(cx, cy, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 34, 0, Math.PI * 2);
  ctx.stroke();
  const t = cycleT(world);
  const ang = -Math.PI / 2 + t * Math.PI * 2;
  const ox = cx + Math.cos(ang) * 34;
  const oy = cy + Math.sin(ang) * 34;
  if (isNight(world)) {
    ctx.fillStyle = '#e8e4ff';
    ctx.beginPath();
    ctx.arc(ox, oy, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(12,16,12,0.62)';
    ctx.beginPath();
    ctx.arc(ox + 4, oy - 3, 7, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(ox, oy, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(ox + Math.cos(a) * 13, oy + Math.sin(a) * 13);
      ctx.lineTo(ox + Math.cos(a) * 17, oy + Math.sin(a) * 17);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = FONT(15, 700);
  ctx.textAlign = 'center';
  ctx.fillText(`Day ${world.day}`, cx, cy + 62);
  ctx.textAlign = 'left';

  // Bottom-center hotbar: 8 slots.
  const slot = 52;
  const gap = 6;
  const bw = INVENTORY_SLOTS * slot + (INVENTORY_SLOTS - 1) * gap;
  const bx = (VIEW_W - bw) / 2;
  const by = VIEW_H - slot - 16;
  for (let i = 0; i < INVENTORY_SLOTS; i++) {
    const x = bx + i * (slot + gap);
    const selected = inv.selected === i;
    ctx.fillStyle = selected ? 'rgba(255,215,106,0.9)' : 'rgba(12,16,12,0.66)';
    roundRect(ctx, x, by, slot, slot, 8);
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffd76a' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = selected ? 3 : 1.5;
    roundRect(ctx, x, by, slot, slot, 8);
    ctx.stroke();
    const item = inv.slots[i];
    if (item) {
      drawItemIcon(ctx, item.id, x + slot / 2, by + slot / 2 - 3, 26);
      if (item.n > 1) {
        ctx.fillStyle = '#ffffff';
        ctx.font = FONT(13, 700);
        ctx.textAlign = 'right';
        ctx.fillText(String(item.n), x + slot - 6, by + slot - 7);
        ctx.textAlign = 'left';
      }
    }
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = FONT(10, 600);
    ctx.fillText(String(i + 1), x + 6, by + 13);
  }

  // Bottom-left: controls hint.
  ctx.fillStyle = 'rgba(12,16,12,0.55)';
  roundRect(ctx, 14, VIEW_H - 46, 330, 32, 8);
  ctx.fill();
  ctx.fillStyle = '#dfe8d8';
  ctx.font = FONT(12, 600);
  ctx.fillText('WASD move · Click chop/attack · E gather · C craft · Space dodge', 26, VIEW_H - 25);

  // Craft menu.
  if (game.craftOpen) drawCraftMenu(ctx, game);
}

function drawCraftMenu(ctx, game) {
  const { inv } = game;
  const w = 460;
  const h = 34 + RECIPES.length * 62 + 30;
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2 - 40;
  ctx.fillStyle = 'rgba(10,14,10,0.88)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  ctx.font = FONT(19, 800);
  ctx.textAlign = 'center';
  ctx.fillText('CRAFT', VIEW_W / 2, y + 30);
  ctx.textAlign = 'left';
  RECIPES.forEach((r, i) => {
    const ry = y + 46 + i * 62;
    const afford = canCraft(inv, r);
    ctx.fillStyle = afford ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.03)';
    roundRect(ctx, x + 14, ry, w - 28, 54, 8);
    ctx.fill();
    drawItemIcon(ctx, r.id, x + 44, ry + 27, 30);
    ctx.fillStyle = afford ? '#ffffff' : '#9aa39a';
    ctx.font = FONT(15, 700);
    ctx.fillText(`${i + 1}. ${r.name}`, x + 66, ry + 22);
    ctx.fillStyle = '#c9d2c2';
    ctx.font = FONT(12, 600);
    ctx.fillText(r.desc, x + 66, ry + 40);
    ctx.fillStyle = afford ? '#ffd76a' : '#ff8a7a';
    ctx.font = FONT(12, 700);
    ctx.textAlign = 'right';
    ctx.fillText(costLabel(r), x + w - 26, ry + 22);
    ctx.textAlign = 'left';
  });
  ctx.fillStyle = '#c9d2c2';
  ctx.font = FONT(12, 600);
  ctx.textAlign = 'center';
  ctx.fillText('Press 1–5 to craft · C to close', VIEW_W / 2, y + h - 12);
  ctx.textAlign = 'left';
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---------------------------------------------------------------- overlays

function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(8,14,10,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#fff3d0';
  ctx.font = FONT(64, 900);
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 18;
  ctx.fillText('EMBERWILD', VIEW_W / 2, 250);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffd76a';
  ctx.font = FONT(26, 700);
  ctx.fillText('—  Warden of the Vale  —', VIEW_W / 2, 292);
  ctx.fillStyle = '#eef3e6';
  ctx.font = FONT(17, 600);
  ctx.fillText('Gather by day. Craft by the fire. Survive the Gloomhounds by night.', VIEW_W / 2, 350);
  ctx.fillStyle = '#ffd76a';
  ctx.font = FONT(18, 800);
  const pulse = 0.65 + 0.35 * Math.sin(game.world.time * 3);
  ctx.globalAlpha = pulse;
  ctx.fillText('Click or press Enter to begin', VIEW_W / 2, 420);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#dfe8d8';
  ctx.font = FONT(14, 600);
  ctx.fillText('WASD move · Mouse chop & attack · E gather · C craft · Space dodge · F roast berries', VIEW_W / 2, 470);
  ctx.fillText('Berries feed you. Moonpetals bloom only at night — if you dare.', VIEW_W / 2, 496);
  ctx.textAlign = 'left';
}

function drawGameOver(ctx, game) {
  ctx.fillStyle = 'rgba(10,4,6,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ff8a7a';
  ctx.font = FONT(52, 900);
  ctx.textAlign = 'center';
  ctx.fillText('THE VALE CLAIMS YOU', VIEW_W / 2, 280);
  ctx.fillStyle = '#f2ead8';
  ctx.font = FONT(20, 600);
  ctx.fillText(`You survived ${game.world.day - 1} ${game.world.day - 1 === 1 ? 'day' : 'days'} in the vale.`, VIEW_W / 2, 340);
  ctx.fillText(
    `${game.stats.gathered} resources gathered · ${game.stats.houndsDriven} hounds driven off · ${game.stats.crafted} things crafted`,
    VIEW_W / 2,
    378,
  );
  ctx.fillStyle = '#ffd76a';
  ctx.font = FONT(18, 800);
  ctx.fillText('Press R to wander the vale again', VIEW_W / 2, 440);
  ctx.textAlign = 'left';
}

// ---------------------------------------------------------------- the frame

export function render(ctx, game) {
  const { world, player, hounds } = game;
  const cam = cameraFor(game);
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);

  // Sky tint for the time of day (the world is drawn under it).
  drawTiles(ctx, world, cam);
  drawDecos(ctx, world, cam);
  drawResources(ctx, world, cam);
  drawStructures(ctx, world, cam);

  // Creatures, sorted with the player by depth.
  const actors = [
    ...hounds.filter((h) => !h.dead).map((h) => ({ y: h.y, draw: () => drawHound(ctx, h, cam, world.time, player.x) })),
    { y: player.y, draw: () => drawPlayer(ctx, player, cam, game.inv, world.time) },
  ].sort((a, b) => a.y - b.y);
  for (const a of actors) a.draw();

  // Floating pickup text.
  ctx.save();
  ctx.font = FONT(15, 800);
  ctx.textAlign = 'center';
  for (const f of game.floaters) {
    ctx.globalAlpha = clamp(f.life / 0.5, 0, 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x - cam.x, f.y - cam.y - (1.6 - f.life) * 26);
  }
  ctx.restore();

  drawStars(ctx, world);
  drawFireflies(ctx, world, cam);
  drawRain(ctx, world);
  drawNight(ctx, game, cam);

  // Hurt vignette.
  if (player.hurtT > 0) {
    ctx.fillStyle = `rgba(200,30,20,${0.22 * (player.hurtT / 0.35)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  if (!game.started) {
    drawTitle(ctx, game);
    return;
  }
  drawHUD(ctx, game);
  if (player.dead) drawGameOver(ctx, game);
}
