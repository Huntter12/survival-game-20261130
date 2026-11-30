// Crafting recipes: what each craft needs, what it makes, and whether it needs a
// lit campfire nearby. Buildings are placed beside the player when crafted.
import { FOOD } from './config.js';

export const RECIPES = [
  {
    id: 'torch',
    name: 'Torch',
    desc: 'A bound ember-flame. Carried light keeps wisps at bay.',
    cost: { wood: 2, fiber: 1 },
    gives: { torch: 1 },
    kind: 'item',
  },
  {
    id: 'campfire',
    name: 'Campfire',
    desc: 'Stone ring, warm light. Rest near it to mend while fed.',
    cost: { stone: 3, wood: 3 },
    gives: {},
    kind: 'building',
    building: 'campfire',
  },
  {
    id: 'lantern',
    name: 'Lantern Post',
    desc: 'An ember-shard lantern. Its light is a safe zone at night.',
    cost: { wood: 2, ember: 2 },
    gives: {},
    kind: 'building',
    building: 'lantern',
  },
  {
    id: 'spike',
    name: 'Spike Wall',
    desc: 'Sharpened stakes. Wisps and boars bleed on it.',
    cost: { wood: 3, stone: 2 },
    gives: {},
    kind: 'building',
    building: 'spike',
  },
  {
    id: 'meal',
    name: 'Cooked Meal',
    desc: 'Berries roasted over a lit campfire. Hearty fare.',
    cost: { berries: 3 },
    gives: { meal: 1 },
    kind: 'item',
    needsFire: true,
  },
  {
    id: 'bandage',
    name: 'Bandage',
    desc: 'Fiber and crushed berries. Mends wounds on the spot.',
    cost: { fiber: 2, berries: 1 },
    gives: { bandage: 1 },
    kind: 'item',
  },
];

export const ITEM_LABELS = {
  wood: 'Wood',
  stone: 'Stone',
  ember: 'Ember Shard',
  berries: 'Berries',
  fiber: 'Fiber',
  meat: 'Boar Meat',
  meal: 'Cooked Meal',
  bandage: 'Bandage',
  torch: 'Torch',
};

/** Whether the player can afford `recipe` right now (and stands by fire if needed). */
export function canCraft(recipe, state) {
  const inv = state.player.inv;
  for (const [item, count] of Object.entries(recipe.cost)) {
    if ((inv[item] ?? 0) < count) return false;
  }
  if (recipe.needsFire && !nearLitFire(state)) return false;
  return true;
}

/** True when a lit campfire stands within reach of the player. */
export function nearLitFire(state) {
  const p = state.player;
  for (const b of state.buildings) {
    if (b.kind === 'campfire' && b.lit) {
      const dx = b.x - p.x;
      const dy = b.y - p.y;
      if (dx * dx + dy * dy < 240 * 240) return true;
    }
  }
  return false;
}

/**
 * Craft `recipe` for the player: pay the cost, grant the item or raise the
 * building beside the player. Returns 'ok', 'poor' (cannot afford) or 'nofire'.
 */
export function craft(recipe, state) {
  if (recipe.needsFire && !nearLitFire(state)) return 'nofire';
  const inv = state.player.inv;
  for (const [item, count] of Object.entries(recipe.cost)) {
    if ((inv[item] ?? 0) < count) return 'poor';
  }
  for (const [item, count] of Object.entries(recipe.cost)) inv[item] -= count;
  for (const [item, count] of Object.entries(recipe.gives)) {
    inv[item] = (inv[item] ?? 0) + count;
  }
  if (recipe.kind === 'building') {
    const p = state.player;
    const angle = p.facing + Math.PI / 2;
    const bx = p.x + Math.cos(angle) * 64;
    const by = p.y + Math.sin(angle) * 64;
    const building = {
      kind: recipe.building,
      x: Math.max(60, Math.min(2340, bx)),
      y: Math.max(60, Math.min(1740, by)),
      hp: recipe.building === 'spike' ? 60 : Infinity,
      lit: recipe.building !== 'spike',
      flicker: 0,
    };
    state.buildings.push(building);
    if (recipe.building === 'lantern') state.player.lanterns += 1;
  }
  state.stats.crafted += 1;
  return 'ok';
}

/** Eat or use an inventory item. Returns a short event name or null. */
export function useItem(item, state) {
  const p = state.player;
  const inv = p.inv;
  if ((inv[item] ?? 0) <= 0) return null;
  if (item === 'berries' || item === 'meat' || item === 'meal') {
    if (p.hunger >= 100) return 'full';
    inv[item] -= 1;
    p.hunger = Math.min(100, p.hunger + FOOD[item]);
    return 'eat';
  }
  if (item === 'bandage') {
    if (p.hp >= 100) return 'full';
    inv[item] -= 1;
    p.hp = Math.min(100, p.hp + 30);
    return 'heal';
  }
  return null;
}
