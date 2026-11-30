// Screenshot staging: ?shot=day|dusk|night|craft plays the real rules forward
// from a fresh seeded world, steered by a simple autopilot, so each frame is
// what a short game really looks like and the same seed always gives the same
// frame. Scenes are staged (inventory, buildings, time of day) and then the
// autopilot runs a few seconds so poses, wisps and flames are alive.
import { DAY_LEN, STEP } from './config.js';
import { NODE_DEFS } from './config.js';
import { SCREEN_PLAY } from './render.js';

const SAMPLE = STEP;

function nearestNode(s, kind) {
  const p = s.player;
  let best = null;
  let bestD = Infinity;
  for (const n of s.nodes) {
    if (n.hp <= 0) continue;
    if (kind && n.kind !== kind) continue;
    const d = Math.hypot(n.x - p.x, n.y - p.y);
    if (d < bestD) {
      best = n;
      bestD = d;
    }
  }
  return best ? { node: best, dist: bestD } : null;
}

function nearestCreature(s, kind) {
  const p = s.player;
  let best = null;
  let bestD = Infinity;
  for (const c of s.creatures) {
    if (kind && c.kind !== kind) continue;
    const d = Math.hypot(c.x - p.x, c.y - p.y);
    if (d < bestD) {
      best = c;
      bestD = d;
    }
  }
  return best ? { creature: best, dist: bestD } : null;
}

function nearestLight(s) {
  const p = s.player;
  let best = null;
  let bestD = Infinity;
  for (const b of s.buildings) {
    if (!b.lit) continue;
    const d = Math.hypot(b.x - p.x, b.y - p.y);
    if (d < bestD) {
      best = b;
      bestD = d;
    }
  }
  return best ? { building: best, dist: bestD } : null;
}

/** One autopilot step: gather by day, fight or shelter by night. */
function autopilot(s) {
  const p = s.player;
  const input = { move: { x: 0, y: 0 }, attack: false, attackX: p.x, attackY: p.y, dash: false };
  const night = s.time >= DAY_LEN;
  const wisp = nearestCreature(s, 'wisp');
  if (night && wisp && wisp.dist < 120) {
    // Swing at the closest wisp.
    input.attack = true;
    input.attackX = wisp.creature.x;
    input.attackY = wisp.creature.y;
    return input;
  }
  if (night) {
    const light = nearestLight(s);
    if (light && light.dist > 90) {
      const dx = light.building.x - p.x;
      const dy = light.building.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      input.move = { x: dx / d, y: dy / d };
      return input;
    }
    if (wisp) {
      input.attack = true;
      input.attackX = wisp.creature.x;
      input.attackY = wisp.creature.y;
      return input;
    }
  }
  // Daytime: walk to the nearest gatherable node and chop it.
  const target = nearestNode(s);
  if (!target) return input;
  if (target.dist < 80) {
    input.attack = true;
    input.attackX = target.node.x;
    input.attackY = target.node.y;
    p.facing = Math.atan2(target.node.y - p.y, target.node.x - p.x);
  } else {
    const dx = target.node.x - p.x;
    const dy = target.node.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    input.move = { x: dx / d, y: dy / d };
  }
  // Eat when hungry and berries are at hand.
  if (p.hunger < 55 && (p.inv.berries ?? 0) > 0) {
    p.inv.berries -= 1;
    p.hunger = Math.min(100, p.hunger + 18);
  }
  return input;
}

function runSeconds(world, seconds) {
  const steps = Math.round(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    world.step(SAMPLE, autopilot(world.state));
    if (world.state.over) break;
  }
}

function stockInventory(s, inv) {
  Object.assign(s.player.inv, inv);
}

function raiseBuilding(s, kind, dx, dy) {
  const p = s.player;
  s.buildings.push({
    kind,
    x: Math.max(60, Math.min(2340, p.x + dx)),
    y: Math.max(60, Math.min(1740, p.y + dy)),
    hp: kind === 'spike' ? 60 : Infinity,
    lit: kind !== 'spike',
    flicker: 0,
  });
  if (kind === 'lantern') p.lanterns += 1;
}

function placeWisps(s, count, minDist, maxDist) {
  const p = s.player;
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + 0.5;
    const dist = s.rng.range(minDist, maxDist);
    s.creatures.push({
      kind: 'wisp',
      x: Math.max(60, Math.min(2340, p.x + Math.cos(angle) * dist)),
      y: Math.max(60, Math.min(1740, p.y + Math.sin(angle) * dist)),
      hp: 30,
      phase: s.rng.range(0, Math.PI * 2),
      hitT: 0,
      touchCd: 0,
      vx: 0,
      vy: 0,
    });
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Scenes: day (morning gathering), dusk (cover: lantern lit, wisps at the
 * treeline, campfire and wall), night (combat in the dark), craft (menu open).
 */
export function stageShot(name, world) {
  const s = world.reset();
  const p = s.player;
  if (name === 'dusk') {
    s.time = 82;
    s.daylight = 0.35;
    p.x = 1180;
    p.y = 880;
    p.hp = 86;
    p.hunger = 62;
    stockInventory(s, { wood: 8, stone: 6, ember: 4, berries: 5, fiber: 4, meal: 1, bandage: 1, torch: 2 });
    raiseBuilding(s, 'campfire', 120, 60);
    raiseBuilding(s, 'lantern', -140, -70);
    raiseBuilding(s, 'spike', 60, 110);
    raiseBuilding(s, 'spike', -30, 120);
    placeWisps(s, 5, 300, 430);
    s.message = 'Night falls — the Gloomwisps are coming. Stay in the light.';
    s.messageT = 5;
    runSeconds(world, 2.5);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'night') {
    s.time = 118;
    s.daylight = 0.08;
    s.wasNight = true;
    p.x = 1200;
    p.y = 900;
    p.hp = 72;
    p.hunger = 48;
    stockInventory(s, { wood: 5, stone: 4, ember: 3, berries: 3, fiber: 2, meal: 1, bandage: 2, torch: 2 });
    raiseBuilding(s, 'campfire', 90, 80);
    raiseBuilding(s, 'lantern', -120, -40);
    placeWisps(s, 6, 180, 380);
    runSeconds(world, 3);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'craft') {
    s.time = 42;
    s.daylight = 1;
    p.x = 1200;
    p.y = 900;
    p.hp = 94;
    p.hunger = 71;
    stockInventory(s, { wood: 9, stone: 7, ember: 5, berries: 8, fiber: 6, meal: 1, bandage: 1, torch: 2 });
    raiseBuilding(s, 'campfire', 110, 70);
    raiseBuilding(s, 'lantern', -130, -60);
    s.craftOpen = true;
    s.craftSelected = 2;
    runSeconds(world, 1.5);
    s.craftOpen = true;
    return { screen: SCREEN_PLAY };
  }
  // Default: day.
  s.time = 26;
  s.daylight = 1;
  p.hunger = 84;
  runSeconds(world, 16);
  return { screen: SCREEN_PLAY };
}
