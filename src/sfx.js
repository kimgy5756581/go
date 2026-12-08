// sfx.js — Member 3 (rooms, items, music). Synthesized sound effects.
// No audio files: every sound is a tiny WebAudio recipe, so the game
// stays asset-free. All functions no-op outside the browser (tests).
// SFX are on by default; N toggles them (main.js).

let ctx = null;
let master = null;
let enabled = true;

export function setSfxEnabled(value) {
  enabled = Boolean(value);
  if (!enabled) stopBeamSfx();
}

export function isSfxEnabled() {
  return enabled;
}

// Create/resume the context. Browsers require a user gesture first;
// main.js calls this on pointerdown/keydown.
export function unlockSfx() {
  if (typeof AudioContext === 'undefined') return;
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.16;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
}

function tone({ type = 'square', from = 440, to = null, seconds = 0.1, gain = 1, delay = 0 }) {
  if (!enabled || !ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t0);
  if (to !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + seconds);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
  osc.connect(g);
  g.connect(master);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.02);
}

function noise({ seconds = 0.1, gain = 0.6, delay = 0, lowpass = 1200 }) {
  if (!enabled || !ctx) return;
  const t0 = ctx.currentTime + delay;
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
  src.connect(filter);
  filter.connect(g);
  g.connect(master);
  src.start(t0);
}

const RECIPES = {
  // Player shot: a quick pew.
  shoot() {
    tone({ type: 'square', from: 920, to: 420, seconds: 0.07, gain: 0.5 });
  },
  enemyHit() {
    tone({ type: 'square', from: 220, to: 140, seconds: 0.05, gain: 0.5 });
  },
  enemyDie() {
    tone({ type: 'triangle', from: 620, to: 90, seconds: 0.16, gain: 0.8 });
    noise({ seconds: 0.1, gain: 0.3, lowpass: 900 });
  },
  bossHit() {
    tone({ type: 'sawtooth', from: 160, to: 110, seconds: 0.06, gain: 0.5 });
  },
  bossBlocked() {
    tone({ type: 'square', from: 190, to: 150, seconds: 0.05, gain: 0.35 });
  },
  // Boss death, timed to the 0.9 s death motion: a falling roar, then a
  // low thud as the body lands.
  bossDie() {
    tone({ type: 'sawtooth', from: 420, to: 40, seconds: 0.9, gain: 0.9 });
    tone({ type: 'square', from: 210, to: 30, seconds: 0.9, gain: 0.45 });
    noise({ seconds: 0.85, gain: 0.5, lowpass: 700 });
    tone({ type: 'sine', from: 880, to: 1320, seconds: 0.3, gain: 0.3, delay: 0.15 });
    tone({ type: 'sine', from: 65, to: 38, seconds: 0.35, gain: 0.95, delay: 0.55 });
    noise({ seconds: 0.14, gain: 0.4, delay: 0.55, lowpass: 300 });
  },
  // Arcane Beam charge: a rising gather over the 0.65 s charge.
  beamCharge() {
    tone({ type: 'sine', from: 300, to: 1250, seconds: 0.65, gain: 0.95 });
    tone({ type: 'triangle', from: 600, to: 2500, seconds: 0.65, gain: 0.3 });
    noise({ seconds: 0.65, gain: 0.18, lowpass: 6000 });
  },
  // Arcane Beam ready again after its cooldown.
  beamReady() {
    tone({ type: 'sine', from: 1046, seconds: 0.09, gain: 0.55 });
    tone({ type: 'sine', from: 1568, seconds: 0.14, gain: 0.55, delay: 0.08 });
  },
  playerHurt() {
    tone({ type: 'sawtooth', from: 240, to: 90, seconds: 0.16, gain: 0.8 });
  },
  shieldHit() {
    tone({ type: 'sine', from: 980, to: 740, seconds: 0.06, gain: 0.5 });
    noise({ seconds: 0.04, gain: 0.12, lowpass: 3200 });
  },
  pickup() {
    tone({ type: 'sine', from: 660, seconds: 0.08, gain: 0.7 });
    tone({ type: 'sine', from: 990, seconds: 0.12, gain: 0.7, delay: 0.07 });
  },
  record() {
    tone({ type: 'sine', from: 880, seconds: 0.25, gain: 0.5 });
    tone({ type: 'sine', from: 1318, seconds: 0.35, gain: 0.35, delay: 0.08 });
  },
  blink() {
    tone({ type: 'sine', from: 320, to: 980, seconds: 0.12, gain: 0.6 });
    noise({ seconds: 0.1, gain: 0.2, lowpass: 2400 });
  },
  blinkUnlock() {
    tone({ type: 'sine', from: 523, seconds: 0.12, gain: 0.6 });
    tone({ type: 'sine', from: 784, seconds: 0.12, gain: 0.6, delay: 0.1 });
    tone({ type: 'sine', from: 1046, seconds: 0.2, gain: 0.6, delay: 0.2 });
  },
  roomClear() {
    tone({ type: 'triangle', from: 523, seconds: 0.1, gain: 0.6 });
    tone({ type: 'triangle', from: 659, seconds: 0.1, gain: 0.6, delay: 0.09 });
    tone({ type: 'triangle', from: 784, seconds: 0.18, gain: 0.6, delay: 0.18 });
  },
  ending() {
    tone({ type: 'sine', from: 392, seconds: 0.8, gain: 0.4 });
    tone({ type: 'sine', from: 523, seconds: 0.8, gain: 0.35, delay: 0.15 });
    tone({ type: 'sine', from: 659, seconds: 1.0, gain: 0.3, delay: 0.3 });
  },
};

export function playSfx(name) {
  if (!enabled) return;
  unlockSfx();
  const recipe = RECIPES[name];
  if (recipe) recipe();
}

// Arcane Beam firing loop: a low buzz with a shimmering top, held while
// the beam fires. start/stop pair; stopping fades out quickly.
let beamNodes = null;

export function startBeamSfx() {
  unlockSfx();
  if (!enabled || !ctx || beamNodes) return;
  const t0 = ctx.currentTime;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.5, t0 + 0.15);
  const saw = ctx.createOscillator();
  saw.type = 'sawtooth';
  saw.frequency.value = 92;
  const sq = ctx.createOscillator();
  sq.type = 'square';
  sq.frequency.value = 184;
  const shimmer = ctx.createOscillator();
  shimmer.type = 'sine';
  shimmer.frequency.value = 1560;
  const sg = ctx.createGain();
  sg.gain.value = 0.15;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 9;
  const lg = ctx.createGain();
  lg.gain.value = 0.12;
  lfo.connect(lg);
  lg.connect(g.gain);
  const lfo2 = ctx.createOscillator();
  lfo2.frequency.value = 5;
  const lg2 = ctx.createGain();
  lg2.gain.value = 120;
  lfo2.connect(lg2);
  lg2.connect(shimmer.frequency);
  saw.connect(g);
  sq.connect(g);
  shimmer.connect(sg);
  sg.connect(g);
  g.connect(master);
  const oscs = [saw, sq, shimmer, lfo, lfo2];
  for (const o of oscs) o.start(t0);
  beamNodes = { g, oscs };
}

export function stopBeamSfx() {
  if (!beamNodes || !ctx) return;
  const t0 = ctx.currentTime;
  const { g, oscs } = beamNodes;
  beamNodes = null;
  g.gain.cancelScheduledValues(t0);
  g.gain.setValueAtTime(Math.max(g.gain.value, 0.0001), t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.12);
  for (const o of oscs) o.stop(t0 + 0.15);
}
