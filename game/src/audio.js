// Ember Clash — synthesized sound. Every effect is built from oscillators and
// filtered noise at run time: no audio files, no network, nothing to load.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

/** Create the AudioContext on the first user gesture; never throw in headless runs. */
export function ensureAudio() {
  if (ctx || muted) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
}

function tone(freq, endFreq, seconds, type, gainValue, when = 0) {
  if (!ctx || muted) return;
  try {
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + seconds);
    gain.gain.setValueAtTime(gainValue, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  } catch { /* sound is decoration; a failure never stops the game */ }
}

function noise(seconds, gainValue, cutoff, when = 0) {
  if (!ctx || muted) return;
  try {
    const t0 = ctx.currentTime + when;
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start(t0);
  } catch { /* see tone() */ }
}

export const sfx = {
  punch() { noise(0.09, 0.5, 1800); tone(180, 70, 0.1, 'square', 0.25); },
  kick() { noise(0.13, 0.6, 1200); tone(140, 50, 0.14, 'square', 0.3); },
  block() { tone(320, 240, 0.08, 'triangle', 0.25); noise(0.05, 0.2, 4000); },
  whiff() { noise(0.07, 0.12, 3000); },
  jump() { tone(220, 420, 0.12, 'sine', 0.12); },
  special() { tone(90, 700, 0.3, 'sawtooth', 0.25); noise(0.25, 0.4, 2500); },
  ko() { tone(220, 40, 0.7, 'sawtooth', 0.4); noise(0.5, 0.5, 900); tone(55, 30, 0.6, 'sine', 0.4, 0.05); },
  bell() { tone(880, 880, 0.5, 'sine', 0.25); tone(1320, 1320, 0.4, 'sine', 0.12, 0.02); },
  select() { tone(520, 780, 0.09, 'triangle', 0.2); },
  roundWin() { tone(523, 523, 0.12, 'triangle', 0.22); tone(659, 659, 0.12, 'triangle', 0.22, 0.12); tone(784, 784, 0.25, 'triangle', 0.25, 0.24); },
};
