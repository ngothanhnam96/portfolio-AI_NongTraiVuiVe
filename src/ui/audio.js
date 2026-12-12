// Sound effects and a gentle pentatonic tune, all synthesised with WebAudio.

let ac = null;
let master = null;
let musicGain = null;
let sfxOn = true;
let musicOn = true;
let musicTimer = 0;

function ctx() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = 0.5;
    master.connect(ac.destination);
    musicGain = ac.createGain();
    musicGain.gain.value = 0.18;
    musicGain.connect(master);
  }
  if (ac.state === "suspended") ac.resume();
  return ac;
}

function tone(freq, dur, { type = "sine", vol = 0.3, slide = 0, delay = 0, out = null } = {}) {
  const a = ctx();
  if (!a) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(out ?? master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise(dur, { vol = 0.2, freq = 1200, q = 1, delay = 0, type = "bandpass" } = {}) {
  const a = ctx();
  if (!a) return;
  const t = a.currentTime + delay;
  const buf = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = a.createGain();
  g.gain.value = vol;
  src.connect(f);
  f.connect(g);
  g.connect(master);
  src.start(t);
}

const S = (fn) => (...args) => {
  if (sfxOn) fn(...args);
};

export const sfx = {
  click: S(() => tone(660, 0.07, { type: "triangle", vol: 0.15 })),
  pop: S(() => {
    tone(420, 0.12, { type: "sine", vol: 0.35, slide: 2.2 });
    tone(880, 0.1, { type: "triangle", vol: 0.12, delay: 0.05 });
  }),
  // step climbs with a run of harvests, so a good streak sounds like one
  harvest: S((step = 0) => {
    const k = 2 ** (Math.min(7, step) / 12);
    tone(523 * k, 0.12, { type: "triangle", vol: 0.25 });
    tone(784 * k, 0.16, { type: "triangle", vol: 0.22, delay: 0.07 });
    noise(0.12, { vol: 0.12, freq: 2600 });
  }),
  plant: S(() => {
    noise(0.15, { vol: 0.25, freq: 500, q: 0.8 });
    tone(300, 0.1, { type: "sine", vol: 0.2, slide: 0.6 });
  }),
  water: S(() => {
    noise(0.45, { vol: 0.22, freq: 3000, q: 0.6 });
    for (let i = 0; i < 4; i++) tone(900 + Math.random() * 700, 0.06, { vol: 0.06, delay: i * 0.07, slide: 1.5 });
  }),
  till: S(() => {
    noise(0.18, { vol: 0.3, freq: 300, q: 1.2 });
    tone(140, 0.12, { type: "square", vol: 0.06, slide: 0.5 });
  }),
  coin: S(() => {
    tone(988, 0.08, { type: "square", vol: 0.08 });
    tone(1319, 0.2, { type: "square", vol: 0.08, delay: 0.07 });
  }),
  cash: S(() => {
    [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, 0.12, { type: "triangle", vol: 0.16, delay: i * 0.06 }));
  }),
  squash: S(() => {
    noise(0.1, { vol: 0.3, freq: 900, q: 3 });
    tone(200, 0.12, { vol: 0.15, slide: 0.4 });
  }),
  build: S(() => {
    [0, 0.12, 0.24].forEach((d) => noise(0.08, { vol: 0.3, freq: 700, q: 2, delay: d }));
    tone(523, 0.3, { type: "triangle", vol: 0.2, delay: 0.32 });
    tone(784, 0.4, { type: "triangle", vol: 0.2, delay: 0.4 });
  }),
  cluck: S(() => {
    tone(700, 0.06, { type: "square", vol: 0.05, slide: 1.6 });
    tone(900, 0.08, { type: "square", vol: 0.05, slide: 0.7, delay: 0.08 });
  }),
  error: S(() => tone(220, 0.18, { type: "sawtooth", vol: 0.08, slide: 0.7 })),
  level: S(() => {
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.25, { type: "triangle", vol: 0.22, delay: i * 0.09 }));
    tone(1568, 0.6, { type: "sine", vol: 0.2, delay: 0.5 });
  }),
  open: S(() => tone(500, 0.12, { type: "sine", vol: 0.15, slide: 1.6 })),
  close: S(() => tone(700, 0.1, { type: "sine", vol: 0.12, slide: 0.6 })),
};

// A slow, bright melody on the Vietnamese pentatonic (C D F G A), over a soft bass.
const SCALE = [261.6, 293.7, 349.2, 392, 440, 523.3, 587.3, 698.5, 784];
const MELODY = [4, 5, 7, 5, 4, 3, 2, 3, 4, 2, 1, 0, 1, 2, 4, 3, 5, 7, 8, 7, 5, 4, 3, 2, 3, 4, 3, 1, 0, -1, 0, -1];
const BASS = [130.8, 98, 116.5, 98];

function scheduleMusic() {
  const a = ctx();
  if (!a || !musicOn) return;
  let step = 0;
  const beat = 0.42;
  let next = a.currentTime + 0.1;
  clearInterval(musicTimer);
  musicTimer = setInterval(() => {
    if (!musicOn) return;
    while (next < a.currentTime + 0.5) {
      const n = MELODY[step % MELODY.length];
      const delay = next - a.currentTime;
      if (n >= 0) tone(SCALE[n], beat * 1.6, { type: "triangle", vol: 0.22, delay, out: musicGain });
      if (step % 8 === 0) tone(BASS[(step / 8) % BASS.length], beat * 7, { type: "sine", vol: 0.28, delay, out: musicGain });
      if (step % 2 === 1) tone(SCALE[(n + 2 + SCALE.length) % SCALE.length] * 2, 0.08, { type: "sine", vol: 0.04, delay, out: musicGain });
      next += beat;
      step++;
    }
  }, 150);
}

export function setSound(on) {
  sfxOn = on;
}

export function setMusic(on) {
  musicOn = on;
  if (on) scheduleMusic();
  else clearInterval(musicTimer);
}

/** Browsers only allow sound after a user gesture: call this from the first tap. */
export function unlock(music) {
  ctx();
  if (music) setMusic(true);
}
