// Renderer: a pseudo-3D road over a sunset coast. Sky, sun, sea and
// headlands are painted first; road segments are projected far-to-near;
// scenery, item boxes, slicks, orbs and karts are vector drawings placed
// by the same projection, so the whole scene is the game's own art.

import { PALETTE, ROAD, VIEW, clamp } from './config.js';
import { findSegment, getSegments, getTrackLength } from './track.js';

export const particles = [];

export function spawnParticles(kind, x, y, colour) {
  const count = kind === 'flame' ? 3 : kind === 'sparkle' ? 14 : 6;
  for (let i = 0; i < count; i++) {
    particles.push({
      kind,
      x: x + (Math.random() - 0.5) * 46,
      y: y + (Math.random() - 0.5) * 14,
      vx: (Math.random() - 0.5) * (kind === 'sparkle' ? 260 : 90),
      vy: kind === 'flame' ? 120 + Math.random() * 140 : -30 - Math.random() * 90,
      life: kind === 'sparkle' ? 0.8 : 0.45,
      age: 0,
      colour,
      size: kind === 'flame' ? 15 + Math.random() * 16 : 6 + Math.random() * 10,
    });
  }
}

function updateParticles(ctx, dt) {
  for (const p of particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'smoke' || p.kind === 'dust') p.size += dt * 42;
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    if (particles[i].age >= particles[i].life) particles.splice(i, 1);
  }
  for (const p of particles) {
    const t = 1 - p.age / p.life;
    ctx.globalAlpha = t * (p.kind === 'flame' ? 0.9 : 0.55);
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (p.kind === 'flame' ? t : 1), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

function project(p, cameraX, cameraY, cameraZ, width, height) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = p.world.y - cameraY;
  p.camera.z = p.world.z - cameraZ;
  p.screen.scale = ROAD.cameraDepth / Math.max(1, p.camera.z);
  p.screen.x = Math.round(width / 2 + p.screen.scale * p.camera.x * width / 2);
  p.screen.y = Math.round(height / 2 - p.screen.scale * p.camera.y * height / 2);
  p.screen.w = Math.round(p.screen.scale * ROAD.roadWidth * width / 2);
}

function drawSkyAndSea(ctx, width, height, skyShift, time) {
  const horizon = height * 0.52;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.55, PALETTE.skyMid);
  sky.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, horizon + 2);

  // Low sun with a soft halo, drifting slowly against the steering.
  const sunX = width * 0.68 - skyShift * 0.35;
  const sunY = horizon - height * 0.13;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, height * 0.42);
  glow.addColorStop(0, PALETTE.sunGlow);
  glow.addColorStop(1, 'rgba(255,166,88,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, horizon + 2);
  ctx.fillStyle = PALETTE.sunCore;
  ctx.beginPath();
  ctx.arc(sunX, sunY, height * 0.075, 0, Math.PI * 2);
  ctx.fill();

  // Headlands: two parallax ridges.
  ridge(ctx, width, horizon, skyShift * 0.5, height * 0.16, '#3c2d5e', 0.9);
  ridge(ctx, width, horizon, skyShift, height * 0.1, '#274b5e', 1.7);

  // Sea band under the horizon on the left, sand and grass elsewhere;
  // the road polygons paint over the middle of this.
  const sea = ctx.createLinearGradient(0, horizon, 0, height);
  sea.addColorStop(0, '#1b7f8c');
  sea.addColorStop(0.25, PALETTE.sea);
  sea.addColorStop(1, '#0d3d52');
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizon, width, height - horizon);
  ctx.fillStyle = 'rgba(127,212,201,0.5)';
  for (let i = 0; i < 46; i++) {
    const y = horizon + 4 + ((i * 37) % Math.max(10, height - horizon - 8));
    const x = ((i * 173 + Math.sin(time * 0.7 + i) * 22 - skyShift * 0.6) % (width + 120) + width + 120) % (width + 120) - 60;
    ctx.fillRect(x, y, 14 + (i % 5) * 7, 2);
  }
}

function ridge(ctx, width, horizon, shift, amp, colour, seed) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(0, horizon + 2);
  for (let x = 0; x <= width; x += 32) {
    const t = (x + shift) / width;
    const y = horizon - amp * (0.45 + 0.55 * Math.abs(Math.sin(t * 5.1 + seed)) * Math.abs(Math.cos(t * 2.3 + seed * 2)));
    ctx.lineTo(x, y);
  }
  ctx.lineTo(width, horizon + 2);
  ctx.closePath();
  ctx.fill();
}

function segmentColours(seg) {
  if (seg.color === 'finish') {
    return { road: '#e8e4da', grass: PALETTE.grassDark, rumble: '#17202e', lane: '#17202e' };
  }
  if (seg.color.startsWith('start')) {
    return {
      road: seg.color === 'startLight' ? '#565d6e' : '#4a4f5e',
      grass: PALETTE.sandLight, rumble: PALETTE.rumbleDark, lane: PALETTE.laneMark,
    };
  }
  const dark = seg.color === 'dark';
  return {
    road: dark ? PALETTE.roadDark : PALETTE.roadLight,
    grass: dark ? PALETTE.grassDark : PALETTE.grassLight,
    rumble: dark ? PALETTE.rumbleDark : PALETTE.rumbleLight,
    lane: dark ? null : PALETTE.laneMark,
  };
}

function drawSegment(ctx, width, seg) {
  const p1 = seg.p1.screen;
  const p2 = seg.p2.screen;
  const c = segmentColours(seg);
  const r1 = p1.w / 5.2;
  const r2 = p2.w / 5.2;
  const l1 = p1.w / 46;
  const l2 = p2.w / 46;

  // Verge: grass on the landward side, sand toward the sea (left).
  ctx.fillStyle = c.grass;
  ctx.fillRect(0, p2.y, width, p1.y - p2.y);
  ctx.fillStyle = seg.color === 'dark' ? PALETTE.sandDark : PALETTE.sandLight;
  polygon(ctx, 0, p1.y, p1.x - p1.w - r1 * 2.6, p1.y, p2.x - p2.w - r2 * 2.6, p2.y, 0, p2.y,
    seg.color === 'dark' ? PALETTE.sandDark : PALETTE.sandLight);

  polygon(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, c.rumble);
  polygon(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, c.rumble);
  polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, c.road);
  if (c.lane) {
    const laneW1 = (p1.w * 2) / ROAD.lanes;
    const laneW2 = (p2.w * 2) / ROAD.lanes;
    let lx1 = p1.x - p1.w + laneW1;
    let lx2 = p2.x - p2.w + laneW2;
    for (let lane = 1; lane < ROAD.lanes; lane++) {
      polygon(ctx, lx1 - l1 / 2, p1.y, lx1 + l1 / 2, p1.y, lx2 + l2 / 2, p2.y, lx2 - l2 / 2, p2.y, c.lane);
      lx1 += laneW1;
      lx2 += laneW2;
    }
  }
  if (seg.fog > 0) {
    ctx.globalAlpha = seg.fog * 0.55;
    ctx.fillStyle = '#e8875a';
    ctx.fillRect(0, p2.y, width, p1.y - p2.y);
    ctx.globalAlpha = 1;
  }
}

// --- Vector scenery -----------------------------------------------------

function drawPalm(ctx, x, y, s) {
  ctx.strokeStyle = '#7a4a2b';
  ctx.lineWidth = Math.max(1, s * 0.055);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + s * 0.12, y - s * 0.55, x + s * 0.3, y - s * 0.92);
  ctx.stroke();
  ctx.strokeStyle = '#2e7d4f';
  ctx.lineWidth = Math.max(1, s * 0.045);
  for (let i = 0; i < 6; i++) {
    const angle = -0.25 - i * 0.5;
    ctx.beginPath();
    ctx.moveTo(x + s * 0.3, y - s * 0.92);
    ctx.quadraticCurveTo(
      x + s * 0.3 + Math.cos(angle) * s * 0.42,
      y - s * 0.92 + Math.sin(angle) * s * 0.3 - s * 0.16,
      x + s * 0.3 + Math.cos(angle) * s * 0.66,
      y - s * 0.92 + Math.sin(angle) * s * 0.34 + s * 0.14,
    );
    ctx.stroke();
  }
}

function drawPine(ctx, x, y, s) {
  ctx.fillStyle = '#5d3a22';
  ctx.fillRect(x - s * 0.035, y - s * 0.22, s * 0.07, s * 0.22);
  ctx.fillStyle = '#1f5c40';
  for (let i = 0; i < 3; i++) {
    const w = s * (0.52 - i * 0.13);
    const top = y - s * (0.62 + i * 0.3);
    ctx.beginPath();
    ctx.moveTo(x - w / 2, top + s * 0.42);
    ctx.lineTo(x, top);
    ctx.lineTo(x + w / 2, top + s * 0.42);
    ctx.closePath();
    ctx.fill();
  }
}

function drawRock(ctx, x, y, s) {
  ctx.fillStyle = '#6b7280';
  ctx.beginPath();
  ctx.moveTo(x - s * 0.3, y);
  ctx.lineTo(x - s * 0.18, y - s * 0.3);
  ctx.lineTo(x + s * 0.08, y - s * 0.42);
  ctx.lineTo(x + s * 0.32, y - s * 0.16);
  ctx.lineTo(x + s * 0.3, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#9ca3af';
  ctx.beginPath();
  ctx.moveTo(x - s * 0.18, y - s * 0.3);
  ctx.lineTo(x + s * 0.08, y - s * 0.42);
  ctx.lineTo(x + s * 0.1, y - s * 0.1);
  ctx.lineTo(x - s * 0.05, y - s * 0.08);
  ctx.closePath();
  ctx.fill();
}

function drawLamp(ctx, x, y, s) {
  ctx.strokeStyle = '#26303e';
  ctx.lineWidth = Math.max(1, s * 0.035);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - s * 0.95);
  ctx.stroke();
  const glow = ctx.createRadialGradient(x, y - s * 0.98, 1, x, y - s * 0.98, s * 0.3);
  glow.addColorStop(0, 'rgba(255,217,138,0.95)');
  glow.addColorStop(1, 'rgba(255,217,138,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y - s * 0.98, s * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.arc(x, y - s * 0.98, Math.max(1.5, s * 0.055), 0, Math.PI * 2);
  ctx.fill();
}

function drawUmbrella(ctx, x, y, s) {
  ctx.strokeStyle = '#f3ead8';
  ctx.lineWidth = Math.max(1, s * 0.03);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + s * 0.08, y - s * 0.62);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? '#f3ead8' : '#e2703a';
    ctx.beginPath();
    ctx.moveTo(x + s * 0.08, y - s * 0.78);
    ctx.arc(x + s * 0.08, y - s * 0.6, s * 0.52, Math.PI + i * Math.PI / 4, Math.PI + (i + 1) * Math.PI / 4);
    ctx.closePath();
    ctx.fill();
  }
}

function drawSign(ctx, x, y, s) {
  ctx.fillStyle = '#5d3a22';
  ctx.fillRect(x - s * 0.03, y - s * 0.55, s * 0.06, s * 0.55);
  ctx.fillStyle = '#14586e';
  const w = s * 0.78;
  const h = s * 0.3;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - s * 0.92, w, h, s * 0.05);
  ctx.fill();
  ctx.fillStyle = '#fff7e8';
  ctx.font = `700 ${Math.max(6, s * 0.16)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EMBER COAST', x, y - s * 0.92 + h / 2);
}

function drawLighthouse(ctx, x, y, s) {
  const w = s * 0.34;
  const h = s * 1.5;
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#c8433c' : '#f3ead8';
    const topW = w * (1 - i * 0.09);
    const botW = w * (1 - (i + 1) * 0.09) + w * 0.09;
    polygon(ctx,
      x - botW / 2, y - (h / 5) * i,
      x + botW / 2, y - (h / 5) * i,
      x + topW / 2, y - (h / 5) * (i + 1),
      x - topW / 2, y - (h / 5) * (i + 1),
      ctx.fillStyle);
  }
  ctx.fillStyle = '#26303e';
  ctx.fillRect(x - w * 0.34, y - h - s * 0.16, w * 0.68, s * 0.16);
  const beam = ctx.createRadialGradient(x, y - h - s * 0.08, 2, x, y - h - s * 0.08, s * 0.8);
  beam.addColorStop(0, 'rgba(255,240,190,0.95)');
  beam.addColorStop(1, 'rgba(255,240,190,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.arc(x, y - h - s * 0.08, s * 0.8, 0, Math.PI * 2);
  ctx.fill();
}

function drawArch(ctx, x, y, s, roadHalfWidth) {
  const w = roadHalfWidth * 2.3;
  const h = s * 1.15;
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(x - w / 2, y - h, s * 0.09, h);
  ctx.fillRect(x + w / 2 - s * 0.09, y - h, s * 0.09, h);
  ctx.fillStyle = '#c8433c';
  ctx.beginPath();
  ctx.roundRect(x - w / 2 - s * 0.06, y - h - s * 0.34, w + s * 0.12, s * 0.36, s * 0.08);
  ctx.fill();
  ctx.fillStyle = '#fff7e8';
  ctx.font = `800 ${Math.max(7, s * 0.22)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EMBER COAST GP', x, y - h - s * 0.16);
}

const SCENERY = {
  palm: drawPalm, pine: drawPine, rock: drawRock, lamp: drawLamp,
  umbrella: drawUmbrella, sign: drawSign, lighthouse: drawLighthouse,
};

// --- Karts, boxes and hazards -------------------------------------------

export function drawKart(ctx, kart, x, y, scale, time) {
  const w = 190 * scale;
  const h = 118 * scale;
  if (w < 4) return;
  const bounce = Math.abs(Math.sin(time * 14 + kart.wobblePhase)) * h * 0.03 * Math.min(1, kart.speed / 6000);
  const lean = kart.steerVisual * w * 0.06;
  ctx.save();
  ctx.translate(x, y - bounce);
  if (kart.spinTimer > 0) {
    ctx.translate(0, -h * 0.4);
    ctx.rotate(Math.sin(kart.spinAngle) * 0.9);
    ctx.scale(Math.cos(kart.spinAngle) * 0.7 + 0.3, 1);
    ctx.translate(0, h * 0.4);
  }
  // Shadow.
  ctx.fillStyle = 'rgba(10,16,26,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, h * 0.04, w * 0.52, h * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#14181f';
  const wheel = (wx, wy, ww, wh) => {
    ctx.beginPath();
    ctx.roundRect(wx - ww / 2, wy - wh / 2, ww, wh, ww * 0.32);
    ctx.fill();
    ctx.fillStyle = '#3a4152';
    ctx.beginPath();
    ctx.arc(wx, wy, ww * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#14181f';
  };
  wheel(-w * 0.44, -h * 0.16, w * 0.2, h * 0.42);
  wheel(w * 0.44, -h * 0.16, w * 0.2, h * 0.42);
  wheel(-w * 0.34, -h * 0.52, w * 0.14, h * 0.3);
  wheel(w * 0.34, -h * 0.52, w * 0.14, h * 0.3);
  // Body: nose, side pods, rear wing.
  ctx.fillStyle = kart.body;
  ctx.beginPath();
  ctx.moveTo(-w * 0.3 + lean * 0.4, -h * 0.62);
  ctx.lineTo(w * 0.3 + lean * 0.4, -h * 0.62);
  ctx.lineTo(w * 0.46, -h * 0.12);
  ctx.lineTo(-w * 0.46, -h * 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = kart.trim;
  ctx.beginPath();
  ctx.moveTo(-w * 0.13 + lean * 0.4, -h * 0.62);
  ctx.lineTo(w * 0.13 + lean * 0.4, -h * 0.62);
  ctx.lineTo(w * 0.2, -h * 0.14);
  ctx.lineTo(-w * 0.2, -h * 0.14);
  ctx.closePath();
  ctx.fill();
  // Exhausts.
  ctx.fillStyle = '#596273';
  ctx.fillRect(-w * 0.24, -h * 0.2, w * 0.11, h * 0.1);
  ctx.fillRect(w * 0.13, -h * 0.2, w * 0.11, h * 0.1);
  // Seat and driver.
  ctx.fillStyle = '#26303e';
  ctx.beginPath();
  ctx.roundRect(-w * 0.2 + lean * 0.6, -h * 0.86, w * 0.4, h * 0.34, w * 0.08);
  ctx.fill();
  ctx.fillStyle = kart.body;
  ctx.beginPath();
  ctx.roundRect(-w * 0.17 + lean * 0.7, -h * 0.92, w * 0.34, h * 0.3, w * 0.1);
  ctx.fill();
  // Helmet with visor stripe.
  ctx.fillStyle = kart.helmet;
  ctx.beginPath();
  ctx.arc(lean * 0.8, -h * 1.02, w * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = kart.body;
  ctx.beginPath();
  ctx.arc(lean * 0.8, -h * 1.02, w * 0.17, Math.PI * 1.08, Math.PI * 1.92);
  ctx.lineTo(lean * 0.8, -h * 1.02);
  ctx.fill();
  // Rear wing on struts.
  ctx.fillStyle = '#26303e';
  ctx.fillRect(-w * 0.05, -h * 0.78, w * 0.1, h * 0.2);
  ctx.fillStyle = kart.body;
  ctx.beginPath();
  ctx.roundRect(-w * 0.48 + lean * 0.3, -h * 0.94, w * 0.96, h * 0.15, h * 0.05);
  ctx.fill();
  ctx.fillStyle = kart.trim;
  ctx.fillRect(-w * 0.48 + lean * 0.3, -h * 0.94, w * 0.96, h * 0.045);
  // Shield bubble.
  if (kart.shieldTimer > 0) {
    ctx.strokeStyle = 'rgba(255,213,79,0.85)';
    ctx.lineWidth = Math.max(1.5, w * 0.02);
    ctx.fillStyle = 'rgba(255,213,79,0.14)';
    ctx.beginPath();
    ctx.arc(0, -h * 0.55, w * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawItemBox(ctx, x, y, size, time, index) {
  const bob = Math.sin(time * 3.2 + index) * size * 0.09;
  const spin = Math.abs(Math.cos(time * 2.4 + index)) * 0.55 + 0.45;
  ctx.save();
  ctx.translate(x, y - size * 0.75 + bob);
  ctx.scale(spin, 1);
  const grad = ctx.createLinearGradient(-size / 2, -size / 2, size / 2, size / 2);
  grad.addColorStop(0, '#7fd4c9');
  grad.addColorStop(0.5, '#1fb6ac');
  grad.addColorStop(1, '#8b5cf6');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(-size / 2, -size / 2, size, size, size * 0.18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,247,232,0.9)';
  ctx.lineWidth = Math.max(1, size * 0.05);
  ctx.stroke();
  ctx.fillStyle = '#fff7e8';
  ctx.font = `900 ${size * 0.62}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, size * 0.03);
  ctx.restore();
  ctx.fillStyle = 'rgba(10,16,26,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y, size * 0.42, size * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawSlick(ctx, x, y, w) {
  ctx.fillStyle = 'rgba(24,92,52,0.88)';
  ctx.beginPath();
  ctx.ellipse(x, y, w * 0.34, w * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(120,220,150,0.75)';
  ctx.beginPath();
  ctx.ellipse(x - w * 0.1, y - w * 0.02, w * 0.16, w * 0.04, -0.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawOrb(ctx, x, y, size, time) {
  const pulse = 1 + Math.sin(time * 10) * 0.12;
  const grad = ctx.createRadialGradient(x, y - size * 0.4, 1, x, y - size * 0.4, size * pulse);
  grad.addColorStop(0, '#d8fff8');
  grad.addColorStop(0.55, '#1fb6ac');
  grad.addColorStop(1, 'rgba(20,88,110,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y - size * 0.4, size * pulse, 0, Math.PI * 2);
  ctx.fill();
}

// --- Main scene -----------------------------------------------------------

export function renderScene(ctx, race, dt) {
  const width = VIEW.width;
  const height = VIEW.height;
  const player = race.player;
  const baseSegment = findSegment(race.position);
  const basePercent = (race.position % ROAD.segmentLength) / ROAD.segmentLength;
  const playerSegment = findSegment(race.position + ROAD.playerZ);
  const playerPercent = ((race.position + ROAD.playerZ) % ROAD.segmentLength) / ROAD.segmentLength;
  const playerY = playerSegment.p1.world.y +
    (playerSegment.p2.world.y - playerSegment.p1.world.y) * playerPercent;
  const maxY = height;

  drawSkyAndSea(ctx, width, height, race.skyShift, race.time);

  let x = 0;
  let dx = -(baseSegment.curve * basePercent);
  const segments = getSegments();
  const total = segments.length;

  for (let n = 0; n < ROAD.drawDistance; n++) {
    const seg = segments[(baseSegment.index + n) % total];
    seg.looped = seg.index < baseSegment.index;
    seg.fog = Math.pow(n / ROAD.drawDistance, 2.2) * 0.85;
    seg.clip = maxY;
    const loopOffset = seg.looped ? getTrackLength() : 0;
    project(seg.p1, player.offset * ROAD.roadWidth - x, playerY + ROAD.cameraHeight,
      race.position - loopOffset, width, height);
    project(seg.p2, player.offset * ROAD.roadWidth - x - dx, playerY + ROAD.cameraHeight,
      race.position - loopOffset, width, height);
    x += dx;
    dx += seg.curve;
    seg.p1.world.x = 0;
    seg.p2.world.x = 0;
    if (seg.p1.camera.z <= ROAD.cameraDepth || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) {
      seg.hidden = true;
      continue;
    }
    seg.hidden = false;
    drawSegment(ctx, width, seg);
  }

  // Sprites, boxes, hazards and karts, far to near.
  for (let n = ROAD.drawDistance - 1; n >= 0; n--) {
    const seg = segments[(baseSegment.index + n) % total];
    if (seg.hidden) continue;
    const scale = seg.p1.screen.scale;
    const roadHalf = seg.p1.screen.w;
    for (const sprite of seg.sprites) {
      const sx = seg.p1.screen.x + scale * sprite.offset * ROAD.roadWidth * width / 2;
      const sy = seg.p1.screen.y;
      const size = scale * 620000 * sprite.scale;
      if (sprite.kind === 'arch') drawArch(ctx, seg.p1.screen.x, sy, size * 0.55, roadHalf);
      else if (SCENERY[sprite.kind]) SCENERY[sprite.kind](ctx, sx, sy, size);
    }
    if (seg.itemBox) {
      seg.itemBox.offsets.forEach((offset, i) => {
        if (seg.itemBox.taken[i]) return;
        const bx = seg.p1.screen.x + scale * offset * ROAD.roadWidth * width / 2;
        drawItemBox(ctx, bx, seg.p1.screen.y, Math.max(6, scale * 270000), race.time, i);
      });
    }
    for (const slick of race.slicks) {
      if (findSegment(slick.z) !== seg) continue;
      const sx = seg.p1.screen.x + scale * slick.offset * ROAD.roadWidth * width / 2;
      drawSlick(ctx, sx, seg.p1.screen.y, roadHalf);
    }
    for (const orb of race.projectiles) {
      if (findSegment(orb.z) !== seg) continue;
      const ox = seg.p1.screen.x + scale * orb.offset * ROAD.roadWidth * width / 2;
      drawOrb(ctx, ox, seg.p1.screen.y, Math.max(5, scale * 230000), race.time);
    }
    for (const kart of race.karts) {
      if (kart.isPlayer) continue;
      if (findSegment(kart.z) !== seg) continue;
      const kx = seg.p1.screen.x + scale * kart.offset * ROAD.roadWidth * width / 2;
      drawKart(ctx, kart, kx, seg.p1.screen.y, roadHalf * 0.00295, race.time);
    }
  }

  // The player's own kart, low and large, with speed shake at boost.
  const speed01 = clamp(player.speed / 12200, 0, 1.25);
  const shake = player.boostTimer > 0 ? (Math.random() - 0.5) * 5 : 0;
  const playerScale = 1.55;
  const px = width / 2 + shake;
  const py = height - 26 + Math.sin(race.time * 18) * 2.2 * speed01;
  race.playerScreen = { x: px, y: py - 60, scale: playerScale };
  drawKart(ctx, player, px, py, playerScale, race.time);

  updateParticles(ctx, dt);
}
