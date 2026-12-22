// Items: what a kart can hold, how the roulette picks one by race
// position (comeback help for the back of the field), and what each
// item does when used. Effects are applied by karts.js / main.js through
// the small state fields set here.

import { ITEM_NAMES } from './config.js';

export const ITEMS = {
  boost: { icon: 'flame', colour: '#ff7a2f', blurb: 'A burst of ember speed' },
  orb: { icon: 'orb', colour: '#1fb6ac', blurb: 'A tide orb that hunts the kart ahead' },
  slick: { icon: 'slick', colour: '#35b558', blurb: 'Kelp slick dropped behind you' },
  charm: { icon: 'sun', colour: '#f5c518', blurb: 'Sun charm: shield and sparkle speed' },
  bell: { icon: 'bell', colour: '#8b5cf6', blurb: 'Storm bell slows everyone ahead' },
};

// Position-weighted roulette: leaders mostly get defence, the back of
// the field gets the comeback tools. Position is 1-based.
export function rollItem(position, fieldSize, rng) {
  const backness = fieldSize <= 1 ? 0 : (position - 1) / (fieldSize - 1);
  const table = [
    ['slick', 3.2 - backness * 2.2],
    ['orb', 2.2 + backness * 1.4],
    ['boost', 1.6 + backness * 2.6],
    ['charm', 1.1 + backness * 0.8],
    ['bell', backness > 0.45 ? (backness - 0.45) * 2.4 : 0],
  ];
  let total = 0;
  for (const [, weight] of table) total += Math.max(0, weight);
  let pick = rng() * total;
  for (const [kind, weight] of table) {
    pick -= Math.max(0, weight);
    if (pick <= 0) return kind;
  }
  return 'boost';
}

export function itemLabel(kind) {
  return ITEM_NAMES[kind] || '';
}

// Apply an item for `user` inside `race` (see main.js for the shape).
// Returns a short event string for the HUD ticker, or '' for none.
export function useItem(race, user) {
  const kind = user.item;
  if (!kind || user.spinTimer > 0) return '';
  user.item = null;
  user.itemRoulette = 0;

  if (kind === 'boost') {
    user.boostTimer = Math.max(user.boostTimer, 1.6);
    return user.isPlayer ? 'Ember Boost!' : '';
  }
  if (kind === 'charm') {
    user.shieldTimer = 6;
    user.boostTimer = Math.max(user.boostTimer, 1.1);
    return user.isPlayer ? 'Sun Charm shield up!' : '';
  }
  if (kind === 'orb') {
    race.projectiles.push({
      owner: user,
      z: user.z + 900,
      offset: user.offset,
      speed: user.speed + 5200,
      life: 6,
    });
    return user.isPlayer ? 'Tide Orb away!' : '';
  }
  if (kind === 'slick') {
    race.slicks.push({ owner: user, z: user.z - 700, offset: user.offset, life: 25 });
    return user.isPlayer ? 'Kelp Slick dropped!' : '';
  }
  if (kind === 'bell') {
    let hit = 0;
    for (const kart of race.karts) {
      if (kart === user || kart.finished) continue;
      if (kart.progress > user.progress && kart.shieldTimer <= 0) {
        kart.slowTimer = Math.max(kart.slowTimer, 2.2);
        hit++;
      }
    }
    return user.isPlayer ? `Storm Bell rang — ${hit} slowed!` : '';
  }
  return '';
}

// A hit spins a kart exactly once (about a second), unless a Sun Charm
// shield eats it. Returns true when the kart actually spun.
export function applyHit(kart, cause) {
  if (kart.finished || kart.spinTimer > 0) return false;
  if (kart.shieldTimer > 0) {
    kart.shieldTimer = 0;
    kart.lastHitCause = 'shielded';
    return false;
  }
  kart.spinTimer = 1.05;
  kart.spinAngle = 0;
  kart.lastHitCause = cause;
  if (kart.item && cause !== 'slick') kart.item = null;
  return true;
}
