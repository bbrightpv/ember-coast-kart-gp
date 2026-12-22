// Kart state and movement: the player's driving model (steer, drift,
// boost, off-road drag, bumps) and seven rival drivers who pick racing
// lines, avoid slicks, use items and rubber-band just enough to keep
// the race honest without ever feeling scripted.

import { KART, ROAD, ROSTER, clamp } from './config.js';
import { findSegment, getTrackLength } from './track.js';
import { rollItem, useItem, applyHit } from './items.js';

export function createKarts() {
  return ROSTER.map((entry, i) => ({
    index: i,
    name: entry.name,
    driver: entry.driver,
    body: entry.body,
    trim: entry.trim,
    helmet: entry.helmet,
    skill: entry.skill,
    isPlayer: i === 0,
    // Grid: two columns, player starts last for a proper comeback race.
    z: 0,
    offset: 0,
    speed: 0,
    lap: 1,
    progress: 0,
    position: i + 1,
    finished: false,
    finishTime: 0,
    item: null,
    itemRoulette: 0,
    boostTimer: 0,
    shieldTimer: 0,
    slowTimer: 0,
    spinTimer: 0,
    spinAngle: 0,
    driftCharge: 0,
    drifting: false,
    steerVisual: 0,
    wobblePhase: i * 1.7,
    aiTargetOffset: 0,
    aiThink: 0,
    aiItemDelay: 0,
    lastHitCause: '',
    bumpCooldown: 0,
  }));
}

// Place the field on the start grid behind the line, staggered pairs.
export function placeOnGrid(karts) {
  const order = [7, 3, 1, 5, 2, 6, 4, 0]; // roster indices, front to back
  order.forEach((rosterIndex, slot) => {
    const kart = karts[rosterIndex];
    const row = Math.floor(slot / 2);
    const behindLine = row * 1500 + 400;
    kart.z = getTrackLength() - behindLine;
    kart.offset = slot % 2 === 0 ? -0.42 : 0.42;
    kart.speed = 0;
    kart.lap = 1;
    kart.progress = -behindLine;
    kart.position = slot + 1;
  });
}

export function kartSegment(kart) {
  return findSegment(kart.z);
}

function wrapZ(z) {
  const len = getTrackLength();
  return ((z % len) + len) % len;
}

function tickTimers(kart, dt) {
  kart.boostTimer = Math.max(0, kart.boostTimer - dt);
  kart.shieldTimer = Math.max(0, kart.shieldTimer - dt);
  kart.slowTimer = Math.max(0, kart.slowTimer - dt);
  kart.bumpCooldown = Math.max(0, kart.bumpCooldown - dt);
  if (kart.spinTimer > 0) {
    kart.spinTimer -= dt;
    kart.spinAngle += dt * Math.PI * 4;
    if (kart.spinTimer <= 0) kart.spinAngle = 0;
  }
  if (kart.itemRoulette > 0) kart.itemRoulette -= dt;
}

export function topSpeedFor(kart, race) {
  let top = KART.maxSpeed;
  if (kart.boostTimer > 0) top = KART.driftBoostSpeed;
  if (kart.slowTimer > 0) top = Math.min(top, KART.maxSpeed * 0.55);
  if (kart.spinTimer > 0) top = Math.min(top, KART.maxSpeed * 0.18);
  if (!kart.isPlayer) {
    // Gentle rubber-banding around the player's progress.
    const gap = kart.progress - race.player.progress;
    const band = clamp(-gap / 90000, -0.035, 0.05);
    top *= kart.skill + band;
  }
  return top;
}

// Player driving. input: {left,right,up,down,drift} booleans.
export function drivePlayer(race, dt, input, events) {
  const kart = race.player;
  const seg = kartSegment(kart);
  const speed01 = kart.speed / KART.maxSpeed;
  const steerInput = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  kart.steerVisual += (steerInput - kart.steerVisual) * Math.min(1, dt * 10);

  const wantsDrift = input.drift && steerInput !== 0 && kart.speed > KART.maxSpeed * 0.42;
  if (wantsDrift) {
    kart.drifting = true;
    kart.driftCharge = Math.min(KART.driftChargeSeconds, kart.driftCharge + dt);
  } else {
    if (kart.drifting && kart.driftCharge >= KART.driftChargeSeconds * 0.55) {
      kart.boostTimer = Math.max(kart.boostTimer, KART.driftBoostSeconds);
      events.push({ type: 'driftBoost' });
    }
    kart.drifting = false;
    kart.driftCharge = 0;
  }

  const steerRate = KART.steerRate * (kart.drifting ? 1.45 : 1);
  kart.offset += steerInput * steerRate * dt * (0.35 + speed01 * 0.85);
  kart.offset -= seg.curve * speed01 * ROAD.centrifugal * dt * (kart.drifting ? 0.45 : 1);
  kart.offset = clamp(kart.offset, -2.6, 2.6);

  const top = topSpeedFor(kart, race);
  if (input.up) kart.speed += KART.accel * dt * (kart.boostTimer > 0 ? 1.7 : 1);
  else if (input.down) kart.speed += KART.braking * dt;
  else kart.speed += KART.decel * dt;

  const offRoad = Math.abs(kart.offset) > 1.02;
  if (offRoad && kart.speed > KART.offRoadLimit && kart.boostTimer <= 0) {
    kart.speed += KART.offRoadDecel * dt;
    if (Math.random() < dt * 22) events.push({ type: 'dust', kart });
  }
  if (kart.drifting && Math.random() < dt * 30) events.push({ type: 'smoke', kart });
  if (kart.boostTimer > 0) events.push({ type: 'flame', kart });

  kart.speed = clamp(kart.speed, 0, Math.max(top, kart.speed - 9000 * dt));
  if (kart.speed > top) kart.speed = Math.max(top, kart.speed - 6500 * dt);
  advance(race, kart, dt, events);
}

// One rival driver tick: racing line, traffic sense, item habits.
export function driveRival(race, kart, dt, rng, events) {
  const seg = kartSegment(kart);
  kart.aiThink -= dt;
  if (kart.aiThink <= 0) {
    kart.aiThink = 0.35 + rng() * 0.5;
    // Aim for the inside of the coming curve, with personal wobble.
    const ahead = findSegment(kart.z + 2600);
    kart.aiTargetOffset = clamp(-ahead.curve * 0.14 + Math.sin(race.time * 0.4 + kart.wobblePhase) * 0.3, -0.78, 0.78);
    // Sidestep a slick or a slower kart directly ahead.
    for (const slick of race.slicks) {
      const dz = slick.z - kart.z;
      if (dz > 0 && dz < 3200 && Math.abs(slick.offset - kart.offset) < 0.45) {
        kart.aiTargetOffset = clamp(slick.offset + (kart.offset >= slick.offset ? 0.75 : -0.75), -0.85, 0.85);
      }
    }
    for (const other of race.karts) {
      if (other === kart) continue;
      const dz = other.progress - kart.progress;
      if (dz > 0 && dz < 1800 && Math.abs(other.offset - kart.offset) < 0.4) {
        kart.aiTargetOffset = clamp(other.offset + (kart.offset >= other.offset ? 0.7 : -0.7), -0.85, 0.85);
      }
    }
    // Use a held item after a human-ish delay.
    if (kart.item && kart.itemRoulette <= 0) {
      kart.aiItemDelay -= 0.5;
      if (kart.aiItemDelay <= 0) {
        const note = useItem(race, kart);
        if (note) events.push({ type: 'note', text: note });
        kart.aiItemDelay = 2 + rng() * 4;
      }
    }
  }

  const steer = clamp((kart.aiTargetOffset - kart.offset) * 1.6, -1, 1);
  kart.steerVisual += (steer - kart.steerVisual) * Math.min(1, dt * 6);
  kart.drifting = Math.abs(seg.curve) >= 5 && kart.speed > KART.maxSpeed * 0.6;
  kart.offset += steer * 1.5 * dt;
  kart.offset -= seg.curve * (kart.speed / KART.maxSpeed) * ROAD.centrifugal * dt * 0.55;
  kart.offset = clamp(kart.offset, -1.05, 1.05);

  const top = topSpeedFor(kart, race);
  const curveBrake = Math.abs(seg.curve) >= 6 ? 0.86 : Math.abs(seg.curve) >= 4 ? 0.94 : 1;
  const target = top * curveBrake;
  if (kart.speed < target) kart.speed = Math.min(target, kart.speed + KART.accel * 0.92 * dt);
  else kart.speed = Math.max(target, kart.speed - 5200 * dt);
  if (kart.boostTimer > 0) events.push({ type: 'flame', kart });
  advance(race, kart, dt, events);
}

// Shared forward motion, lap counting, item-box pickup and slick hits.
function advance(race, kart, dt, events) {
  kart.z += kart.speed * dt;
  kart.progress += kart.speed * dt;
  const len = getTrackLength();
  if (kart.z >= len) kart.z -= len;
  // Lap comes from total progress, so the grid behind the line and the
  // wrap at the line can never invent or swallow a lap.
  const lapNow = kart.progress < 0 ? 1 : Math.floor(kart.progress / len) + 1;
  if (lapNow > kart.lap) {
    kart.lap = lapNow;
    if (kart.isPlayer) events.push({ type: 'lap', lap: kart.lap });
  }

  // Item boxes: crossing the row near an untaken box grants an item.
  const seg = kartSegment(kart);
  if (seg.itemBox && !kart.item && kart.itemRoulette <= 0 && !kart.finished) {
    seg.itemBox.offsets.forEach((boxOffset, i) => {
      if (!seg.itemBox.taken[i] && Math.abs(kart.offset - boxOffset) < 0.34) {
        seg.itemBox.taken[i] = true;
        kart.itemRoulette = 0.85;
        kart.pendingItem = rollItem(kart.position, race.karts.length, race.rng);
        if (kart.isPlayer) events.push({ type: 'pickup' });
      }
    });
  }
  if (kart.itemRoulette > 0 && kart.pendingItem && kart.itemRoulette - dt <= 0) {
    kart.item = kart.pendingItem;
    kart.pendingItem = null;
    if (kart.isPlayer) events.push({ type: 'itemReady', item: kart.item });
  }

  // Kelp slicks spin whoever crosses them (the owner gets a grace lap).
  for (const slick of race.slicks) {
    const dz = Math.abs(wrapZ(kart.z) - wrapZ(slick.z));
    const near = Math.min(dz, len - dz) < 260;
    if (near && Math.abs(kart.offset - slick.offset) < 0.36 && slick.owner !== kart) {
      if (applyHit(kart, 'slick')) {
        slick.life = 0;
        events.push({ type: 'hit', kart, cause: 'slick' });
      }
    }
  }
}

// Kart-to-kart bumps: a soft shove and a speed trade, never a wall.
export function resolveBumps(race, events) {
  const karts = race.karts;
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i];
      const b = karts[j];
      const dz = a.progress - b.progress;
      if (Math.abs(dz) > 620) continue;
      const dx = a.offset - b.offset;
      if (Math.abs(dx) > 0.42) continue;
      const push = (0.42 - Math.abs(dx)) * 0.5 * (dx >= 0 ? 1 : -1);
      a.offset = clamp(a.offset + push, -2.4, 2.4);
      b.offset = clamp(b.offset - push, -2.4, 2.4);
      const faster = a.speed > b.speed ? a : b;
      const slower = faster === a ? b : a;
      if (faster.bumpCooldown <= 0 && faster.speed - slower.speed > 900) {
        faster.speed = slower.speed + 500;
        faster.bumpCooldown = 0.6;
        if (faster.isPlayer || slower.isPlayer) events.push({ type: 'bump' });
      }
    }
  }
}

// Projectiles (Tide Orbs) chase along the road and hit the first kart
// they reach; a shield eats one orb.
export function updateProjectiles(race, dt, events) {
  const len = getTrackLength();
  for (const orb of race.projectiles) {
    orb.life -= dt;
    orb.z += orb.speed * dt;
    if (orb.z >= len) orb.z -= len;
    // Home gently toward the nearest kart ahead of the owner.
    let target = null;
    let best = Infinity;
    for (const kart of race.karts) {
      if (kart === orb.owner || kart.finished) continue;
      const dz = kart.progress - orb.owner.progress;
      if (dz > 0 && dz < best) { best = dz; target = kart; }
    }
    if (target) orb.offset += clamp(target.offset - orb.offset, -dt * 1.4, dt * 1.4);
    for (const kart of race.karts) {
      if (kart === orb.owner || kart.finished) continue;
      const dz = Math.abs(wrapZ(kart.z) - wrapZ(orb.z));
      const near = Math.min(dz, len - dz) < 380;
      if (near && Math.abs(kart.offset - orb.offset) < 0.42) {
        if (applyHit(kart, 'orb')) events.push({ type: 'hit', kart, cause: 'orb' });
        else events.push({ type: 'shieldBlock', kart });
        orb.life = 0;
        break;
      }
    }
  }
  race.projectiles = race.projectiles.filter((orb) => orb.life > 0);
  race.slicks = race.slicks.filter((slick) => (slick.life -= dt) > 0);
}

export function updatePositions(race) {
  const sorted = [...race.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  sorted.forEach((kart, i) => { kart.position = i + 1; });
  return sorted;
}

export { tickTimers };
