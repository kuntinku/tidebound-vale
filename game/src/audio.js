// Tiny WebAudio synth: a wandering pentatonic music loop over soft pads,
// plus footsteps, splashes, sword swishes, pickups and beacon chimes.
// Everything is generated; the game ships no audio files.

let ctx = null, master = null, musicTimer = null, step = 0;
const SCALE = [262, 294, 330, 392, 440, 523, 587, 659];

export function startAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    musicTimer = setInterval(playStep, 340);
  } catch (e) { ctx = null; }
}

function tone(freq, dur, type, vol, when = 0, slideTo = null) {
  if (!ctx) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g); g.connect(master);
  osc.start(t); osc.stop(t + dur + 0.05);
}

function playStep() {
  if (!ctx || ctx.state !== 'running') return;
  step++;
  // A slow chord pad every eight steps, a sparse melody above it.
  if (step % 8 === 0) {
    const root = [131, 110, 98, 147][Math.floor(step / 8) % 4];
    tone(root, 3.2, 'sine', 0.10); tone(root * 1.5, 3.2, 'sine', 0.06); tone(root * 2, 3.2, 'triangle', 0.04);
  }
  if (Math.random() < 0.62) {
    const note = SCALE[Math.floor(Math.random() * SCALE.length)];
    tone(note, 0.9, 'triangle', 0.07);
    if (Math.random() < 0.25) tone(note * 2, 0.6, 'sine', 0.03, 0.17);
  }
}

export const sfx = {
  step() { tone(90 + Math.random() * 30, 0.07, 'sine', 0.025); },
  splash() { tone(420, 0.22, 'sine', 0.05, 0, 140); },
  swing() { tone(880, 0.14, 'sawtooth', 0.035, 0, 240); },
  hit() { tone(180, 0.16, 'square', 0.07, 0, 70); },
  hurt() { tone(300, 0.25, 'square', 0.08, 0, 120); },
  pickup() { tone(784, 0.14, 'sine', 0.09); tone(1175, 0.22, 'sine', 0.09, 0.09); },
  chest() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'triangle', 0.09, i * 0.1)); },
  beacon() { [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 1.1, 'sine', 0.1, i * 0.13)); },
  talk() { tone(520 + Math.random() * 160, 0.09, 'triangle', 0.05); },
  cart() { tone(140, 0.1, 'triangle', 0.04, 0, 110); },
  win() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.7, 'triangle', 0.1, i * 0.18)); },
  fanfare() {
    [262, 392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 1.4, 'triangle', 0.09, i * 0.16));
    [523, 659, 784].forEach((f) => tone(f, 2.2, 'sine', 0.06, 1.05));
  },
};
