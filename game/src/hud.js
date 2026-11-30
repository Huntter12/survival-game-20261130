// The HUD, drawn in the same ember-and-violet voice as the world: hearts for
// health, a drumstick hunger bar, a sun/moon day dial, the objective line, a
// five-slot hotbar, a small resource strip, and the crafting panel.
import { DAY_LEN, HOTBAR, PALETTE, VIEW_H, VIEW_W } from './config.js';
import { ITEM_LABELS, RECIPES, canCraft } from './crafting.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.hudBg;
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function heart(ctx, x, y, size, filled) {
  ctx.fillStyle = filled ? '#e0486b' : 'rgba(224,72,107,0.25)';
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.55);
  ctx.bezierCurveTo(x - size, y - size * 0.3, x - size * 0.45, y - size, x, y - size * 0.35);
  ctx.bezierCurveTo(x + size * 0.45, y - size, x + size, y - size * 0.3, x, y + size * 0.55);
  ctx.fill();
}

function drumstick(ctx, x, y, s) {
  ctx.fillStyle = '#c98a5a';
  ctx.beginPath();
  ctx.arc(x, y, 6 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f2e9d0';
  ctx.lineWidth = 2.5 * s;
  ctx.beginPath();
  ctx.moveTo(x + 4 * s, y + 4 * s);
  ctx.lineTo(x + 11 * s, y + 11 * s);
  ctx.stroke();
  ctx.fillStyle = '#f2e9d0';
  ctx.beginPath();
  ctx.arc(x + 12 * s, y + 12 * s, 2.4 * s, 0, Math.PI * 2);
  ctx.fill();
}

const RES_ICONS = {
  wood: (ctx, x, y) => {
    ctx.fillStyle = '#8a6a3f';
    ctx.fillRect(x - 7, y - 3, 14, 6);
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(x - 7, y - 3, 4, 6);
  },
  stone: (ctx, x, y) => {
    ctx.fillStyle = '#9a9ca4';
    ctx.beginPath();
    ctx.moveTo(x - 7, y + 4);
    ctx.lineTo(x - 3, y - 6);
    ctx.lineTo(x + 6, y - 4);
    ctx.lineTo(x + 7, y + 4);
    ctx.closePath();
    ctx.fill();
  },
  ember: (ctx, x, y) => {
    ctx.fillStyle = '#ff9a3c';
    ctx.beginPath();
    ctx.moveTo(x, y - 8);
    ctx.quadraticCurveTo(x + 6, y, x, y + 6);
    ctx.quadraticCurveTo(x - 6, y, x, y - 8);
    ctx.fill();
  },
  berries: (ctx, x, y) => {
    ctx.fillStyle = '#d94f6b';
    ctx.beginPath();
    ctx.arc(x - 4, y + 2, 4, 0, Math.PI * 2);
    ctx.arc(x + 4, y - 1, 4, 0, Math.PI * 2);
    ctx.fill();
  },
  fiber: (ctx, x, y) => {
    ctx.strokeStyle = '#b9a86a';
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x + i * 5, y + 6);
      ctx.lineTo(x + i * 6, y - 6);
      ctx.stroke();
    }
  },
  meat: (ctx, x, y) => {
    ctx.fillStyle = '#c98a5a';
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2e9d0';
    ctx.beginPath();
    ctx.arc(x + 8, y + 5, 2.5, 0, Math.PI * 2);
    ctx.fill();
  },
};

function resourceStrip(ctx, s) {
  const inv = s.player.inv;
  const items = ['wood', 'stone', 'ember', 'berries', 'fiber'];
  const w = 30 + items.length * 62;
  panel(ctx, 16, 84, w, 34);
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  items.forEach((item, i) => {
    const x = 34 + i * 62;
    ctx.save();
    ctx.translate(x, 101);
    RES_ICONS[item](ctx, 0, 0);
    ctx.restore();
    ctx.fillStyle = PALETTE.hudText;
    ctx.fillText(String(inv[item] ?? 0), x + 11, 102);
  });
  ctx.textBaseline = 'alphabetic';
}

function dayDial(ctx, s) {
  const cx = VIEW_W / 2;
  const cy = 40;
  const r = 26;
  panel(ctx, cx - 130, 12, 260, 56);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx - 96, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#1a1430';
  ctx.fillRect(cx - 96 - r, cy - r, r * 2, r * 2);
  // The dial sweeps once per full cycle; sun above the horizon by day.
  const frac = s.time / (DAY_LEN + 60);
  const ang = Math.PI + frac * Math.PI;
  const dx = Math.cos(ang) * (r - 8);
  const dy = Math.sin(ang) * (r - 8);
  ctx.fillStyle = '#ffd23c';
  ctx.beginPath();
  ctx.arc(cx - 96 + dx, cy + dy, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8e6f5';
  ctx.beginPath();
  ctx.arc(cx - 96 - dx, cy - dy, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx - 96, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 96 - r, cy);
  ctx.lineTo(cx - 96 + r, cy);
  ctx.stroke();
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Day ${s.day}`, cx - 58, cy - 2);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText(s.time < DAY_LEN ? (s.time > 74 ? 'Dusk' : 'Daylight') : 'Night — stay lit', cx - 58, cy + 18);
}

function hotbar(ctx, s) {
  const p = s.player;
  const slot = 52;
  const gap = 8;
  const total = 5 * slot + 4 * gap;
  const x0 = (VIEW_W - total) / 2;
  const y0 = VIEW_H - slot - 28;
  const labels = { torch: 'Torch', berries: 'Berries', meal: 'Meal', bandage: 'Bandage', meat: 'Meat' };
  ctx.textAlign = 'center';
  for (let i = 0; i < HOTBAR.length; i += 1) {
    const item = HOTBAR[i];
    const x = x0 + i * (slot + gap);
    const selected = p.selected === i;
    ctx.fillStyle = selected ? 'rgba(138,111,208,0.45)' : PALETTE.hudBg;
    ctx.strokeStyle = selected ? PALETTE.gold : PALETTE.hudBorder;
    ctx.lineWidth = selected ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y0, slot, slot, 8);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.translate(x + slot / 2, y0 + slot / 2 - 4);
    ctx.scale(1.6, 1.6);
    if (item === 'torch') {
      ctx.fillStyle = '#ff9a3c';
      ctx.beginPath();
      ctx.arc(0, -2, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6b4a2f';
      ctx.fillRect(-2, 2, 4, 7);
    } else if (item === 'meal') {
      ctx.fillStyle = '#c98a5a';
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff9a3c';
      ctx.beginPath();
      ctx.arc(0, -2, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (item === 'bandage') {
      ctx.fillStyle = '#f2e9d0';
      ctx.fillRect(-8, -3, 16, 6);
      ctx.fillStyle = '#d94f6b';
      ctx.fillRect(-1.5, -5, 3, 10);
      ctx.fillRect(-5, -1.5, 10, 3);
    } else {
      RES_ICONS[item](ctx, 0, 0);
    }
    ctx.restore();
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(String(p.inv[item] ?? 0), x + slot - 10, y0 + slot - 7);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(`${i + 1} ${labels[item]}`, x + slot / 2, y0 + slot + 14);
  }
}

function craftMenu(ctx, s) {
  const w = 460;
  const h = 64 + RECIPES.length * 56;
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2 - 20;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText('Crafting', x + 20, y + 32);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Press 1–6 or click a recipe · C to close', x + 20, y + 52);
  RECIPES.forEach((recipe, i) => {
    const ry = y + 64 + i * 56;
    const ok = canCraft(recipe, s);
    ctx.fillStyle = i === (s.craftSelected ?? 0) ? 'rgba(138,111,208,0.3)' : 'rgba(255,255,255,0.04)';
    ctx.beginPath();
    ctx.roundRect(x + 10, ry, w - 20, 48, 6);
    ctx.fill();
    ctx.fillStyle = ok ? PALETTE.hudText : PALETTE.hudDim;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`${i + 1}. ${recipe.name}`, x + 22, ry + 20);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(recipe.desc, x + 22, ry + 38);
    const cost = Object.entries(recipe.cost)
      .map(([item, count]) => `${count} ${ITEM_LABELS[item]}`)
      .join(' + ');
    ctx.textAlign = 'right';
    ctx.fillStyle = ok ? PALETTE.gold : '#8a7a9e';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(cost + (recipe.needsFire ? ' · needs fire' : ''), x + w - 22, ry + 20);
    ctx.textAlign = 'left';
  });
}

export function drawHud(ctx, s, opts = {}) {
  const p = s.player;
  // Health hearts (5 hearts, 20 hp each).
  panel(ctx, 16, 12, 190, 60);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('HEALTH', 28, 30);
  for (let i = 0; i < 5; i += 1) {
    const filled = p.hp > i * 20;
    const partial = p.hp > i * 20 && p.hp < (i + 1) * 20;
    heart(ctx, 34 + i * 28, 46, 11, filled);
    if (partial) {
      ctx.fillStyle = 'rgba(224,72,107,0.5)';
      ctx.fillRect(34 + i * 28 - 11, 46 - 11, 11, 22);
    }
  }
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(String(Math.ceil(p.hp)), 176, 50);
  // Hunger bar with a drumstick.
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('HUNGER', 222, 30);
  drumstick(ctx, 232, 48, 1);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.roundRect(248, 38, 130, 16, 8);
  ctx.fill();
  ctx.fillStyle = p.hunger < 25 ? '#d94f6b' : '#e8a33c';
  ctx.beginPath();
  ctx.roundRect(248, 38, Math.max(16, 130 * (p.hunger / 100)), 16, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(String(Math.ceil(p.hunger)), 384, 51);
  resourceStrip(ctx, s);
  dayDial(ctx, s);
  // Objective line.
  const lanterns = p.lanterns;
  const objective = lanterns >= 2
    ? 'Lanterns raised — survive until dawn.'
    : `Survive until dawn — raise 2 lanterns (${lanterns}/2).`;
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px system-ui, sans-serif';
  const ow = ctx.measureText(objective).width + 28;
  panel(ctx, (VIEW_W - ow) / 2, 76, ow, 28);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(objective, VIEW_W / 2, 95);
  // Dash cooldown pip.
  if (p.dashCd > 0) {
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('Dash recharging…', VIEW_W - 90, VIEW_H - 90);
  }
  hotbar(ctx, s);
  // Toast message.
  if (s.messageT > 0 && s.message) {
    ctx.textAlign = 'center';
    ctx.globalAlpha = Math.min(1, s.messageT);
    ctx.font = 'bold 16px system-ui, sans-serif';
    const mw = ctx.measureText(s.message).width + 28;
    panel(ctx, (VIEW_W - mw) / 2, VIEW_H - 128, mw, 30);
    ctx.fillStyle = PALETTE.hudText;
    ctx.fillText(s.message, VIEW_W / 2, VIEW_H - 107);
    ctx.globalAlpha = 1;
  }
  if (s.craftOpen) craftMenu(ctx, s);
  if (opts.muted) {
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('Muted (M)', VIEW_W - 16, 100);
  }
}
