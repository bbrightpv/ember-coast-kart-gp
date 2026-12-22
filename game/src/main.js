// Ember Coast Kart GP — race director. Owns the game states (title,
// countdown, racing, finish), steps every kart, turns driving events
// into sound, particles and HUD messages, and stages the deterministic
// screenshot scenes behind ?shot=grid|race|items|finish.

import { KART, RACE, ROAD, makeRng } from './config.js';
import { buildMinimapPoints, buildTrack, getTrackLength } from './track.js';
import {
  createKarts, drivePlayer, driveRival, placeOnGrid,
  resolveBumps, tickTimers, updatePositions, updateProjectiles,
} from './karts.js';
import { useItem } from './items.js';
import { renderScene, spawnParticles } from './render.js';
import { drawCountdown, drawFinish, drawHud, drawPaused, drawTitle } from './hud.js';
import { consumePresses, drivingInput, initInput } from './input.js';
import * as audio from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');

const race = {
  state: 'title', // title | countdown | racing | finished
  paused: false,
  time: 0,
  raceTime: 0,
  countdown: 0,
  goTimer: 0,
  position: 0,
  skyShift: 0,
  karts: [],
  player: null,
  standings: [],
  projectiles: [],
  slicks: [],
  minimap: [],
  trackLength: 0,
  message: '',
  messageTimer: 0,
  bigMessage: '',
  bigMessageTimer: 0,
  rng: makeRng(seed),
  playerScreen: { x: 640, y: 600, scale: 1.5 },
  lastCountdownStage: 99,
};

function resetRace() {
  buildTrack(seed);
  race.trackLength = getTrackLength();
  race.minimap = buildMinimapPoints();
  race.karts = createKarts();
  race.player = race.karts[0];
  placeOnGrid(race.karts);
  race.projectiles = [];
  race.slicks = [];
  race.raceTime = 0;
  race.position = race.player.z - ROAD.playerZ;
  race.skyShift = 0;
  race.message = '';
  race.bigMessage = '';
  race.rng = makeRng(seed * 31 + Math.floor(race.time * 10));
  race.standings = updatePositions(race);
}

function say(message, seconds = 2.4) {
  race.message = message;
  race.messageTimer = seconds;
}

function shout(message) {
  race.bigMessage = message;
  race.bigMessageTimer = 2.0;
}

function startCountdown() {
  resetRace();
  race.state = 'countdown';
  race.countdown = RACE.countdownSeconds + 0.6;
  race.lastCountdownStage = 99;
  audio.startMusic();
}

function handleEvents(events) {
  for (const event of events) {
    if (event.type === 'pickup') audio.pickupPop();
    else if (event.type === 'itemReady') {
      audio.itemJingle();
      say('Item ready — press E!');
    } else if (event.type === 'driftBoost') {
      audio.boostWhoosh();
      say('Drift boost!');
    } else if (event.type === 'bump') audio.hitThud();
    else if (event.type === 'hit') {
      audio.hitThud();
      if (event.kart.isPlayer) say(event.cause === 'orb' ? 'Hit by a Tide Orb!' : 'Kelp Slick spin!');
      else say(`${event.kart.name} spun out!`);
      spawnParticles('sparkle', race.playerScreen.x, race.playerScreen.y - 40, '#ffd98a');
    } else if (event.type === 'shieldBlock') {
      if (event.kart.isPlayer) say('Sun Charm blocked it!');
    } else if (event.type === 'note') say(event.text);
    else if (event.type === 'lap') {
      if (event.lap === RACE.laps) {
        shout('FINAL LAP!');
        audio.lapChime();
      } else if (event.lap > RACE.laps) {
        finishRace();
      } else {
        shout(`LAP ${event.lap}`);
        audio.lapChime();
      }
    } else if (event.type === 'flame' && event.kart.isPlayer) {
      spawnParticles('flame', race.playerScreen.x - 42, race.playerScreen.y + 34, '#ff7a2f');
      spawnParticles('flame', race.playerScreen.x + 42, race.playerScreen.y + 34, '#ffb347');
    } else if (event.type === 'smoke' && event.kart.isPlayer) {
      spawnParticles('smoke', race.playerScreen.x - 88, race.playerScreen.y + 52, '#e8e8f0');
      spawnParticles('smoke', race.playerScreen.x + 88, race.playerScreen.y + 52, '#e8e8f0');
    } else if (event.type === 'dust' && event.kart.isPlayer) {
      spawnParticles('dust', race.playerScreen.x, race.playerScreen.y + 56, '#d9ab68');
    }
  }
}

function finishRace() {
  race.state = 'finished';
  race.player.finished = true;
  race.player.finishTime = race.raceTime;
  // Rivals still out on track get a projected time from their pace so
  // the classification is complete and honest about who beat whom.
  for (const kart of race.karts) {
    if (!kart.finished) {
      const remaining = RACE.laps * race.trackLength - kart.progress;
      kart.finishTime = race.raceTime + Math.max(0.4, remaining / Math.max(3200, kart.speed));
      kart.finished = kart.progress > race.player.progress;
      if (kart.finished) kart.finishTime = Math.min(kart.finishTime, race.raceTime - 0.1);
    }
  }
  race.standings = updatePositions(race);
  audio.finishFanfare();
  spawnParticles('sparkle', race.playerScreen.x, race.playerScreen.y - 120, '#ffd98a');
}

function stepRace(dt) {
  const events = [];
  race.raceTime += dt;
  const input = drivingInput();
  drivePlayer(race, dt, input, events);
  for (const kart of race.karts) {
    tickTimers(kart, dt);
    if (!kart.isPlayer) driveRival(race, kart, dt, race.rng, events);
    if (!kart.finished && kart.lap > RACE.laps) {
      kart.finished = true;
      kart.finishTime = race.raceTime;
      if (!kart.isPlayer) say(`${kart.name} finished!`);
    }
  }
  resolveBumps(race, events);
  updateProjectiles(race, dt, events);
  race.standings = updatePositions(race);
  handleEvents(events);
  race.position = race.player.z - ROAD.playerZ;
  race.skyShift += (race.player.steerVisual * race.player.speed / KART.maxSpeed) * dt * 90;
  audio.updateEngine(race.player.speed / KART.maxSpeed, race.player.drifting, true);
}

function stepCountdown(dt) {
  race.countdown -= dt;
  const stage = Math.ceil(race.countdown);
  if (stage !== race.lastCountdownStage && stage >= 1 && stage <= 3) {
    race.lastCountdownStage = stage;
    audio.beep(false);
  }
  if (race.countdown <= 0) {
    race.state = 'racing';
    race.goTimer = 0.9;
    audio.beep(true);
    shout('GO!');
  }
  // Karts rev on the grid; the camera already sits behind the player.
  race.position = race.player.z - ROAD.playerZ;
  audio.updateEngine(0.12 + Math.sin(race.time * 9) * 0.05, false, false);
}

function stepTitle(dt) {
  // Slow attract drive: the camera cruises the coast behind the grid.
  race.position = (race.position + 2600 * dt) % race.trackLength;
  race.player.z = race.position + ROAD.playerZ;
  race.player.speed = 5200;
  for (const kart of race.karts) {
    if (kart.isPlayer) continue;
    kart.z = race.player.z + 1400 + kart.index * 900;
    kart.offset = Math.sin(race.time * 0.7 + kart.wobblePhase) * 0.55;
    kart.speed = 5200;
  }
  race.skyShift += dt * 6;
}

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  race.time += dt;
  race.messageTimer = Math.max(0, race.messageTimer - dt);
  race.bigMessageTimer = Math.max(0, race.bigMessageTimer - dt);
  race.goTimer = Math.max(0, race.goTimer - dt);

  const presses = consumePresses();
  if (presses.mute) say(audio.toggleMute() ? 'Sound off' : 'Sound on');
  if (presses.pause && (race.state === 'racing' || race.state === 'countdown')) {
    race.paused = !race.paused;
  }

  if (!race.paused && !shot) {
    if (race.state === 'title') {
      stepTitle(dt);
      if (presses.start || presses.item) startCountdown();
    } else if (race.state === 'countdown') {
      stepCountdown(dt);
    } else if (race.state === 'racing') {
      if (presses.item) {
        const note = useItem(race, race.player);
        if (note) {
          say(note);
          if (race.player.boostTimer > 0) audio.boostWhoosh();
        }
      }
      stepRace(dt);
    } else if (race.state === 'finished') {
      // Victory cruise: keep rolling under the classification.
      const events = [];
      drivePlayer(race, dt, { left: false, right: false, up: true, down: false, drift: false }, events);
      for (const kart of race.karts) if (!kart.isPlayer) driveRival(race, kart, dt, race.rng, events);
      race.position = race.player.z - ROAD.playerZ;
      if (presses.start || presses.item) startCountdown();
    }
  }

  renderScene(ctx, race, dt);
  if (race.state === 'title' && !shot) drawTitle(ctx, race);
  if (race.state === 'countdown' || race.goTimer > 0) drawCountdown(ctx, race);
  if (race.state === 'racing' || race.state === 'countdown' || shot) drawHud(ctx, race);
  if (race.state === 'finished') drawFinish(ctx, race);
  if (race.paused) drawPaused(ctx);
  requestAnimationFrame(frame);
}

// --- Deterministic screenshot staging -------------------------------------
// ?shot=grid|race|items|finish&seed=7 renders one real scene of the game
// with the field placed mid-action, so screenshots show the game itself.
function stageShot(kind) {
  resetRace();
  race.state = 'racing';
  const len = race.trackLength;
  const place = (kart, z, offset, speed) => {
    kart.z = ((z % len) + len) % len;
    kart.offset = offset;
    kart.speed = speed;
    kart.lap = 2;
    kart.progress = len + kart.z;
  };
  if (kind === 'grid') {
    race.state = 'countdown';
    race.countdown = 2.4;
    race.raceTime = 0;
    race.position = race.player.z - ROAD.playerZ;
    race.standings = updatePositions(race);
    return;
  }
  if (kind === 'race') {
    const base = len * 0.045;
    place(race.player, base, -0.18, 10800);
    race.player.boostTimer = 1.2;
    race.player.item = 'orb';
    const rivals = race.karts.slice(1);
    const spots = [[2600, -0.5], [4200, 0.35], [6800, -0.15], [9500, 0.55], [13500, -0.6], [19000, 0.2], [-2400, 0.45]];
    rivals.forEach((kart, i) => place(kart, base + spots[i][0], spots[i][1], 10200));
    race.raceTime = 74.6;
    say('Drift boost!', 3);
  } else if (kind === 'items') {
    const base = len * 0.46 - 5200; // item-box row just ahead
    place(race.player, base, 0.1, 9800);
    race.player.item = 'charm';
    race.player.shieldTimer = 5;
    const rivals = race.karts.slice(1);
    const spots = [[3400, -0.55], [5600, 0.5], [8800, -0.2], [12800, 0.62], [17500, -0.45], [24000, 0.15], [-3000, -0.5]];
    rivals.forEach((kart, i) => place(kart, base + spots[i][0], spots[i][1], 9600));
    race.slicks.push({ owner: race.karts[2], z: (base + 7600) % len, offset: 0.28, life: 20 });
    race.projectiles.push({ owner: race.player, z: (base + 4600) % len, offset: -0.3, speed: 15000, life: 5 });
    race.raceTime = 128.2;
    say('Sun Charm shield up!', 3);
  } else if (kind === 'finish') {
    const base = len - 3400;
    place(race.player, base, 0, 11400);
    race.player.lap = RACE.laps;
    race.player.progress = RACE.laps * len - 3400;
    race.player.boostTimer = 1;
    const rivals = race.karts.slice(1);
    const spots = [[-1800, -0.5], [-3400, 0.45], [1500, 0.55], [-5600, -0.2], [-8200, 0.6], [-11500, -0.6], [-15000, 0.25]];
    rivals.forEach((kart, i) => {
      place(kart, base + spots[i][0], spots[i][1], 10600);
      kart.lap = RACE.laps;
      kart.progress = RACE.laps * len - 3400 + spots[i][0];
    });
    race.raceTime = 196.4;
    shout('FINAL LAP!');
  }
  race.position = race.player.z - ROAD.playerZ;
  race.standings = updatePositions(race);
  race.player.position = race.standings.indexOf(race.player) + 1;
}

resetRace();
if (shot) stageShot(shot);
initInput(canvas, () => audio.initAudio());
requestAnimationFrame(frame);

// A tiny handle for headless play-tests; harmless in normal play.
window.__emberCoast = { race, startCountdown, stepRace };
