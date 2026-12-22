// Ember Coast circuit: a closed loop of road segments along a sunset
// coastline — harbour straight, lighthouse hairpin, cliff esses, a beach
// sweeper with a shortcut-free racing line, and the home straight.
// Segments carry curve, height, scenery, item boxes and start-grid marks.

import { ROAD, makeRng } from './config.js';

export const CURVE = { none: 0, easy: 2, medium: 4, hard: 6 };
export const HILL = { none: 0, low: 20, medium: 40, high: 60 };
export const LENGTH = { short: 25, medium: 50, long: 100 };

let segments = [];
let trackLength = 0;

function lastY() {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}

function addSegment(curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    p1: { world: { y: lastY(), z: n * ROAD.segmentLength }, camera: {}, screen: {} },
    p2: { world: { y, z: (n + 1) * ROAD.segmentLength }, camera: {}, screen: {} },
    sprites: [],
    cars: [],
    itemBox: null,
    slick: null,
    fog: 0,
    clip: 0,
    looped: false,
    color: Math.floor(n / ROAD.rumbleLength) % 2 ? 'dark' : 'light',
  });
}

function addRoad(enter, hold, leave, curve, y) {
  const startY = lastY();
  const endY = startY + y * ROAD.segmentLength;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) {
    addSegment(curve * easeIn(n / enter), startY + (endY - startY) * easeInOut(n / total));
  }
  for (let n = 0; n < hold; n++) {
    addSegment(curve, startY + (endY - startY) * easeInOut((enter + n) / total));
  }
  for (let n = 0; n < leave; n++) {
    addSegment(curve * easeInOut(1 - n / leave), startY + (endY - startY) * easeInOut((enter + hold + n) / total));
  }
}

function easeIn(t) { return t * t; }
function easeInOut(t) { return -Math.cos(t * Math.PI) / 2 + 0.5; }

function addStraight(n = LENGTH.medium) { addRoad(n, n, n, CURVE.none, HILL.none); }
function addHill(n = LENGTH.medium, height = HILL.medium) { addRoad(n, n, n, CURVE.none, height); }
function addCurve(n = LENGTH.medium, curve = CURVE.medium, height = HILL.none) {
  addRoad(n, n, n, curve, height);
}
function addSCurves() {
  addRoad(LENGTH.medium, LENGTH.medium, LENGTH.medium, -CURVE.easy, HILL.none);
  addRoad(LENGTH.medium, LENGTH.medium, LENGTH.medium, CURVE.medium, HILL.medium);
  addRoad(LENGTH.medium, LENGTH.medium, LENGTH.medium, CURVE.easy, -HILL.low);
  addRoad(LENGTH.medium, LENGTH.medium, LENGTH.medium, -CURVE.medium, HILL.medium);
  addRoad(LENGTH.medium, LENGTH.medium, LENGTH.medium, -CURVE.easy, -HILL.medium);
}

// Scenery kinds the renderer knows how to draw: palms, pines, rocks,
// harbour lamps, beach umbrellas, signs and the lighthouse.
function scatterScenery(rng) {
  for (let n = 10; n < segments.length; n += 2) {
    const seg = segments[n];
    const roll = rng();
    if (roll < 0.42) seg.sprites.push({ kind: 'palm', offset: -2.4 - rng() * 3.2, scale: 0.9 + rng() * 0.7 });
    if (roll > 0.55 && roll < 0.8) seg.sprites.push({ kind: 'pine', offset: 2.3 + rng() * 3.4, scale: 0.9 + rng() * 0.8 });
    if (roll >= 0.8 && roll < 0.9) seg.sprites.push({ kind: 'rock', offset: (rng() < 0.5 ? -1 : 1) * (1.7 + rng() * 1.6), scale: 0.7 + rng() * 0.8 });
    if (n % 18 === 0) seg.sprites.push({ kind: 'lamp', offset: -1.35, scale: 1 });
    if (n % 18 === 9) seg.sprites.push({ kind: 'lamp', offset: 1.35, scale: 1 });
    if (n % 46 === 20) seg.sprites.push({ kind: 'umbrella', offset: -3.4 - rng() * 2, scale: 1 });
    if (n % 64 === 30) seg.sprites.push({ kind: 'sign', offset: 1.8, scale: 1 });
  }
  // The lighthouse watches the hairpin, roughly a third of the way round.
  const beaconAt = Math.floor(segments.length * 0.34);
  segments[beaconAt].sprites.push({ kind: 'lighthouse', offset: -4.6, scale: 2.6 });
  const archAt = Math.floor(segments.length * 0.72);
  segments[archAt].sprites.push({ kind: 'arch', offset: 0, scale: 1 });
}

// Item boxes sit in rows of four across the road at set points of the lap,
// so the racing line and the item line are a real choice.
function placeItemBoxes() {
  const rowsAt = [0.08, 0.27, 0.46, 0.63, 0.82, 0.95];
  for (const fraction of rowsAt) {
    const seg = segments[Math.floor(segments.length * fraction)];
    seg.itemBox = { offsets: [-0.62, -0.21, 0.21, 0.62], taken: [false, false, false, false], respawn: 0 };
  }
}

export function buildTrack(seed = 7) {
  segments = [];
  // Harbour straight and the climb away from the start.
  addStraight(LENGTH.long);
  addCurve(LENGTH.long, CURVE.easy, HILL.low);
  addHill(LENGTH.medium, HILL.medium);
  // Lighthouse hairpin.
  addCurve(LENGTH.medium, CURVE.hard, HILL.low);
  addCurve(LENGTH.short, CURVE.medium, -HILL.low);
  // Cliff esses.
  addSCurves();
  addCurve(LENGTH.long, -CURVE.medium, HILL.high);
  addHill(LENGTH.medium, -HILL.medium);
  // Beach sweeper, long and fast, then the descent home.
  addCurve(LENGTH.long, CURVE.medium, -HILL.low);
  addStraight(LENGTH.medium);
  addCurve(LENGTH.medium, -CURVE.easy, -HILL.medium);
  addHill(LENGTH.short, -lastY() / ROAD.segmentLength);

  // Flatten the very start so the grid sits level, and mark the line.
  for (let n = 0; n < 6; n++) {
    segments[n].color = n % 2 ? 'startDark' : 'startLight';
  }
  segments[3].color = 'finish';
  segments[4].color = 'finish';

  trackLength = segments.length * ROAD.segmentLength;
  scatterScenery(makeRng(seed));
  placeItemBoxes();
  ROAD.playerZ = ROAD.cameraHeight * ROAD.cameraDepth;
  return { segments, trackLength };
}

export function getSegments() { return segments; }
export function getTrackLength() { return trackLength; }

export function findSegment(z) {
  const wrapped = ((z % trackLength) + trackLength) % trackLength;
  return segments[Math.floor(wrapped / ROAD.segmentLength) % segments.length];
}

// Minimap outline: integrate the curve into a closed-ish loop of points
// once, then place karts on it by lap fraction.
export function buildMinimapPoints() {
  const points = [];
  let heading = -Math.PI / 2;
  let x = 0;
  let y = 0;
  for (const seg of segments) {
    heading += seg.curve * 0.0086;
    x += Math.cos(heading);
    y += Math.sin(heading);
    points.push({ x, y });
  }
  // Close the loop gently so the outline reads as one circuit.
  const end = points[points.length - 1];
  for (let i = 0; i < points.length; i++) {
    const t = i / points.length;
    points[i].x -= end.x * t;
    points[i].y -= end.y * t;
  }
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const scale = 1 / Math.max(maxX - minX, maxY - minY);
  return points.map((p) => ({
    x: (p.x - minX) * scale,
    y: (p.y - minY) * scale,
  }));
}
