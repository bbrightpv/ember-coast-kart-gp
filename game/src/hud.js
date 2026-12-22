// HUD and screens: position and lap readouts, speed, item slot with its
// roulette, live standings tower, circuit minimap, countdown lights,
// race messages, the title card and the finish classification.

import { ITEM_NAMES, PALETTE, RACE, VIEW } from './config.js';
import { ITEMS } from './items.js';

function panel(ctx, x, y, w, h, radius = 16) {
  ctx.fillStyle = 'rgba(16,24,38,0.66)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,247,232,0.28)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, value, x, y, size, colour = PALETTE.paper, align = 'left', weight = 800) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px system-ui, 'Segoe UI', sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

export function formatTime(seconds) {
  if (!isFinite(seconds) || seconds <= 0) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function ordinal(n) {
  return ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][n - 1] || `${n}th`;
}

// Item icons drawn as simple bold shapes so they read before they hit.
export function drawItemIcon(ctx, kind, x, y, size) {
  const item = ITEMS[kind];
  if (!item) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = item.colour;
  ctx.strokeStyle = item.colour;
  if (item.icon === 'flame') {
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.55);
    ctx.quadraticCurveTo(size * 0.42, -size * 0.05, size * 0.3, size * 0.3);
    ctx.quadraticCurveTo(size * 0.18, size * 0.58, 0, size * 0.58);
    ctx.quadraticCurveTo(-size * 0.34, size * 0.5, -size * 0.32, size * 0.12);
    ctx.quadraticCurveTo(-size * 0.3, -size * 0.2, 0, -size * 0.55);
    ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.arc(0, size * 0.24, size * 0.17, 0, Math.PI * 2);
    ctx.fill();
  } else if (item.icon === 'orb') {
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d8fff8';
    ctx.lineWidth = size * 0.09;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.27, Math.PI * 0.15, Math.PI * 0.95);
    ctx.stroke();
  } else if (item.icon === 'slick') {
    ctx.beginPath();
    ctx.ellipse(0, size * 0.12, size * 0.5, size * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8be09a';
    ctx.beginPath();
    ctx.ellipse(-size * 0.14, size * 0.02, size * 0.24, size * 0.13, -0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (item.icon === 'sun') {
    ctx.lineWidth = size * 0.11;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * size * 0.34, Math.sin(a) * size * 0.34);
      ctx.lineTo(Math.cos(a) * size * 0.56, Math.sin(a) * size * 0.56);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (item.icon === 'bell') {
    ctx.beginPath();
    ctx.moveTo(-size * 0.4, size * 0.34);
    ctx.quadraticCurveTo(-size * 0.36, -size * 0.34, 0, -size * 0.46);
    ctx.quadraticCurveTo(size * 0.36, -size * 0.34, size * 0.4, size * 0.34);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-size * 0.48, size * 0.34, size * 0.96, size * 0.12);
    ctx.beginPath();
    ctx.arc(0, size * 0.58, size * 0.13, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawItemSlot(ctx, race) {
  const player = race.player;
  const x = VIEW.width - 150;
  const y = 26;
  panel(ctx, x, y, 124, 124, 20);
  text(ctx, 'ITEM', x + 62, y + 20, 17, 'rgba(255,247,232,0.75)', 'center', 700);
  if (player.itemRoulette > 0) {
    const kinds = Object.keys(ITEMS);
    const kind = kinds[Math.floor(race.time * 14) % kinds.length];
    drawItemIcon(ctx, kind, x + 62, y + 72, 62);
  } else if (player.item) {
    drawItemIcon(ctx, player.item, x + 62, y + 66, 66);
    text(ctx, ITEM_NAMES[player.item], x + 62, y + 108, 16, PALETTE.accent, 'center', 800);
  } else {
    text(ctx, '?', x + 62, y + 74, 54, 'rgba(255,247,232,0.35)', 'center', 900);
  }
}

function drawStandings(ctx, race) {
  const sorted = race.standings;
  const x = 24;
  const y = 150;
  panel(ctx, x, y, 196, 34 + sorted.length * 30, 16);
  text(ctx, 'STANDINGS', x + 16, y + 20, 16, 'rgba(255,247,232,0.75)', 'left', 700);
  sorted.forEach((kart, i) => {
    const rowY = y + 52 + i * 30;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,179,71,0.28)';
      ctx.beginPath();
      ctx.roundRect(x + 8, rowY - 14, 180, 27, 8);
      ctx.fill();
    }
    text(ctx, `${i + 1}`, x + 18, rowY, 19, PALETTE.paper, 'left', 800);
    ctx.fillStyle = kart.body;
    ctx.beginPath();
    ctx.roundRect(x + 42, rowY - 8, 22, 15, 4);
    ctx.fill();
    text(ctx, kart.name, x + 74, rowY, 18, kart.isPlayer ? PALETTE.accent : PALETTE.paper, 'left', 800);
    if (kart.finished) text(ctx, 'FIN', x + 182, rowY, 14, '#7fd4c9', 'right', 800);
  });
}

function drawMinimap(ctx, race) {
  const points = race.minimap;
  if (!points || points.length === 0) return;
  const w = 190;
  const h = 150;
  const x = VIEW.width - w - 26;
  const y = VIEW.height - h - 24;
  panel(ctx, x, y, w, h, 16);
  const pad = 18;
  const px = (p) => x + pad + p.x * (w - pad * 2);
  const py = (p) => y + pad + p.y * (h - pad * 2);
  ctx.strokeStyle = 'rgba(255,247,232,0.85)';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  points.forEach((p, i) => {
    if (i === 0) ctx.moveTo(px(p), py(p));
    else ctx.lineTo(px(p), py(p));
  });
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(23,32,46,0.9)';
  ctx.lineWidth = 2;
  ctx.stroke();
  const total = race.trackLength;
  for (const kart of race.karts) {
    const fraction = ((kart.z % total) + total) % total / total;
    const p = points[Math.floor(fraction * points.length) % points.length];
    ctx.fillStyle = kart.body;
    ctx.strokeStyle = kart.isPlayer ? '#fff7e8' : 'rgba(23,32,46,0.8)';
    ctx.lineWidth = kart.isPlayer ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(px(p), py(p), kart.isPlayer ? 8 : 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

export function drawHud(ctx, race) {
  const player = race.player;
  // Position and lap, top-left.
  panel(ctx, 24, 24, 250, 108, 18);
  text(ctx, ordinal(player.position), 44, 66, 58, PALETTE.accent, 'left', 900);
  text(ctx, `of ${race.karts.length}`, 150, 78, 22, 'rgba(255,247,232,0.8)', 'left', 700);
  text(ctx, `LAP ${Math.min(player.lap, RACE.laps)}/${RACE.laps}`, 44, 112, 26, PALETTE.paper, 'left', 800);
  text(ctx, formatTime(race.raceTime), 262, 112, 24, 'rgba(255,247,232,0.85)', 'right', 700);

  drawStandings(ctx, race);
  drawItemSlot(ctx, race);
  drawMinimap(ctx, race);

  // Speedometer, bottom-left, with a drift-charge arc.
  const kmh = Math.round(player.speed * 0.016);
  panel(ctx, 24, VIEW.height - 118, 220, 94, 18);
  text(ctx, `${kmh}`, 44, VIEW.height - 82, 52, PALETTE.paper, 'left', 900);
  text(ctx, 'km/h', 158, VIEW.height - 68, 20, 'rgba(255,247,232,0.75)', 'left', 700);
  if (player.drifting || player.driftCharge > 0) {
    const full = player.driftCharge >= 0.5;
    ctx.fillStyle = 'rgba(255,247,232,0.25)';
    ctx.beginPath();
    ctx.roundRect(44, VIEW.height - 46, 180, 12, 6);
    ctx.fill();
    ctx.fillStyle = full ? '#ffb347' : '#7fd4c9';
    ctx.beginPath();
    ctx.roundRect(44, VIEW.height - 46, 180 * Math.min(1, player.driftCharge / 0.9), 12, 6);
    ctx.fill();
    text(ctx, full ? 'RELEASE FOR BOOST' : 'DRIFTING…', 44, VIEW.height - 132, 17, PALETTE.accent, 'left', 800);
  }
  if (player.boostTimer > 0) {
    text(ctx, 'BOOST!', VIEW.width / 2, VIEW.height * 0.56, 34, '#ffb347', 'center', 900);
  }

  // Centre message ticker (item events, lap calls).
  if (race.message && race.messageTimer > 0) {
    const alpha = Math.min(1, race.messageTimer);
    ctx.globalAlpha = alpha;
    text(ctx, race.message, VIEW.width / 2, 96, 36, PALETTE.paper, 'center', 900);
    ctx.globalAlpha = 1;
  }
  if (race.bigMessage && race.bigMessageTimer > 0) {
    const scale = 1 + Math.max(0, race.bigMessageTimer - 1.6) * 0.5;
    text(ctx, race.bigMessage, VIEW.width / 2, VIEW.height * 0.34, 84 * scale, PALETTE.accent, 'center', 900);
  }
}

export function drawCountdown(ctx, race) {
  const stage = Math.ceil(race.countdown);
  const cx = VIEW.width / 2;
  const cy = 120;
  panel(ctx, cx - 150, cy - 46, 300, 92, 20);
  for (let i = 0; i < 3; i++) {
    const lit = race.countdown > 0 ? (3 - stage) >= i : true;
    ctx.fillStyle = race.countdown <= 0 ? '#35b558' : lit ? '#e8433c' : 'rgba(255,247,232,0.22)';
    ctx.beginPath();
    ctx.arc(cx - 84 + i * 84, cy, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(23,32,46,0.6)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  if (race.countdown <= 0) {
    text(ctx, 'GO!', cx, VIEW.height * 0.36, 110, '#7be495', 'center', 900);
  }
}

export function drawTitle(ctx, race) {
  ctx.fillStyle = 'rgba(10,16,30,0.34)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cx = VIEW.width / 2;
  text(ctx, 'EMBER COAST', cx, 150, 96, PALETTE.paper, 'center', 900);
  text(ctx, 'K A R T   G P', cx, 224, 54, PALETTE.accent, 'center', 900);
  text(ctx, '3 laps · 8 karts · items, drifts and a sunset finish', cx, 282, 27, PALETTE.paper, 'center', 600);
  panel(ctx, cx - 330, 330, 660, 196, 20);
  const lines = [
    'Drive   Arrow keys / WASD   (or hold the mouse to steer)',
    'Drift   Hold Shift or Space through a corner, release to boost',
    'Item    E, Enter or click — grab the glowing ? boxes',
    'Pause P · Sound M',
  ];
  lines.forEach((line, i) => {
    text(ctx, line, cx, 372 + i * 42, 25, PALETTE.paper, 'center', 600);
  });
  const pulse = 0.75 + Math.sin(race.time * 4) * 0.25;
  ctx.globalAlpha = pulse;
  text(ctx, 'Press Enter or tap START to race', cx, 596, 34, PALETTE.accent, 'center', 900);
  ctx.globalAlpha = 1;
}

export function drawFinish(ctx, race) {
  ctx.fillStyle = 'rgba(10,16,30,0.52)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cx = VIEW.width / 2;
  const playerPlace = race.player.position;
  text(ctx, playerPlace === 1 ? 'YOU WIN THE EMBER COAST GP!' : `FINISH — ${ordinal(playerPlace)} PLACE`,
    cx, 92, 54, playerPlace === 1 ? '#ffd98a' : PALETTE.paper, 'center', 900);
  const w = 620;
  const x = cx - w / 2;
  const y = 140;
  panel(ctx, x, y, w, 66 + race.standings.length * 44, 20);
  text(ctx, 'FINAL CLASSIFICATION', cx, y + 34, 24, 'rgba(255,247,232,0.8)', 'center', 800);
  race.standings.forEach((kart, i) => {
    const rowY = y + 86 + i * 44;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,179,71,0.3)';
      ctx.beginPath();
      ctx.roundRect(x + 14, rowY - 19, w - 28, 38, 10);
      ctx.fill();
    }
    text(ctx, `${i + 1}.`, x + 44, rowY, 27, PALETTE.paper, 'left', 900);
    ctx.fillStyle = kart.body;
    ctx.beginPath();
    ctx.roundRect(x + 96, rowY - 11, 34, 22, 6);
    ctx.fill();
    text(ctx, kart.name, x + 150, rowY, 27, kart.isPlayer ? PALETTE.accent : PALETTE.paper, 'left', 800);
    const label = kart.finishTime > 0 ? formatTime(kart.finishTime) : (kart.finished ? 'finished' : 'racing…');
    text(ctx, label, x + w - 44, rowY, 25, 'rgba(255,247,232,0.9)', 'right', 700);
  });
  text(ctx, 'Press Enter to race again', cx, y + 96 + race.standings.length * 44, 28, PALETTE.accent, 'center', 800);
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(10,16,30,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, 'PAUSED', VIEW.width / 2, VIEW.height / 2 - 20, 64, PALETTE.paper, 'center', 900);
  text(ctx, 'Press P to keep racing', VIEW.width / 2, VIEW.height / 2 + 44, 27, PALETTE.accent, 'center', 700);
}
