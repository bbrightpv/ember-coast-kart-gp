// Ember Coast Kart GP — shared constants, palette and the kart roster.
// Everything visual in the game is drawn from these values; there are no
// image, font or sound assets, so the game plays offline from its files.

export const VIEW = { width: 1280, height: 720 };

export const RACE = {
  laps: 3,
  racers: 8, // the player plus seven rivals
  countdownSeconds: 3,
};

export const ROAD = {
  segmentLength: 200,
  rumbleLength: 3,
  roadWidth: 2100,
  lanes: 3,
  drawDistance: 110,
  cameraHeight: 1150,
  cameraDepth: 0.84,
  playerZ: 0, // filled in by track.js once cameraDepth is known
  fogDensity: 5,
  centrifugal: 0.31,
};

export const KART = {
  maxSpeed: 12200,
  accel: 3400,
  braking: -8200,
  decel: -1400,
  offRoadDecel: -5200,
  offRoadLimit: 3600,
  steerRate: 2.35,
  driftChargeSeconds: 0.9,
  driftBoostSeconds: 1.15,
  driftBoostSpeed: 14800,
};

// Sunset-over-the-sea palette: deep teal water, ember-orange light,
// warm sand verges and a slate road with cream markings.
export const PALETTE = {
  skyTop: '#1d3a6e',
  skyMid: '#7a4a8c',
  skyLow: '#e2703a',
  sunCore: '#ffd98a',
  sunGlow: 'rgba(255,166,88,0.55)',
  sea: '#14586e',
  seaSparkle: '#7fd4c9',
  sandLight: '#e8c184',
  sandDark: '#d9ab68',
  grassLight: '#3e8e5a',
  grassDark: '#357a4d',
  roadLight: '#4a4f5e',
  roadDark: '#434857',
  rumbleLight: '#f3ead8',
  rumbleDark: '#c8433c',
  laneMark: '#f7f2df',
  fog: 'rgba(226,132,74,0.0)',
  ink: '#17202e',
  paper: '#fff7e8',
  accent: '#ffb347',
};

// Original roster: coastal names, one unmistakable colour per kart so a
// rival can be recognised at a glance from behind.
export const ROSTER = [
  { name: 'YOU', driver: 'Ember', body: '#ff7a2f', trim: '#ffe3b3', helmet: '#fff3d6', skill: 1.0 },
  { name: 'MARINA', driver: 'Marina', body: '#1fb6ac', trim: '#d8fff8', helmet: '#0d5c57', skill: 0.985 },
  { name: 'BRAM', driver: 'Bram', body: '#3f7de0', trim: '#dbeafe', helmet: '#f8fafc', skill: 0.975 },
  { name: 'SABLE', driver: 'Sable', body: '#8b5cf6', trim: '#ede9fe', helmet: '#2e1065', skill: 0.99 },
  { name: 'POPPY', driver: 'Poppy', body: '#e84393', trim: '#ffe0ef', helmet: '#fff0f6', skill: 0.965 },
  { name: 'JUNIPER', driver: 'Juniper', body: '#35b558', trim: '#dcfce7', helmet: '#14532d', skill: 0.955 },
  { name: 'OTTO', driver: 'Otto', body: '#f5c518', trim: '#fff7cc', helmet: '#713f12', skill: 0.945 },
  { name: 'VESPER', driver: 'Vesper', body: '#e8e8f0', trim: '#c8433c', helmet: '#c8433c', skill: 0.995 },
];

// Item kinds are defined in items.js; these are their display names.
export const ITEM_NAMES = {
  boost: 'Ember Boost',
  orb: 'Tide Orb',
  slick: 'Kelp Slick',
  charm: 'Sun Charm',
  bell: 'Storm Bell',
};

export function clamp(value, lo, hi) {
  return Math.max(lo, Math.min(hi, value));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Small deterministic RNG so screenshot staging and AI wobble are stable
// for a given seed while normal races still feel alive.
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}
