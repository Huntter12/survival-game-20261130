// Creatures: Gloomwisps that hunt at night but fear the light, and the Cinder
// Boar that wanders by day and charges when cornered. Both are pure state
// machines over the shared world state.
import {
  BOAR_CHARGE_SPEED,
  BOAR_HP,
  BOAR_SPEED,
  BOAR_TOUCH,
  WISP_HP,
  WISP_SPEED,
  WISP_TOUCH,
  WORLD_H,
  WORLD_W,
} from './config.js';

export function spawnWisp(s) {
  const p = s.player;
  // Spawn out in the dark, away from every light, at a random bearing.
  for (let tries = 0; tries < 12; tries += 1) {
    const angle = s.rng.range(0, Math.PI * 2);
    const dist = s.rng.range(420, 640);
    const x = p.x + Math.cos(angle) * dist;
    const y = p.y + Math.sin(angle) * dist;
    if (x < 60 || x > WORLD_W - 60 || y < 60 || y > WORLD_H - 60) continue;
    if (s.rng.next() < 0.5 && isLitSpot(s, x, y)) continue;
    s.creatures.push({
      kind: 'wisp',
      x,
      y,
      hp: WISP_HP,
      phase: s.rng.range(0, Math.PI * 2),
      hitT: 0,
      touchCd: 0,
      vx: 0,
      vy: 0,
    });
    return;
  }
}

export function spawnBoar(s) {
  const p = s.player;
  const angle = s.rng.range(0, Math.PI * 2);
  const dist = s.rng.range(480, 700);
  s.creatures.push({
    kind: 'boar',
    x: Math.max(80, Math.min(WORLD_W - 80, p.x + Math.cos(angle) * dist)),
    y: Math.max(80, Math.min(WORLD_H - 80, p.y + Math.sin(angle) * dist)),
    hp: BOAR_HP,
    state: 'wander',
    stateT: s.rng.range(2, 5),
    dir: s.rng.range(0, Math.PI * 2),
    hitT: 0,
    touchCd: 0,
    vx: 0,
    vy: 0,
  });
}

function isLitSpot(s, x, y) {
  // Local light check without depending on the world's method (keeps this file standalone).
  const p = s.player;
  if (p.torchLit && (p.inv.torch ?? 0) > 0) {
    const dx = x - p.x;
    const dy = y - p.y;
    if (dx * dx + dy * dy < 150 * 150) return true;
  }
  for (const b of s.buildings) {
    if (!b.lit) continue;
    const r = b.kind === 'campfire' ? 210 : 185;
    const dx = x - b.x;
    const dy = y - b.y;
    if (dx * dx + dy * dy < r * r) return true;
  }
  return false;
}

function touchPlayer(s, c, amount, dt) {
  const p = s.player;
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  const d = Math.hypot(dx, dy);
  if (d < 30 && c.touchCd <= 0) {
    c.touchCd = 1.1;
    // Damage goes through the world's hurt path so knockback and death agree.
    s._hurt(amount, c.x, c.y);
  }
  if (c.touchCd > 0) c.touchCd -= dt;
  if (c.hitT > 0) c.hitT -= dt;
}

function updateWisp(s, c, dt) {
  const p = s.player;
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  const d = Math.hypot(dx, dy) || 1;
  c.phase += dt * 2.2;
  const inLight = isLitSpot(s, c.x, c.y);
  // Wisps drift toward the Warden but will not enter the light: at the edge they
  // circle, waiting for the flame to die.
  let speed = WISP_SPEED;
  let tx = dx / d;
  let ty = dy / d;
  if (inLight) {
    tx = -dx / d;
    ty = -dy / d;
    speed = WISP_SPEED * 0.7;
  } else if (d < 130) {
    // Close in: orbit so a careless swing can still miss.
    tx = -dy / d;
    ty = dx / d;
  }
  const wob = Math.sin(c.phase) * 0.5;
  c.x += (tx + -ty * wob * 0.4) * speed * dt;
  c.y += (ty + tx * wob * 0.4) * speed * dt;
  c.x = Math.max(30, Math.min(WORLD_W - 30, c.x));
  c.y = Math.max(30, Math.min(WORLD_H - 30, c.y));
  touchPlayer(s, c, WISP_TOUCH, dt);
}

function updateBoar(s, c, dt) {
  const p = s.player;
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  const d = Math.hypot(dx, dy) || 1;
  c.stateT -= dt;
  if (c.state === 'wander') {
    c.x += Math.cos(c.dir) * BOAR_SPEED * dt;
    c.y += Math.sin(c.dir) * BOAR_SPEED * dt;
    if (c.stateT <= 0) {
      c.dir = s.rng.range(0, Math.PI * 2);
      c.stateT = s.rng.range(2, 5);
    }
    if (d < 210) {
      c.state = 'charge';
      c.stateT = 1.4;
    }
  } else if (c.state === 'charge') {
    c.x += (dx / d) * BOAR_CHARGE_SPEED * dt;
    c.y += (dy / d) * BOAR_CHARGE_SPEED * dt;
    if (c.stateT <= 0 || d > 420) {
      c.state = 'wander';
      c.stateT = s.rng.range(2, 4);
    }
  }
  c.x = Math.max(30, Math.min(WORLD_W - 30, c.x));
  c.y = Math.max(30, Math.min(WORLD_H - 30, c.y));
  // Spike walls bleed anything that blunders into them.
  for (const b of s.buildings) {
    if (b.kind !== 'spike') continue;
    const bx = c.x - b.x;
    const by = c.y - b.y;
    if (bx * bx + by * by < 34 * 34) {
      c.hp -= 8 * dt;
      c.x += (bx / (Math.hypot(bx, by) || 1)) * 60 * dt;
      c.y += (by / (Math.hypot(bx, by) || 1)) * 60 * dt;
      if (c.hp <= 0) {
        s.creatures.splice(s.creatures.indexOf(c), 1);
        s.stats.kills += 1;
        s.events.push('boarDie');
        p.inv.meat = (p.inv.meat ?? 0) + 3;
        s.floats.push({ x: c.x, y: c.y - 10, text: '+3 meat', life: 1.2, color: '#e8c39a' });
        return;
      }
    }
  }
  touchPlayer(s, c, BOAR_TOUCH, dt);
}

export function updateCreatures(s, dt) {
  for (let i = s.creatures.length - 1; i >= 0; i -= 1) {
    const c = s.creatures[i];
    if (c.kind === 'wisp') updateWisp(s, c, dt);
    else updateBoar(s, c, dt);
  }
  // Wisps melt away once morning is fully light (not at dusk, when they gather).
  if (s.time < 70) {
    for (let i = s.creatures.length - 1; i >= 0; i -= 1) {
      if (s.creatures[i].kind === 'wisp') s.creatures.splice(i, 1);
    }
  }
}
