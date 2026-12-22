// Generated sound only: a little WebAudio engine hum that follows the
// player's speed, countdown beeps, item jingles, drift squeal and a
// soft marimba-ish loop. Nothing is loaded; audio starts on the first
// user gesture, as browsers require.

let ctx = null;
let master = null;
let engineOsc = null;
let engineGain = null;
let musicTimer = null;
let musicStep = 0;
let muted = false;

const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
const MELODY = [4, -1, 5, 4, 2, -1, 3, 2, 0, -1, 2, 3, 4, -1, -1, -1,
  4, -1, 5, 7, 5, 4, 3, 2, 3, -1, 2, 1, 0, -1, -1, -1];

export function initAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);

  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  engineOsc.frequency.value = 60;
  const engineFilter = ctx.createBiquadFilter();
  engineFilter.type = 'lowpass';
  engineFilter.frequency.value = 520;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  engineOsc.connect(engineFilter).connect(engineGain).connect(master);
  engineOsc.start();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function isMuted() { return muted; }

// speed01 is 0..1 of top speed; drifting adds a squeal harmonic.
export function updateEngine(speed01, drifting, racing) {
  if (!ctx || !engineOsc) return;
  const t = ctx.currentTime;
  const rpm = 55 + speed01 * 165 + (drifting ? 22 : 0);
  engineOsc.frequency.setTargetAtTime(rpm, t, 0.05);
  engineGain.gain.setTargetAtTime(racing ? 0.028 + speed01 * 0.05 : 0.012, t, 0.08);
}

function tone(freq, seconds, type = 'sine', volume = 0.16, slideTo = null) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + seconds);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
  osc.connect(gain).connect(master);
  osc.start(t);
  osc.stop(t + seconds + 0.02);
}

export function beep(final) {
  tone(final ? 880 : 440, final ? 0.55 : 0.22, 'square', 0.12);
}

export function itemJingle() {
  if (!ctx) return;
  [523.25, 659.25, 783.99].forEach((f, i) => {
    setTimeout(() => tone(f, 0.16, 'triangle', 0.18), i * 70);
  });
}

export function boostWhoosh() { tone(220, 0.5, 'sawtooth', 0.1, 880); }
export function hitThud() { tone(140, 0.3, 'sine', 0.3, 55); }
export function pickupPop() { tone(740, 0.12, 'triangle', 0.2, 1180); }
export function lapChime() {
  tone(659.25, 0.2, 'triangle', 0.18);
  setTimeout(() => tone(987.77, 0.32, 'triangle', 0.18), 110);
}
export function finishFanfare() {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
    setTimeout(() => tone(f, 0.42, 'triangle', 0.2), i * 150);
  });
}

export function startMusic() {
  if (!ctx || musicTimer) return;
  musicTimer = setInterval(() => {
    const note = MELODY[musicStep % MELODY.length];
    if (note >= 0) tone(SCALE[note], 0.24, 'triangle', 0.055);
    if (musicStep % 8 === 0) tone(SCALE[0] / 2, 0.7, 'sine', 0.07);
    if (musicStep % 16 === 8) tone(SCALE[3] / 2, 0.7, 'sine', 0.06);
    musicStep++;
  }, 215);
}

export function stopMusic() {
  if (musicTimer) clearInterval(musicTimer);
  musicTimer = null;
}
