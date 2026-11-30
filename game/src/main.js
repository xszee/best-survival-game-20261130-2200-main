// Emberwild: Warden of the Vale — game loop and wiring.
// Live play runs on requestAnimationFrame; `?shot=<name>&seed=N` stages one
// frozen, deterministic frame for screenshots instead.

import { VIEW_W, VIEW_H, CYCLE_SECONDS, houndsForNight } from './config.js';
import { createGame } from './state.js';
import { createInput } from './input.js';
import { advanceTime, isNight } from './world.js';
import { updatePlayer, gatherAt, useSelected, cookAtFire, attackDamage } from './player.js';
import { updateHounds, spawnHounds, swingAtHounds } from './enemies.js';
import { craft, recipeById } from './crafting.js';
import { render } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') ?? '1', 10) || 1;
const shotName = params.get('shot');

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

const input = createInput(canvas);
let game = createGame(seed);
game.onDeath = () => {
  game.audio?.nightSting();
};

function restart() {
  game = createGame(seed);
  game.started = true;
  game.onDeath = () => {
    game.audio?.nightSting();
  };
}

// Convert a screen click to world coordinates through the camera.
function screenToWorld(game, sx, sy) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = VIEW_W / rect.width;
  const scaleY = VIEW_H / rect.height;
  const cam = game.cameraOverride ?? {
    x: Math.max(0, Math.min(2560 - VIEW_W, game.player.x - VIEW_W / 2)),
    y: Math.max(0, Math.min(2560 - VIEW_H, game.player.y - VIEW_H / 2)),
  };
  return { x: (sx - rect.left) * scaleX + cam.x, y: (sy - rect.top) * scaleY + cam.y };
}

function handleClick(game) {
  if (!game.started) {
    game.started = true;
    game.audio.ensure();
    return;
  }
  if (game.player.dead) return;
  const { x: wx, y: wy } = screenToWorld(game, input.mouseX, input.mouseY);
  const player = game.player;
  // A swing first: hounds in reach take the hit.
  const hitHound = swingAtHounds(game.hounds, wx, wy, attackDamage(game), game);
  if (!hitHound) gatherAt(player, wx, wy, game);
  else player.swingT = 0.45;
}

function handleKeys(game, dt) {
  if (input.consumeKey('Enter') && !game.started) {
    game.started = true;
    game.audio.ensure();
  }
  if (game.player.dead) {
    if (input.consume('restart')) restart();
    return;
  }
  if (input.consume('mute')) {
    const muted = game.audio.toggleMute();
    game.addFloater(game.player.x, game.player.y - 30, muted ? 'Muted' : 'Sound on', '#ffffff');
  }
  if (input.consume('craft')) game.craftOpen = !game.craftOpen;
  if (input.consumeKey('Escape')) game.craftOpen = false;
  const digit = input.consumeDigit();
  if (digit >= 0) {
    if (game.craftOpen) {
      const recipe = [null, 'axe', 'torch', 'campfire', 'spikes', 'shelter'][digit + 1];
      if (recipe) {
        const result = craft(recipe, game);
        if (result === 'cannot-afford') {
          game.addFloater(game.player.x, game.player.y - 30, 'Not enough resources', '#ff8a7a');
        } else if (result) {
          game.stats.crafted += 1;
        }
        if (recipe === 'campfire' || recipe === 'spikes' || recipe === 'shelter') game.craftOpen = false;
      }
    } else {
      game.inv.selected = digit;
    }
  }
  if (input.consume('use')) useSelected(game.player, game);
  if (input.consume('cook')) {
    const result = cookAtFire(game.player, game);
    if (result === 'no-berries') {
      game.addFloater(game.player.x, game.player.y - 30, 'No berries to roast', '#ff8a7a');
    }
  }
  if (input.clicked) handleClick(game);
}

function update(game, dt) {
  const { world, player } = game;
  handleKeys(game, dt);
  if (!game.started || player.dead) return;

  const nightBefore = isNight(world);
  advanceTime(world, dt, game.rng);
  const nightNow = isNight(world);

  // Dusk: the hunt begins. Dawn: the vale breathes again.
  if (!nightBefore && nightNow) {
    game.hounds = spawnHounds(world, player, houndsForNight(world.day), game.rng);
    game.audio.growl();
    game.audio.nightSting();
    game.addFloater(player.x, player.y - 44, 'Night falls — the Gloomhounds hunt!', '#c9b8ff');
  }
  if (nightBefore && !nightNow) {
    game.audio.dawn();
    game.addFloater(player.x, player.y - 44, `Dawn of day ${world.day}`, '#ffd76a');
  }

  updatePlayer(player, dt, input, world, game);
  game.hounds = updateHounds(game.hounds, dt, game, game.rng);

  for (const f of game.floaters) f.life -= dt;
  game.floaters = game.floaters.filter((f) => f.life > 0);
}

function frame(now) {
  const dt = Math.min(0.05, (now - (frame.last ?? now)) / 1000 || 0.016);
  frame.last = now;
  update(game, dt);
  render(ctx, game);
  input.endFrame();
  requestAnimationFrame(frame);
}

if (shotName) {
  // Screenshot mode: stage one frozen frame and hold it. The world clock
  // never advances, so the frame is identical on every run.
  game = stageShot(shotName, seed);
  game.audio = { ensure: () => {}, toggleMute: () => true };
  render(ctx, game);
  requestAnimationFrame(() => render(ctx, game));
} else {
  document.getElementById('hint').textContent =
    'WASD move · Click chop / attack · E gather · C craft · Q use item · F roast · Space dodge';
  requestAnimationFrame(frame);
}
