// The world: its state, its generation, and one fixed step of the real rules.
// Player movement lives in player.js, creature behaviour in creatures.js; this
// file owns time, hunger, gathering, combat resolution and spawning.
import {
  BANDAGE_HEAL,
  BOAR_TOUCH,
  CAMPFIRE_REGEN,
  CYCLE_LEN,
  DAY_LEN,
  DASH_COOLDOWN,
  DASH_TIME,
  FOOD,
  GATHER_RANGE,
  HUNGER_DRAIN,
  HURT_COOLDOWN,
  LIGHT_CAMPFIRE,
  LIGHT_LANTERN,
  LIGHT_TORCH,
  NIGHT_LEN,
  NODE_DEFS,
  PLAYER_SPEED,
  STARVE_DRAIN,
  STEP,
  SWING_ARC,
  SWING_COOLDOWN,
  SWING_RANGE,
  WISP_SPAWN_INTERVAL,
  WORLD_H,
  WORLD_W,
} from './config.js';
import { updatePlayer } from './player.js';
import { spawnBoar, spawnWisp, updateCreatures } from './creatures.js';
import { nearLitFire } from './crafting.js';

export const EVENT_OVER = 1;

/** Daylight 0..1 at a time-of-cycle: full day, dusk ramp, dark night, dawn ramp. */
export function daylightAt(time) {
  if (time < 70) return 1;
  if (time < DAY_LEN) return 1 - ((time - 70) / 20) * 0.92;
  if (time < DAY_LEN + NIGHT_LEN - 8) return 0.08;
  const into = time - (DAY_LEN + NIGHT_LEN - 8);
  return 0.08 + (into / 8) * 0.92;
}

export function isNight(time) {
  return time >= DAY_LEN;
}

function scatter(rng, count, minX, maxX, minY, maxY, keepOut) {
  const spots = [];
  let guard = 0;
  while (spots.length < count && guard < count * 40) {
    guard += 1;
    const x = rng.range(minX, maxX);
    const y = rng.range(minY, maxY);
    if (keepOut && keepOut(x, y)) continue;
    if (spots.some((s) => (s.x - x) ** 2 + (s.y - y) ** 2 < 90 * 90)) continue;
    spots.push({ x, y });
  }
  return spots;
}

export function createWorld(rng) {
  const world = {
    rng,
    state: null,
    reset() {
      const pond = { x: 1780, y: 1240, rx: 250, ry: 160 };
      const keepOut = (x, y) => {
        const dx = (x - pond.x) / pond.rx;
        const dy = (y - pond.y) / pond.ry;
        if (dx * dx + dy * dy < 1.3) return true;
        if ((x - 1200) ** 2 + (y - 900) ** 2 < 220 * 220) return true;
        return false;
      };
      const nodes = [];
      const kinds = [
        ['tree', 26],
        ['rock', 16],
        ['bush', 12],
        ['vent', 8],
        ['grass', 24],
      ];
      for (const [kind, count] of kinds) {
        for (const spot of scatter(rng, count, 90, WORLD_W - 90, 90, WORLD_H - 90, keepOut)) {
          nodes.push({ kind, x: spot.x, y: spot.y, hp: NODE_DEFS[kind].hits, maxHp: NODE_DEFS[kind].hits, respawn: 0, wobble: rng.range(0, Math.PI * 2) });
        }
      }
      const decor = [];
      for (let i = 0; i < 26; i += 1) {
        decor.push({ x: rng.range(60, WORLD_W - 60), y: rng.range(60, WORLD_H - 60), kind: 'patch', s: rng.range(0.7, 1.6), shade: rng.next() < 0.5 ? 'dark' : 'light' });
      }
      for (let i = 0; i < 220; i += 1) {
        decor.push({ x: rng.range(40, WORLD_W - 40), y: rng.range(40, WORLD_H - 40), kind: rng.pick(['tuft', 'pebble', 'ash', 'flower']), s: rng.range(0.6, 1.4) });
      }
      world.state = {
        seed: 1,
        rng,
        time: 8,
        day: 1,
        daylight: 1,
        wasNight: false,
        player: {
          x: 1200,
          y: 900,
          vx: 0,
          vy: 0,
          facing: -Math.PI / 2,
          hp: 100,
          hunger: 100,
          inv: { wood: 0, stone: 0, ember: 0, berries: 2, fiber: 0, meat: 0, meal: 0, bandage: 0, torch: 1 },
          selected: 0,
          torchLit: true,
          dashT: 0,
          dashCd: 0,
          swingT: 0,
          swingCd: 0,
          hurtT: 0,
          lanterns: 0,
          moving: false,
          walkPhase: 0,
        },
        nodes,
        decor,
        pond,
        buildings: [],
        creatures: [],
        particles: [],
        floats: [],
        events: [],
        wispTimer: 4,
        boarTimer: 22,
        message: '',
        messageT: 0,
        craftOpen: false,
        stats: { gathered: 0, crafted: 0, kills: 0, nights: 0 },
        over: false,
        started: false,
      };
      // Creatures hurt the player through the world's own hurt path.
      world.state._hurt = (amount, x, y) => world.hurtPlayer(amount, x, y);
      return world.state;
    },

    /** Advance the world one fixed step. `input` carries movement, aim and actions. */
    step(dt, input) {
      const s = world.state;
      if (s.over) return EVENT_OVER;
      const p = s.player;

      // Time of day.
      const prevTime = s.time;
      s.time += dt;
      if (s.time >= CYCLE_LEN) {
        s.time -= CYCLE_LEN;
        s.day += 1;
        s.events.push('dawn');
      }
      s.daylight = daylightAt(s.time);
      const night = isNight(s.time);
      if (night && !s.wasNight) {
        s.events.push('nightfall');
        s.stats.nights += 1;
        s.message = 'Night falls — the Gloomwisps are coming. Stay in the light.';
        s.messageT = 5;
      }
      s.wasNight = night;

      // Hunger and health.
      p.hunger = Math.max(0, p.hunger - HUNGER_DRAIN * dt);
      if (p.hunger <= 0) p.hp -= STARVE_DRAIN * dt;
      else if (nearLitFire(s) && p.hunger > 45) p.hp = Math.min(100, p.hp + CAMPFIRE_REGEN * dt);
      if (p.hp <= 0) {
        p.hp = 0;
        s.over = true;
        s.events.push('over');
        return EVENT_OVER;
      }

      // Player movement, dash and swing.
      updatePlayer(s, input, dt);
      if (input.attack) world.swing(p, input.attackX, input.attackY);

      // Creatures and spawning.
      updateCreatures(s, dt);
      if (night) {
        s.wispTimer -= dt;
        const cap = 3 + s.day;
        const wisps = s.creatures.filter((c) => c.kind === 'wisp').length;
        if (s.wispTimer <= 0 && wisps < cap) {
          spawnWisp(s);
          s.wispTimer = WISP_SPAWN_INTERVAL + s.rng.range(0, 1.2);
        }
      } else {
        s.boarTimer -= dt;
        const boars = s.creatures.filter((c) => c.kind === 'boar').length;
        if (s.boarTimer <= 0 && boars < Math.min(2, s.day)) {
          spawnBoar(s);
          s.boarTimer = 26 + s.rng.range(0, 14);
        }
      }

      // Node regrowth.
      for (const n of s.nodes) {
        if (n.hp <= 0) {
          n.respawn -= dt;
          if (n.respawn <= 0) n.hp = n.maxHp;
        }
      }

      // Particles: drifting ash and embers, always; brighter at night.
      if (s.rng.next() < dt * 14) {
        s.particles.push({
          x: p.x + s.rng.range(-560, 560),
          y: p.y + s.rng.range(-360, 360),
          vx: s.rng.range(-14, 6),
          vy: s.rng.range(6, 26),
          life: s.rng.range(2, 5),
          maxLife: 5,
          kind: s.rng.next() < 0.25 ? 'ember' : 'ash',
          size: s.rng.range(1.5, 3.5),
        });
      }
      for (let i = s.particles.length - 1; i >= 0; i -= 1) {
        const pt = s.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) s.particles.splice(i, 1);
      }
      if (s.particles.length > 140) s.particles.splice(0, s.particles.length - 140);

      // Floating pickup text.
      for (let i = s.floats.length - 1; i >= 0; i -= 1) {
        const f = s.floats[i];
        f.y -= 26 * dt;
        f.life -= dt;
        if (f.life <= 0) s.floats.splice(i, 1);
      }
      if (s.messageT > 0) s.messageT -= dt;
      if (p.hurtT > 0) p.hurtT -= dt;
      if (p.swingCd > 0) p.swingCd -= dt;
      if (p.dashCd > 0) p.dashCd -= dt;
      return 0;
    },

    /** Swing the torch/axe at a world point: gather nodes, hurt creatures. */
    swing(p, tx, ty) {
      const s = world.state;
      if (p.swingCd > 0) return;
      p.swingCd = SWING_COOLDOWN;
      p.swingT = 0.22;
      p.facing = Math.atan2(ty - p.y, tx - p.x);
      let hitSomething = false;
      // Creatures first: nearest in the swing arc.
      let best = null;
      let bestD = Infinity;
      for (const c of s.creatures) {
        const dx = c.x - p.x;
        const dy = c.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d > SWING_RANGE + 14) continue;
        const ang = Math.atan2(dy, dx);
        let diff = Math.abs(ang - p.facing);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff < SWING_ARC && d < bestD) {
          best = c;
          bestD = d;
        }
      }
      if (best) {
        best.hp -= 12;
        const kx = (best.x - p.x) / (bestD || 1);
        const ky = (best.y - p.y) / (bestD || 1);
        best.x += kx * 46;
        best.y += ky * 46;
        best.hitT = 0.25;
        s.events.push('hit');
        hitSomething = true;
        if (best.hp <= 0) {
          s.creatures.splice(s.creatures.indexOf(best), 1);
          s.stats.kills += 1;
          if (best.kind === 'wisp') {
            s.events.push('wispDie');
            p.inv.ember = (p.inv.ember ?? 0) + 1;
            s.floats.push({ x: best.x, y: best.y - 10, text: '+1 ember', life: 1.2, color: '#ffd23c' });
          } else {
            s.events.push('boarDie');
            p.inv.meat = (p.inv.meat ?? 0) + 3;
            s.floats.push({ x: best.x, y: best.y - 10, text: '+3 meat', life: 1.2, color: '#e8c39a' });
          }
        }
      }
      // Then the nearest node in range and arc.
      let node = null;
      let nodeD = Infinity;
      for (const n of s.nodes) {
        if (n.hp <= 0) continue;
        const dx = n.x - p.x;
        const dy = n.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d > GATHER_RANGE + 26) continue;
        const ang = Math.atan2(dy, dx);
        let diff = Math.abs(ang - p.facing);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff < SWING_ARC && d < nodeD) {
          node = n;
          nodeD = d;
        }
      }
      if (node) {
        node.hp -= 1;
        node.wobble = 0.5;
        const def = NODE_DEFS[node.kind];
        p.inv[def.item] = (p.inv[def.item] ?? 0) + def.yield;
        s.stats.gathered += def.yield;
        s.floats.push({ x: node.x, y: node.y - 34, text: `+${def.yield} ${def.item}`, life: 1.1, color: '#f2e9ff' });
        s.events.push(node.kind === 'tree' || node.kind === 'rock' ? 'chop' : 'pickup');
        hitSomething = true;
        if (node.hp <= 0) node.respawn = def.respawn;
      }
      if (!hitSomething) s.events.push('swing');
    },

    /** Light sources as {x, y, radius} for the renderer and wisp avoidance. */
    lights() {
      const s = world.state;
      const p = s.player;
      const out = [];
      if (p.torchLit && (p.inv.torch ?? 0) > 0) out.push({ x: p.x, y: p.y, radius: LIGHT_TORCH });
      for (const b of s.buildings) {
        if (b.kind === 'campfire' && b.lit) out.push({ x: b.x, y: b.y, radius: LIGHT_CAMPFIRE });
        if (b.kind === 'lantern' && b.lit) out.push({ x: b.x, y: b.y, radius: LIGHT_LANTERN });
      }
      return out;
    },

    /** True when a world point lies inside any light radius. */
    inLight(x, y) {
      for (const l of world.lights()) {
        const dx = x - l.x;
        const dy = y - l.y;
        if (dx * dx + dy * dy < l.radius * l.radius) return true;
      }
      return false;
    },

    hurtPlayer(amount, fromX, fromY) {
      const s = world.state;
      const p = s.player;
      if (p.hurtT > 0 || s.over) return;
      p.hurtT = HURT_COOLDOWN;
      p.hp -= amount;
      const d = Math.hypot(p.x - fromX, p.y - fromY) || 1;
      p.x += ((p.x - fromX) / d) * 26;
      p.y += ((p.y - fromY) / d) * 26;
      s.events.push('hurt');
      if (p.hp <= 0) {
        p.hp = 0;
        s.over = true;
        s.events.push('over');
      }
    },
  };
  world.reset();
  return world;
}
