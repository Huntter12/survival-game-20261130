// The Warden's own movement: WASD velocity, a short Space dash, and the swing
// timer. Collision is soft: the player slides around trees, rocks and buildings.
import {
  DASH_COOLDOWN,
  DASH_SPEED,
  DASH_TIME,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  WORLD_H,
  WORLD_W,
} from './config.js';

function solidAt(s, x, y) {
  for (const n of s.nodes) {
    if (n.hp <= 0) continue;
    if (n.kind === 'tree' || n.kind === 'rock') {
      const dx = x - n.x;
      const dy = y - n.y;
      const r = n.kind === 'tree' ? 20 : 24;
      if (dx * dx + dy * dy < (r + PLAYER_RADIUS) * (r + PLAYER_RADIUS)) return true;
    }
  }
  for (const b of s.buildings) {
    const dx = x - b.x;
    const dy = y - b.y;
    const r = b.kind === 'spike' ? 26 : 22;
    if (dx * dx + dy * dy < (r + PLAYER_RADIUS) * (r + PLAYER_RADIUS)) return true;
  }
  return false;
}

export function updatePlayer(s, input, dt) {
  const p = s.player;
  const dir = input.move ?? { x: 0, y: 0 };
  p.moving = dir.x !== 0 || dir.y !== 0;
  if (p.moving) p.facing = Math.atan2(dir.y, dir.x);

  // Dash: a burst in the current move (or facing) direction.
  if (input.dash && p.dashCd <= 0 && p.dashT <= 0) {
    p.dashT = DASH_TIME;
    p.dashCd = DASH_COOLDOWN;
    s.events.push('dash');
  }
  let speed = PLAYER_SPEED;
  let mx = dir.x;
  let my = dir.y;
  if (p.dashT > 0) {
    p.dashT -= dt;
    speed = DASH_SPEED;
    if (!p.moving) {
      mx = Math.cos(p.facing);
      my = Math.sin(p.facing);
    }
  }
  const nx = p.x + mx * speed * dt;
  const ny = p.y + my * speed * dt;
  if (!solidAt(s, nx, p.y)) p.x = nx;
  if (!solidAt(s, p.x, ny)) p.y = ny;
  p.x = Math.max(PLAYER_RADIUS + 4, Math.min(WORLD_W - PLAYER_RADIUS - 4, p.x));
  p.y = Math.max(PLAYER_RADIUS + 4, Math.min(WORLD_H - PLAYER_RADIUS - 4, p.y));
  if (p.moving) p.walkPhase += dt * 11;
  if (p.swingT > 0) p.swingT -= dt;
}
