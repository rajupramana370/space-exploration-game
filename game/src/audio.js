// Small synthesized sound: no audio files, everything is an oscillator.
// The context starts on the first user gesture, as browsers require.
let ctx = null;
let muted = false;
let engine = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.value = 52;
  gain.gain.value = 0;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 220;
  osc.connect(filter).connect(gain).connect(ctx.destination);
  osc.start();
  engine = { osc, gain };
}

export function toggleMute() {
  muted = !muted;
  if (engine) engine.gain.gain.value = 0;
  return muted;
}
export const isMuted = () => muted;

/** Engine hum follows the burn; called every frame with 0, 1 or 2. */
export function setEngine(level) {
  if (!ctx || !engine || muted) return;
  const t = ctx.currentTime;
  engine.gain.gain.setTargetAtTime(level === 0 ? 0 : level === 2 ? 0.05 : 0.028, t, 0.09);
  engine.osc.frequency.setTargetAtTime(level === 2 ? 84 : 58, t, 0.12);
}

function tone(freq, seconds, type = 'sine', volume = 0.12, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + seconds);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + seconds + 0.02);
}

export const sfx = {
  scan(found) { tone(880, 0.7, 'sine', 0.1, 220); if (found) tone(1320, 0.35, 'sine', 0.07, null, 0.28); },
  contact() { tone(990, 0.18, 'triangle', 0.08); },
  discover() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, 'triangle', 0.1, null, i * 0.09)); },
  pickup() { tone(740, 0.16, 'square', 0.05, 1180); },
  hurt() { tone(160, 0.3, 'sawtooth', 0.14, 70); },
  storm() { tone(220, 0.8, 'sawtooth', 0.05, 330); },
  click() { tone(660, 0.08, 'triangle', 0.07); },
  win() { [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.8, 'triangle', 0.11, null, i * 0.13)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.7, 'triangle', 0.1, null, i * 0.16)); },
};
