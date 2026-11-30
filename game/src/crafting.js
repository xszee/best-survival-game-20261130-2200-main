// Emberwild — crafting: the warden's trade-offs. Wood is the one resource
// every recipe wants, so each craft is a choice against the others.

import { RECIPES } from './config.js';
import { hasItems, removeItem, addItem } from './inventory.js';

export function recipeById(id) {
  return RECIPES.find((r) => r.id === id);
}

export function canCraft(inv, recipe) {
  return hasItems(inv, recipe.cost);
}

// Craft a recipe. Items land in the pack; structures rise in the world
// beside the warden. Returns a short event string or null.
export function craft(recipeId, game) {
  const recipe = recipeById(recipeId);
  if (!recipe) return null;
  if (!canCraft(game.inv, recipe)) return 'cannot-afford';
  for (const [id, n] of Object.entries(recipe.cost)) removeItem(game.inv, id, n);

  if (recipe.kind === 'item') {
    addItem(game.inv, recipe.id, 1);
    game.audio?.craft();
    game.addFloater(game.player.x, game.player.y - 30, `Crafted ${recipe.name}`, '#ffd76a');
    return `crafted-${recipe.id}`;
  }

  // Structures are placed in a small arc in front of the warden.
  const a = game.player.facing > 0 ? 0 : Math.PI;
  const px = game.player.x + Math.cos(a) * 64;
  const py = game.player.y + Math.sin(a) * 40 + 30;
  const structure = { kind: recipe.id, x: px, y: py, born: game.world.time };
  game.world.structures.push(structure);
  game.audio?.craft();
  game.addFloater(px, py - 30, `Built ${recipe.name}`, '#ffd76a');
  return `built-${recipe.id}`;
}

// A one-line cost label for the HUD, e.g. "5 wood · 3 stone".
export function costLabel(recipe) {
  return Object.entries(recipe.cost)
    .map(([id, n]) => `${n} ${id}`)
    .join(' · ');
}
