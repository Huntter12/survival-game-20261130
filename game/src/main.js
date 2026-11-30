// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps, and the renderer paints what is there. The game moves between
// four screens: title, play, paused and game over. Clicking gathers, fights and
// confirms; C opens crafting; number keys use the hotbar.
//
// ?seed=N fixes the world. ?shot=day|dusk|night|craft (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { HOTBAR, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_OVER } from './world.js';
import {
  ACTION_CONFIRM,
  ACTION_CRAFT,
  ACTION_DASH,
  ACTION_INTERACT,
  ACTION_MUTE,
  ACTION_PAUSE,
  createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { RECIPES, craft, useItem } from './crafting.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput(canvas);

function drainEvents() {
  const events = world.state.events;
  if (events.length === 0) return;
  for (const e of events) audio.play(e);
  events.length = 0;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, { lights: world.lights() });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = 0;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather by day, keep the lanterns lit at night.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    announce(`The Vale claims another Warden. You lasted ${world.state.day} days.`);
  }

  /** Translate a screen-space click into a world-space point. */
  function toWorld(click) {
    const s = world.state;
    const p = s.player;
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 720 / rect.height;
    const sx = click.x * scaleX;
    const sy = click.y * scaleY;
    // Camera follows the player with a small lead; invert it.
    const lead = 52;
    const lx = Math.cos(p.facing) * lead * (p.moving ? 1 : 0.4);
    const ly = Math.sin(p.facing) * lead * (p.moving ? 1 : 0.4);
    const camX = Math.max(640, Math.min(2400 - 640, p.x + lx)) - 640;
    const camY = Math.max(360, Math.min(1800 - 360, p.y + ly)) - 360;
    return { x: sx + camX, y: sy + camY, sx, sy };
  }

  function handleClick(click) {
    const s = world.state;
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      startGame();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      return;
    }
    const w = toWorld(click);
    if (s.craftOpen) {
      // Click a recipe row to craft it.
      const menuW = 460;
      const menuH = 64 + RECIPES.length * 56;
      const mx = (1280 - menuW) / 2;
      const my = (720 - menuH) / 2 - 20;
      if (w.sx >= mx + 10 && w.sx <= mx + menuW - 10) {
        const idx = Math.floor((w.sy - (my + 64)) / 56);
        if (idx >= 0 && idx < RECIPES.length) {
          s.craftSelected = idx;
          tryCraft(RECIPES[idx]);
        }
      }
      return;
    }
    // Click in the world: swing at that point (gather, chop, fight).
    s._clickAttack = { x: w.x, y: w.y };
  }

  function tryCraft(recipe) {
    const s = world.state;
    const result = craft(recipe, s);
    if (result === 'ok') {
      audio.play('craft');
      s.message = `Crafted ${recipe.name}.`;
      s.messageT = 2.5;
    } else if (result === 'nofire') {
      audio.play('denied');
      s.message = 'Cooked Meal needs a lit campfire nearby.';
      s.messageT = 3;
    } else {
      audio.play('denied');
      s.message = `Not enough materials for ${recipe.name}.`;
      s.messageT = 3;
    }
  }

  function handleActions(actions) {
    const s = world.state;
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) startGame();
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_CRAFT) {
      s.craftOpen = !s.craftOpen;
      if (s.craftOpen) s.craftSelected = 0;
      return;
    }
    if (s.craftOpen) {
      const n = input.takeNumber(actions);
      if (n >= 1 && n <= RECIPES.length) {
        s.craftSelected = n - 1;
        tryCraft(RECIPES[n - 1]);
      }
      return;
    }
    const n = input.takeNumber(actions);
    if (n >= 1 && n <= HOTBAR.length) {
      const item = HOTBAR[n - 1];
      const p = s.player;
      p.selected = n - 1;
      if (item === 'torch') {
        p.torchLit = !p.torchLit;
        s.message = p.torchLit ? 'Torch lit.' : 'Torch doused.';
        s.messageT = 1.5;
      } else {
        const result = useItem(item, s);
        if (result === 'eat') audio.play('eat');
        else if (result === 'heal') audio.play('heal');
        else if (result === 'full') {
          s.message = 'Already full.';
          s.messageT = 1.5;
        }
      }
    }
  }

  function step() {
    const s = world.state;
    const click = input.takeClick();
    if (click) handleClick(click);
    if (screen === SCREEN_TITLE) {
      // A living backdrop behind the title: the vale idles in daylight.
      world.step(STEP, { move: { x: 0, y: 0 }, attack: false });
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const actions = input.takeActions();
    handleActions(actions);
    if (screen !== SCREEN_PLAY) return;
    const dir = s.craftOpen ? { x: 0, y: 0 } : input.direction();
    const clickAttack = s._clickAttack;
    s._clickAttack = null;
    const worldInput = {
      move: dir,
      attack: Boolean(clickAttack) || (actions & ACTION_INTERACT) !== 0,
      attackX: clickAttack ? clickAttack.x : s.player.x + Math.cos(s.player.facing) * 80,
      attackY: clickAttack ? clickAttack.y : s.player.y + Math.sin(s.player.facing) * 80,
      dash: (actions & ACTION_DASH) !== 0,
    };
    // E interacts with the nearest node in reach.
    if ((actions & ACTION_INTERACT) !== 0 && !clickAttack) {
      let best = null;
      let bestD = Infinity;
      for (const node of s.nodes) {
        if (node.hp <= 0) continue;
        const d = Math.hypot(node.x - s.player.x, node.y - s.player.y);
        if (d < bestD) {
          best = node;
          bestD = d;
        }
      }
      if (best && bestD < 110) {
        worldInput.attackX = best.x;
        worldInput.attackY = best.y;
      }
    }
    const events = world.step(STEP, worldInput);
    drainEvents();
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      const actions = input.takeActions();
      handleActions(actions);
      const click = input.takeClick();
      if (click) handleClick(click);
    }
    renderer.draw(world.state, screen, { lights: world.lights(), muted: audio.isMuted(), best });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });
  canvas.addEventListener('pointerdown', () => audio.unlock(), { once: true });

  announce('Lanternfall. Press Enter or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
