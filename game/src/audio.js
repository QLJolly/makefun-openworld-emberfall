// audio.js — tiny WebAudio synth. Silent until the first user gesture,
// so the game never makes noise on load.

let ctx = null;
let muted = false;

export function unlockAudio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }

function tone(freq, dur = 0.14, type = 'sine', vol = 0.16, delay = 0, slideTo = null) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

export function sfx(name) {
  if (!ctx || muted) return;
  switch (name) {
    case 'coin':    tone(988, 0.09, 'square', 0.07); tone(1319, 0.16, 'square', 0.07, 0.07); break;
    case 'shard':   tone(1568, 0.22, 'sine', 0.14); tone(2093, 0.3, 'sine', 0.1, 0.08); break;
    case 'talk':    tone(520, 0.07, 'triangle', 0.1, 0, 640); break;
    case 'quest':   [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.15, i * 0.11)); break;
    case 'beacon':  tone(392, 0.5, 'sine', 0.16); tone(784, 0.6, 'sine', 0.12, 0.12); break;
    case 'vehicle': tone(196, 0.18, 'triangle', 0.14, 0, 262); break;
    case 'splash':  tone(300, 0.2, 'sine', 0.08, 0, 140); break;
    case 'win':     [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.3, 'triangle', 0.16, i * 0.14)); break;
    case 'step':    tone(140 + Math.random() * 40, 0.05, 'sine', 0.03); break;
  }
}
