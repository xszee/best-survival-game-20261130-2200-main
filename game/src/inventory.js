// Emberwild — the warden's pack: eight slots, counts, and the hotbar.
// Items stack; tools (axe, torch) are single items that also act as flags.

import { INVENTORY_SLOTS } from './config.js';

export function createInventory() {
  return {
    slots: Array.from({ length: INVENTORY_SLOTS }, () => null),
    selected: 0,
  };
}

export function countItem(inv, id) {
  let n = 0;
  for (const s of inv.slots) if (s && s.id === id) n += s.n;
  return n;
}

export function hasItems(inv, cost) {
  for (const [id, n] of Object.entries(cost)) {
    if (countItem(inv, id) < n) return false;
  }
  return true;
}

export function addItem(inv, id, n = 1) {
  for (const s of inv.slots) {
    if (s && s.id === id) {
      s.n += n;
      return true;
    }
  }
  for (let i = 0; i < inv.slots.length; i++) {
    if (inv.slots[i] === null) {
      inv.slots[i] = { id, n };
      return true;
    }
  }
  return false; // pack full
}

export function removeItem(inv, id, n = 1) {
  let left = n;
  for (let i = 0; i < inv.slots.length && left > 0; i++) {
    const s = inv.slots[i];
    if (s && s.id === id) {
      const take = Math.min(s.n, left);
      s.n -= take;
      left -= take;
      if (s.n === 0) inv.slots[i] = null;
    }
  }
  return left === 0;
}

export function selectedItem(inv) {
  return inv.slots[inv.selected];
}

export function hasTool(inv, id) {
  return countItem(inv, id) > 0;
}
