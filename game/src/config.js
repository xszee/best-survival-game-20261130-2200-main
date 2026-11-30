// Emberwild: Warden of the Vale — shared constants.
// Every number that tunes the game lives here so the rest of the code
// reads like the design document: gather, craft, survive the night.

export const TILE = 40;
export const WORLD_W = 64;
export const WORLD_H = 64;
export const WORLD_PX_W = WORLD_W * TILE;
export const WORLD_PX_H = WORLD_H * TILE;

export const VIEW_W = 1280;
export const VIEW_H = 800;

// A full day is 180 s of daylight and 90 s of night.
export const DAY_SECONDS = 180;
export const NIGHT_SECONDS = 90;
export const CYCLE_SECONDS = DAY_SECONDS + NIGHT_SECONDS;

export const PLAYER_SPEED = 175;
export const PLAYER_RADIUS = 14;
export const DODGE_SPEED = 430;
export const DODGE_TIME = 0.22;
export const DODGE_COOLDOWN = 0.9;
export const INTERACT_RANGE = 78;

export const START_HP = 100;
export const START_HUNGER = 100;
export const HUNGER_DRAIN_PER_S = 100 / 240; // empty belly after ~4 minutes
export const STARVE_DPS = 2;
export const HOUND_BITE_DAMAGE = 12;
export const HOUND_BITE_COOLDOWN = 1.1;
export const HOUND_SPEED = 118;
export const HOUND_HP = 30;
export const AXE_DAMAGE = 12;
export const HAND_DAMAGE = 6;
export const CHOP_TIME = 0.45; // seconds per swing

// Light radii (pixels) used by the night renderer and hound AI.
export const LANTERN_RADIUS = 150;
export const TORCH_RADIUS = 190;
export const CAMPFIRE_RADIUS = 230;
export const SHELTER_RADIUS = 120;

// Items the warden can carry. `icon` is a single glyph drawn in the HUD.
export const ITEMS = {
  wood: { name: 'Wood', icon: '🪵', color: '#8a5a2b' },
  stone: { name: 'Stone', icon: '🪨', color: '#8d8d94' },
  berry: { name: 'Berry', icon: '🫐', color: '#c94f7c' },
  cooked: { name: 'Roast Berry', icon: '🍢', color: '#e08a3c' },
  flint: { name: 'Flint', icon: '🔶', color: '#b9b3a4' },
  moonpetal: { name: 'Moonpetal', icon: '🌸', color: '#b9a7ff' },
  axe: { name: 'Wooden Axe', icon: '🪓', color: '#a06a35' },
  torch: { name: 'Torch', icon: '🔥', color: '#ff9a3c' },
};

export const INVENTORY_SLOTS = 8;

// Crafting recipes. `kind: 'item'` goes to the inventory, `kind: 'structure'`
// is placed in the world next to the warden. Every recipe spends wood, so the
// warden must choose: fire, spikes or shelter — never all three at once.
export const RECIPES = [
  {
    id: 'axe',
    name: 'Wooden Axe',
    desc: 'Chop twice as fast, hit twice as hard.',
    cost: { wood: 3, flint: 1 },
    kind: 'item',
    key: '1',
  },
  {
    id: 'torch',
    name: 'Torch',
    desc: 'A wide ring of light. Hounds keep their distance.',
    cost: { wood: 2, flint: 1 },
    kind: 'item',
    key: '2',
  },
  {
    id: 'campfire',
    name: 'Campfire',
    desc: 'Light, warmth and a place to roast berries. Hounds will not cross its glow.',
    cost: { wood: 5, stone: 3 },
    kind: 'structure',
    key: '3',
  },
  {
    id: 'spikes',
    name: 'Wooden Spikes',
    desc: 'A ring of sharp stakes that wounds any hound stepping on it.',
    cost: { wood: 4 },
    kind: 'structure',
    key: '4',
  },
  {
    id: 'shelter',
    name: 'Lean-to Shelter',
    desc: 'Rest inside at night: slow your hunger and mend your wounds.',
    cost: { wood: 8, stone: 2 },
    kind: 'structure',
    key: '5',
  },
];

// What a night is worth: hounds arrive in waves that grow with the day count.
export function houndsForNight(day) {
  return Math.min(2 + day, 6);
}

export const MOONPETAL_HEAL = 25;
export const BERRY_FOOD = 12;
export const COOKED_FOOD = 34;
export const SHELTER_HEAL_PER_S = 2.5;
export const CAMPFIRE_HEAL_PER_S = 1.0;
export const SPIKE_DAMAGE = 8;
export const SPIKE_HIT_COOLDOWN = 0.8;
