// The renderer: one canvas, painted in layers — ground, pond, nodes and
// buildings sorted by depth, creatures and the Warden, drifting ash, then a
// night-lighting pass that carves pools of warm light out of the dark.
import { DAY_LEN, DUSK_START, PALETTE, VIEW_H, VIEW_W, WORLD_H, WORLD_W } from './config.js';
import { drawHud } from './hud.js';
import { daylightAt, isNight } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function lerpColor(a, b, t) {
  const pa = [parseInt(a.slice(1, 3), 16), parseInt(a.slice(3, 5), 16), parseInt(a.slice(5, 7), 16)];
  const pb = [parseInt(b.slice(1, 3), 16), parseInt(b.slice(3, 5), 16), parseInt(b.slice(5, 7), 16)];
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

export function createRenderer(canvas) {
  // The canvas backing store must match the drawing space, or the browser
  // stretches the default 300x150 buffer across the window.
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  const ctx = canvas.getContext('2d');
  const lightCanvas = document.createElement('canvas');
  lightCanvas.width = VIEW_W;
  lightCanvas.height = VIEW_H;
  const lctx = lightCanvas.getContext('2d');

  function camera(s) {
    const p = s.player;
    const lead = 52;
    const lx = Math.cos(p.facing) * lead * (p.moving ? 1 : 0.4);
    const ly = Math.sin(p.facing) * lead * (p.moving ? 1 : 0.4);
    const cx = Math.max(VIEW_W / 2, Math.min(WORLD_W - VIEW_W / 2, p.x + lx));
    const cy = Math.max(VIEW_H / 2, Math.min(WORLD_H - VIEW_H / 2, p.y + ly));
    return { x: cx - VIEW_W / 2, y: cy - VIEW_H / 2 };
  }

  function drawGround(s, cam) {
    const dl = s.daylight;
    const ground = lerpColor(PALETTE.groundNight, PALETTE.groundDay, dl);
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Mossy patches.
    for (const d of s.decor) {
      const x = d.x - cam.x;
      const y = d.y - cam.y;
      if (x < -160 || x > VIEW_W + 160 || y < -120 || y > VIEW_H + 120) continue;
      if (d.kind === 'patch') {
        ctx.fillStyle = d.shade === 'dark' ? 'rgba(12,26,16,0.20)' : 'rgba(140,170,90,0.10)';
        ctx.beginPath();
        ctx.ellipse(x, y, 130 * d.s, 80 * d.s, 0, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      if (d.kind === 'tuft') {
        ctx.strokeStyle = lerpColor('#16241c', '#5d8a4a', dl);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - 5 * d.s, y);
        ctx.lineTo(x - 2 * d.s, y - 8 * d.s);
        ctx.moveTo(x, y);
        ctx.lineTo(x, y - 10 * d.s);
        ctx.moveTo(x + 5 * d.s, y);
        ctx.lineTo(x + 2 * d.s, y - 8 * d.s);
        ctx.stroke();
      } else if (d.kind === 'pebble') {
        ctx.fillStyle = lerpColor('#2a2f38', '#7d7f88', dl);
        ctx.beginPath();
        ctx.ellipse(x, y, 4 * d.s, 3 * d.s, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.kind === 'ash') {
        ctx.fillStyle = 'rgba(200,200,210,0.25)';
        ctx.fillRect(x, y, 3 * d.s, 2 * d.s);
      } else {
        ctx.fillStyle = lerpColor('#4a2f4d', '#c98ad0', dl);
        ctx.beginPath();
        ctx.arc(x, y, 2.5 * d.s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // The pond, with a slow shimmer.
    const pond = s.pond;
    const px = pond.x - cam.x;
    const py = pond.y - cam.y;
    if (px > -300 && px < VIEW_W + 300 && py > -220 && py < VIEW_H + 220) {
      ctx.fillStyle = lerpColor(PALETTE.pondDeep, PALETTE.pond, dl);
      ctx.beginPath();
      ctx.ellipse(px, py, pond.rx, pond.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(220,240,255,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(px, py, pond.rx - 26, pond.ry - 20, 0, 0.4, 2.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(px, py, pond.rx - 70, pond.ry - 52, 0, 3.4, 5.2);
      ctx.stroke();
    }
  }

  function drawNode(s, n, cam) {
    const x = n.x - cam.x;
    const y = n.y - cam.y;
    if (x < -80 || x > VIEW_W + 80 || y < -100 || y > VIEW_H + 80) return;
    const dl = s.daylight;
    const wob = n.wobble > 0 ? Math.sin(n.wobble * 24) * n.wobble * 6 : 0;
    if (n.wobble > 0) n.wobble -= 0.016;
    if (n.hp <= 0) {
      // A stump or bare patch while the node regrows.
      ctx.fillStyle = lerpColor('#241d16', '#6b5a44', dl);
      ctx.beginPath();
      ctx.ellipse(x, y, 12, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    if (n.kind === 'tree') {
      const h = 64 * (0.7 + (n.hp / n.maxHp) * 0.3);
      ctx.fillStyle = lerpColor('#3a2a1c', '#6b4a2f', dl);
      ctx.fillRect(x - 4, y - 10, 8, 12);
      ctx.fillStyle = lerpColor(PALETTE.pineDark, PALETTE.pine, dl);
      ctx.beginPath();
      ctx.moveTo(x + wob, y - h - 8);
      ctx.lineTo(x - 26, y - 12);
      ctx.lineTo(x + 26, y - 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = lerpColor('#24402c', '#3f7a48', dl);
      ctx.beginPath();
      ctx.moveTo(x + wob, y - h - 22);
      ctx.lineTo(x - 19, y - h + 8);
      ctx.lineTo(x + 19, y - h + 8);
      ctx.closePath();
      ctx.fill();
    } else if (n.kind === 'rock') {
      ctx.fillStyle = lerpColor(PALETTE.rockDark, PALETTE.rock, dl);
      ctx.beginPath();
      ctx.moveTo(x - 24, y + 6);
      ctx.lineTo(x - 14, y - 22);
      ctx.lineTo(x + 10, y - 26);
      ctx.lineTo(x + 24, y + 2);
      ctx.lineTo(x + 12, y + 10);
      ctx.lineTo(x - 12, y + 10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.beginPath();
      ctx.moveTo(x - 14, y - 22);
      ctx.lineTo(x + 10, y - 26);
      ctx.lineTo(x + 2, y - 8);
      ctx.closePath();
      ctx.fill();
    } else if (n.kind === 'bush') {
      ctx.fillStyle = lerpColor('#1e3d24', '#2f6b35', dl);
      ctx.beginPath();
      ctx.arc(x - 12, y - 4, 13, 0, Math.PI * 2);
      ctx.arc(x + 10, y - 6, 14, 0, Math.PI * 2);
      ctx.arc(x, y - 14, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d94f6b';
      for (let i = 0; i < 5; i += 1) {
        const bx = x - 16 + i * 8;
        const by = y - 14 + (i % 2) * 8;
        ctx.beginPath();
        ctx.arc(bx, by, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (n.kind === 'vent') {
      ctx.fillStyle = lerpColor('#1c1a20', '#3a3340', dl);
      ctx.beginPath();
      ctx.ellipse(x, y, 22, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      const pulse = 0.6 + 0.4 * Math.sin(s.time * 3 + n.x);
      ctx.fillStyle = `rgba(255, ${Math.round(120 + 60 * pulse)}, 40, ${0.55 + 0.35 * pulse})`;
      ctx.beginPath();
      ctx.ellipse(x, y - 2, 12, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.emberHot;
      ctx.beginPath();
      ctx.arc(x - 6, y - 3, 2.5, 0, Math.PI * 2);
      ctx.arc(x + 7, y - 1, 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Embergrass: tall pale blades with ember tips.
      ctx.strokeStyle = lerpColor('#3d2f4d', '#b9a86a', dl);
      ctx.lineWidth = 2;
      for (let i = -2; i <= 2; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x + i * 5, y);
        ctx.quadraticCurveTo(x + i * 6 + wob, y - 12, x + i * 8 + wob, y - 20 - Math.abs(i));
        ctx.stroke();
      }
      ctx.fillStyle = PALETTE.ember;
      ctx.beginPath();
      ctx.arc(x - 10 + wob, y - 21, 2, 0, Math.PI * 2);
      ctx.arc(x + 10 + wob, y - 20, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Hit-point pips above a damaged node.
    if (n.hp < n.maxHp) {
      ctx.fillStyle = 'rgba(10,8,18,0.7)';
      ctx.fillRect(x - 14, y - (n.kind === 'tree' ? 96 : 44), 28, 5);
      ctx.fillStyle = PALETTE.gold;
      ctx.fillRect(x - 13, y - (n.kind === 'tree' ? 95 : 43), 26 * (n.hp / n.maxHp), 3);
    }
  }

  function drawBuilding(s, b, cam) {
    const x = b.x - cam.x;
    const y = b.y - cam.y;
    if (x < -120 || x > VIEW_W + 120 || y < -120 || y > VIEW_H + 120) return;
    const dl = s.daylight;
    if (b.kind === 'campfire') {
      ctx.fillStyle = lerpColor(PALETTE.rockDark, PALETTE.rock, dl);
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * 18, y + Math.sin(a) * 10, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#3a2a1a';
      ctx.beginPath();
      ctx.ellipse(x, y, 14, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      if (b.lit) {
        const fl = 1 + 0.18 * Math.sin(s.time * 9 + b.x);
        ctx.fillStyle = PALETTE.ember;
        ctx.beginPath();
        ctx.moveTo(x, y - 34 * fl);
        ctx.quadraticCurveTo(x + 12, y - 12, x + 4, y);
        ctx.quadraticCurveTo(x - 10, y - 10, x, y - 34 * fl);
        ctx.fill();
        ctx.fillStyle = PALETTE.emberHot;
        ctx.beginPath();
        ctx.moveTo(x, y - 20 * fl);
        ctx.quadraticCurveTo(x + 6, y - 6, x, y);
        ctx.quadraticCurveTo(x - 6, y - 6, x, y - 20 * fl);
        ctx.fill();
      }
    } else if (b.kind === 'lantern') {
      ctx.fillStyle = lerpColor('#3a2a1c', '#6b4a2f', dl);
      ctx.fillRect(x - 4, y - 52, 8, 54);
      ctx.fillStyle = lerpColor('#241d16', '#4a3a28', dl);
      ctx.fillRect(x - 12, y - 60, 24, 6);
      const glow = 0.75 + 0.25 * Math.sin(s.time * 4 + b.y);
      ctx.fillStyle = `rgba(255, ${Math.round(190 * glow + 40)}, 60, ${0.9})`;
      ctx.beginPath();
      ctx.arc(x, y - 44, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = lerpColor('#241d16', '#2c2118', dl);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y - 44, 10, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // Spike wall: three sharpened stakes.
      ctx.fillStyle = lerpColor('#3a2a1c', '#7a5a38', dl);
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x + i * 16 - 6, y + 8);
        ctx.lineTo(x + i * 16, y - 30);
        ctx.lineTo(x + i * 16 + 6, y + 8);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(x - 24, y + 4, 48, 5);
    }
  }

  function drawCreature(s, c, cam) {
    const x = c.x - cam.x;
    const y = c.y - cam.y;
    if (x < -60 || x > VIEW_W + 60 || y < -60 || y > VIEW_H + 60) return;
    if (c.kind === 'wisp') {
      const bob = Math.sin(c.phase) * 4;
      const flick = 0.7 + 0.3 * Math.sin(c.phase * 3);
      const grad = ctx.createRadialGradient(x, y + bob - 8, 2, x, y + bob - 8, 26);
      grad.addColorStop(0, `rgba(230,214,255,${0.85 * flick})`);
      grad.addColorStop(0.4, `rgba(183,140,255,${0.5 * flick})`);
      grad.addColorStop(1, 'rgba(120,80,220,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y + bob - 8, 26, 0, Math.PI * 2);
      ctx.fill();
      // Two hollow eyes in the glow.
      ctx.fillStyle = '#1a0f2e';
      ctx.beginPath();
      ctx.arc(x - 5, y + bob - 10, 2.4, 0, Math.PI * 2);
      ctx.arc(x + 5, y + bob - 10, 2.4, 0, Math.PI * 2);
      ctx.fill();
      // A wisp tail.
      ctx.strokeStyle = `rgba(183,140,255,${0.6 * flick})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y + bob + 2);
      ctx.quadraticCurveTo(x + Math.sin(c.phase * 2) * 8, y + bob + 16, x, y + bob + 26);
      ctx.stroke();
    } else {
      const dir = c.state === 'charge' ? 1 : 0;
      ctx.fillStyle = PALETTE.boarDark;
      ctx.beginPath();
      ctx.ellipse(x, y + 2, 26, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.boar;
      ctx.beginPath();
      ctx.ellipse(x - 4, y - 4, 22, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      // Head, snout and tusks.
      ctx.beginPath();
      ctx.arc(x + 22, y - 6, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c98a5a';
      ctx.beginPath();
      ctx.ellipse(x + 30, y - 4, 6, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f2e9d0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 24, y + 2);
      ctx.quadraticCurveTo(x + 28, y + 8, x + 32, y + 4);
      ctx.stroke();
      // Ember bristles along the back.
      ctx.strokeStyle = dir ? PALETTE.ember : '#a86a3a';
      ctx.lineWidth = 3;
      for (let i = -2; i <= 2; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x + i * 8, y - 16);
        ctx.lineTo(x + i * 8, y - 24);
        ctx.stroke();
      }
      // Legs.
      ctx.strokeStyle = PALETTE.boarDark;
      ctx.lineWidth = 4;
      for (const lx of [-14, 8]) {
        ctx.beginPath();
        ctx.moveTo(x + lx, y + 10);
        ctx.lineTo(x + lx, y + 18);
        ctx.stroke();
      }
      // Health bar when hurt.
      if (c.hp < 34) {
        ctx.fillStyle = 'rgba(10,8,18,0.7)';
        ctx.fillRect(x - 20, y - 34, 40, 5);
        ctx.fillStyle = '#d94f6b';
        ctx.fillRect(x - 19, y - 33, 38 * (c.hp / 34), 3);
      }
    }
  }

  function drawPlayer(s, cam) {
    const p = s.player;
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    const bob = p.moving ? Math.sin(p.walkPhase) * 2 : Math.sin(s.time * 2) * 0.8;
    const flicker = p.hurtT > 0 && Math.floor(s.time * 14) % 2 === 0;
    ctx.save();
    if (flicker) ctx.globalAlpha = 0.45;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y + 14, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cloak.
    ctx.fillStyle = PALETTE.playerCloak;
    ctx.beginPath();
    ctx.moveTo(x, y - 20 + bob);
    ctx.quadraticCurveTo(x - 14, y + 12, x - 10, y + 14);
    ctx.lineTo(x + 10, y + 14);
    ctx.quadraticCurveTo(x + 14, y + 12, x, y - 20 + bob);
    ctx.fill();
    ctx.fillStyle = PALETTE.playerCloakDark;
    ctx.beginPath();
    ctx.moveTo(x, y - 20 + bob);
    ctx.lineTo(x - 8, y + 14);
    ctx.lineTo(x + 8, y + 14);
    ctx.closePath();
    ctx.fill();
    // Hood and face.
    ctx.fillStyle = PALETTE.playerCloakDark;
    ctx.beginPath();
    ctx.arc(x, y - 18 + bob, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.skin;
    ctx.beginPath();
    ctx.arc(x + Math.cos(p.facing) * 3, y - 17 + bob, 6.5, 0, Math.PI * 2);
    ctx.fill();
    // The lantern, swinging at the facing side.
    const lx = x + Math.cos(p.facing) * 18;
    const ly = y - 6 + bob + Math.sin(s.time * 3) * 1.5;
    ctx.strokeStyle = '#2c2118';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(p.facing) * 8, y - 4 + bob);
    ctx.lineTo(lx, ly);
    ctx.stroke();
    if (p.torchLit && (p.inv.torch ?? 0) > 0) {
      const glow = 0.8 + 0.2 * Math.sin(s.time * 5);
      ctx.fillStyle = `rgba(255,200,80,${glow})`;
      ctx.beginPath();
      ctx.arc(lx, ly, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2c2118';
      ctx.beginPath();
      ctx.arc(lx, ly, 7, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Swing arc.
    if (p.swingT > 0) {
      ctx.strokeStyle = `rgba(255,210,60,${p.swingT / 0.22})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(x, y, 46, p.facing - 1.1, p.facing + 1.1);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawLighting(s, cam, lights) {
    const darkness = isNight(s.time) ? 0.78 : 1 - s.daylight * 0.88;
    if (darkness < 0.04) return;
    lctx.clearRect(0, 0, VIEW_W, VIEW_H);
    lctx.globalCompositeOperation = 'source-over';
    lctx.fillStyle = `rgba(10, 8, 30, ${darkness})`;
    lctx.fillRect(0, 0, VIEW_W, VIEW_H);
    lctx.globalCompositeOperation = 'destination-out';
    for (const l of lights) {
      const x = l.x - cam.x;
      const y = l.y - cam.y;
      const grad = lctx.createRadialGradient(x, y, 8, x, y, l.radius);
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(0.55, 'rgba(0,0,0,0.85)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = grad;
      lctx.beginPath();
      lctx.arc(x, y, l.radius, 0, Math.PI * 2);
      lctx.fill();
    }
    // Moonlight: a faint wide glow so the night is never pitch black.
    if (isNight(s.time)) {
      const grad = lctx.createRadialGradient(VIEW_W * 0.78, 90, 10, VIEW_W * 0.78, 90, 320);
      grad.addColorStop(0, 'rgba(0,0,0,0.35)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = grad;
      lctx.beginPath();
      lctx.arc(VIEW_W * 0.78, 90, 320, 0, Math.PI * 2);
      lctx.fill();
    }
    ctx.drawImage(lightCanvas, 0, 0);
  }

  function drawSky(s) {
    // Sun or moon and stars, painted over the world edge before lighting.
    const t = s.time;
    if (isNight(t)) {
      ctx.fillStyle = 'rgba(230,230,255,0.8)';
      for (let i = 0; i < 40; i += 1) {
        const sx = (i * 197.3) % VIEW_W;
        const sy = (i * 89.7) % 240;
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(s.time * 0.7 + i));
        ctx.globalAlpha = tw * 0.7;
        ctx.fillRect(sx, sy, 2, 2);
      }
      ctx.globalAlpha = 1;
      const mx = VIEW_W * 0.78;
      const my = 90;
      ctx.fillStyle = '#e8e6f5';
      ctx.beginPath();
      ctx.arc(mx, my, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c9c6de';
      ctx.beginPath();
      ctx.arc(mx - 8, my - 6, 6, 0, Math.PI * 2);
      ctx.arc(mx + 9, my + 8, 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const progress = t / DAY_LEN;
      const sx = 120 + progress * (VIEW_W - 240);
      const sy = 190 - Math.sin(progress * Math.PI) * 120;
      const warm = t > DUSK_START ? 1 : 0;
      ctx.fillStyle = warm ? '#ff9a3c' : '#ffd23c';
      ctx.beginPath();
      ctx.arc(sx, sy, warm ? 30 : 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = warm ? 'rgba(255,154,60,0.25)' : 'rgba(255,210,60,0.2)';
      ctx.beginPath();
      ctx.arc(sx, sy, warm ? 52 : 44, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawParticles(s, cam) {
    for (const pt of s.particles) {
      const x = pt.x - cam.x;
      const y = pt.y - cam.y;
      if (x < 0 || x > VIEW_W || y < 0 || y > VIEW_H) continue;
      const a = Math.max(0, pt.life / pt.maxLife) * 0.8;
      ctx.fillStyle = pt.kind === 'ember' ? `rgba(255,150,60,${a})` : `rgba(210,210,220,${a * 0.7})`;
      ctx.beginPath();
      ctx.arc(x, y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawFloats(s, cam) {
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const f of s.floats) {
      ctx.globalAlpha = Math.min(1, f.life);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x - cam.x, f.y - cam.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawTitle(s) {
    ctx.fillStyle = 'rgba(10, 8, 24, 0.62)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 64px Georgia, serif';
    ctx.fillText('LANTERNFALL', VIEW_W / 2, 210);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'italic 24px Georgia, serif';
    ctx.fillText('Warden of the Ember Vale', VIEW_W / 2, 252);
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.hudDim;
    ctx.fillText('Gather by day. Craft by firelight. Keep the lanterns lit — the Gloomwisps hate the light.', VIEW_W / 2, 300);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('WASD move  ·  Click gather / fight  ·  E interact  ·  Space dash', VIEW_W / 2, 350);
    ctx.fillText('C craft  ·  1–5 use hotbar  ·  M mute  ·  P pause', VIEW_W / 2, 378);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Click or press Enter to begin', VIEW_W / 2, 440);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('Survive until dawn — raise 2 lanterns.', VIEW_W / 2, 480);
  }

  function drawOver(s, best) {
    ctx.fillStyle = 'rgba(10, 8, 24, 0.66)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#d94f6b';
    ctx.font = 'bold 52px Georgia, serif';
    ctx.fillText('The Vale claims another Warden', VIEW_W / 2, 260);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(`You lasted ${s.day} day${s.day === 1 ? '' : 's'} — ${s.stats.gathered} gathered, ${s.stats.crafted} crafted, ${s.stats.kills} creatures driven off.`, VIEW_W / 2, 320);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Click or press Enter to try again', VIEW_W / 2, 370);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(10, 8, 24, 0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 44px Georgia, serif';
    ctx.fillText('Paused', VIEW_W / 2, 340);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.hudDim;
    ctx.fillText('Press P or click to carry on', VIEW_W / 2, 380);
  }

  return {
    draw(s, screen, opts = {}) {
      const cam = camera(s);
      ctx.clearRect(0, 0, VIEW_W, VIEW_H);
      drawGround(s, cam);
      drawSky(s);
      // Depth-sorted drawables: nodes, buildings, creatures, player.
      const items = [];
      for (const n of s.nodes) items.push({ y: n.y, draw: () => drawNode(s, n, cam) });
      for (const b of s.buildings) items.push({ y: b.y, draw: () => drawBuilding(s, b, cam) });
      for (const c of s.creatures) items.push({ y: c.y, draw: () => drawCreature(s, c, cam) });
      items.push({ y: s.player.y, draw: () => drawPlayer(s, cam) });
      items.sort((a, b) => a.y - b.y);
      for (const item of items) item.draw();
      drawParticles(s, cam);
      drawFloats(s, cam);
      drawLighting(s, cam, opts.lights ?? []);
      drawHud(ctx, s, opts);
      if (screen === SCREEN_TITLE) drawTitle(s);
      else if (screen === SCREEN_OVER) drawOver(s, opts.best);
      else if (screen === SCREEN_PAUSED) drawPaused();
    },
  };
}
