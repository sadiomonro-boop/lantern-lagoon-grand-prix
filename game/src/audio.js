// All sound is synthesized with WebAudio: engine hum, drift screech,
// pickup chimes, boost whoosh, spin whistle, countdown and fanfare.
let ctx = null, master = null, engine = null, engineGain = null, muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    engine.frequency.value = 70;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 620;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engine.connect(filter); filter.connect(engineGain); engineGain.connect(master);
    engine.start();
  } catch { ctx = null; }
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function engineSound(speedRatio, drifting, racing) {
  if (!ctx || !engine) return;
  const t = ctx.currentTime;
  engine.frequency.setTargetAtTime(65 + speedRatio * 210 + (drifting ? 26 : 0), t, 0.06);
  engineGain.gain.setTargetAtTime(racing ? 0.028 + speedRatio * 0.05 : 0, t, 0.09);
}

function tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain); gain.connect(master);
  osc.start(t); osc.stop(t + dur + 0.02);
}

function noise(dur, vol, filterFreq, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = filterFreq; filter.Q.value = 0.8;
  const gain = ctx.createGain(); gain.gain.value = vol;
  src.connect(filter); filter.connect(gain); gain.connect(master);
  src.start(t);
}

export const sfx = {
  pickup() { tone(880, 0.12, 'sine', 0.14); tone(1318, 0.18, 'sine', 0.14, null, 0.07); },
  boost() { noise(0.5, 0.22, 900); tone(220, 0.45, 'sawtooth', 0.07, 720); },
  drift() { noise(0.16, 0.05, 2600); },
  spin() { tone(900, 0.7, 'sine', 0.16, 180); },
  blocked() { tone(520, 0.2, 'triangle', 0.16, 780); },
  shield() { tone(660, 0.3, 'sine', 0.12, 990); },
  seeker() { tone(440, 0.5, 'triangle', 0.13, 1180); },
  drop() { tone(300, 0.16, 'square', 0.08, 150); },
  thud() { noise(0.14, 0.2, 180); tone(90, 0.16, 'sine', 0.2, 55); },
  pad() { tone(523, 0.14, 'square', 0.1); tone(1046, 0.22, 'square', 0.1, null, 0.06); },
  beep(final) { tone(final ? 1046 : 587, final ? 0.55 : 0.22, 'square', 0.14); },
  lap() { tone(784, 0.16, 'triangle', 0.15); tone(1046, 0.24, 'triangle', 0.15, null, 0.1); },
  wrongWay() { tone(392, 0.18, 'square', 0.09); tone(392, 0.18, 'square', 0.09, null, 0.22); },
  fanfare() {
    [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.17, null, i * 0.16));
    noise(0.8, 0.06, 4000, 0.1);
  },
};
