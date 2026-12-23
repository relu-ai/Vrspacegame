// DRIFT: the voices, and the noises only this game makes.
import V from './voices.json';
import { desk, beep, thud, play as basic, start as wake, hum } from '../can/sounds.js';
const bufs = {},
  WHO = {
    a: 'MERIDIAN',
    b: 'LONG HARBOUR',
    c: 'CARROW',
    f: 'PATIENT MARGARET',
    d: 'DOCK CONTROL',
    p: 'NO NAME',
    g: 'GOSSIP',
    m: 'MAYDAY',
    x: 'UNKNOWN DRIVE',
  };
let bus = null,
  queue = [],
  busy = 0,
  cur = null,
  loops = null;
const later = (ms, f) => setTimeout(f, ms);
export function start() {
  wake();
  const a = desk();
  if (!a || bus) return;
  const c = a.c;
  bus = {};
  for (const k of ['ship', 'radio', 'far']) {
    bus[k] = c.createGain();
    bus[k].gain.value = k === 'far' ? 0 : 1;
    bus[k].connect(a.vol);
  }
  for (const [k, v] of Object.entries(V.ogg)) {
    const b = atob(v),
      u = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    c.decodeAudioData(u.buffer).then(
      (x) => (bufs[k] = x),
      () => {},
    );
  }
  const noise = (type, f, q) => {
      const s = c.createBufferSource(),
        l = c.createBiquadFilter(),
        g = c.createGain();
      s.buffer = a.buf;
      s.loop = true;
      l.type = type;
      l.frequency.value = f;
      l.Q.value = q;
      g.gain.value = 0;
      s.connect(l).connect(g).connect(a.vol);
      s.start(0, Math.random());
      return { l, g };
    },
    tone = (type, f) => {
      const o = c.createOscillator(),
        g = c.createGain();
      o.type = type;
      o.frequency.value = f;
      g.gain.value = 0;
      o.connect(g).connect(a.vol);
      o.start();
      return { o, g };
    };
  loops = {
    leak: noise('highpass', 2600, 0.6),
    breath: noise('bandpass', 750, 1.1),
    air: noise('lowpass', 240, 0.5),
    dread: tone('sine', 41),
    dread2: tone('sine', 43.2),
    ringer: tone('sine', 4100),
    beat: 0,
    creak: 6,
  };
}
export const text = (k) => V.text[k],
  channel = (k) => V.kind[k],
  who = (k) =>
    V.kind[k] === 'ship'
      ? ''
      : ({ d5: 'KESTREL YARD', d6: 'ANCHORAGE', inspect: 'CUSTOMS', clean: 'PATROL' }[k] ?? WHO[k[0]] ?? '');
// one voice at a time. Something urgent goes to the front, and chatter you are only overhearing gives way to anything
const URGENT = [
  'torp',
  'torp2',
  'close',
  'hit',
  'breach',
  'slug',
  'air',
  'freeze',
  'noguns',
  'masked',
  'notrack',
  'flip2',
  'dead-hunter',
  'kill',
  'fooled',
  'crash',
  'wanted',
  'ph',
  'ah',
  'bh',
  'ch',
];
export function say(k) {
  const kind = V.kind[k];
  if (kind === 'far' && (cur || queue.length)) return;
  if (URGENT.includes(k)) {
    queue = queue.filter((q) => URGENT.includes(q));
    queue.push(k);
    if (cur && !URGENT.includes(cur.k)) hush();
  } else if (queue.length < 4) {
    if (cur && V.kind[cur.k] === 'far') hush();
    queue.push(k);
  }
}
function hush() {
  try {
    cur?.n?.stop();
  } catch {}
  cur = null;
  busy = 0;
}
export const quiet = () => ((queue = []), hush());
// returns the line being spoken, for the caption
export function talk(now, ear) {
  if (cur && now > busy) cur = null;
  if (!cur && queue.length) {
    const k = queue.shift(),
      b = bufs[k],
      a = desk(),
      len = b?.duration ?? 1 + V.text[k].length * 0.06;
    cur = { k, at: now, kind: V.kind[k] };
    busy = now + len + 0.25;
    if (b && a) {
      const n = a.c.createBufferSource();
      n.buffer = b;
      n.connect(bus[V.kind[k]]);
      n.start();
      cur.n = n;
      if (V.kind[k] === 'radio') thud(2200, 0.08, 0.25, 'bandpass', 2);
    }
  }
  if (bus) bus.far.gain.setTargetAtTime(ear, desk().c.currentTime, 0.1);
  return cur;
}
const ONE = {
  turn: () => (thud(300, 0.9, 0.5, 'bandpass', 2), beep(70, 2.4, 0.16, 'triangle', 96)),
  known: () => [0, 90].forEach((d, i) => later(d, () => beep(880 + i * 330, 0.1, 0.18, 'triangle'))),
  crate: () => (thud(190, 0.22, 1.6), later(130, () => thud(900, 0.07, 0.8, 'bandpass', 2))),
  sold: () => (thud(190, 0.2, 1.2), [0, 80].forEach((d, i) => later(160 + d, () => beep(660 + i * 330, 0.12, 0.16, 'triangle')))),
  'far-boom': () => thud(50, 2.4, 0.7),
  spin: () => beep(90, 1.3, 0.22, 'sawtooth', 320),
  spun: () => beep(300, 1.1, 0.14, 'sawtooth', 80),
  flare: () => (thud(130, 0.4, 2), later(120, () => thud(3600, 1.6, 0.5, 'bandpass', 1))),
  send: () => [0, 80, 160, 300, 380].forEach((d, i) => later(d, () => beep(1200 + 300 * (i % 3), 0.06, 0.18, 'square'))),
  puff: () => (thud(5200, 0.55, 1, 'highpass', 0.5), thud(140, 0.5, 1.4)),
  patch: () => (thud(700, 0.12, 1.4, 'bandpass', 1.5), later(90, () => thud(2400, 0.2, 0.5, 'bandpass', 2))),
  launch: () => (beep(930, 0.4, 0.4, 'square', 930), later(500, () => beep(930, 0.4, 0.4, 'square', 930))),
  rail: () => beep(2400, 0.5, 0.35, 'sawtooth', 2500),
  whip: () => thud(6000, 0.12, 0.5, 'highpass', 1),
  slug: () => {
    thud(7000, 0.06, 4, 'highpass', 0.4);
    thud(90, 1.6, 4);
    beep(1870, 2.6, 0.3, 'triangle', 1850);
    beep(2790, 1.9, 0.16, 'sine', 2770);
    later(70, () => thud(5200, 0.5, 2, 'bandpass', 0.7));
  },
  hit: () => {
    thud(60, 4, 4.5);
    thud(3500, 0.5, 2.5, 'bandpass', 0.5);
    beep(38, 3, 1, 'sine', 20);
    [200, 420, 700, 1100, 1500].forEach((d) =>
      later(d + Math.random() * 150, () => thud(900 + Math.random() * 2600, 0.2, 1.1, 'bandpass', 4)),
    );
  },
  frag: () => [0, 60, 110, 190, 320].forEach((d) => later(d, () => thud(2000 + Math.random() * 3000, 0.09, 1.3, 'bandpass', 4))),
  cut: () => (thud(200, 0.5, 0.8), beep(60, 0.9, 0.3, 'sine', 30)),
  arrive: () => [262, 330, 392].forEach((f, i) => later(i * 260, () => beep(f, 1.6, 0.14, 'triangle'))),
  clamps: () => {
    thud(90, 1.2, 4);
    [350, 700, 1050, 1400].forEach((d) => later(d, () => (thud(160, 0.35, 2.4), thud(1500, 0.08, 1, 'bandpass', 2))));
    later(1900, () => thud(3800, 2.6, 0.6, 'highpass', 0.5));
  },
  wreck: () => basic('lost'),
  sleep: () => beep(80, 5, 0.4, 'sine', 30),
  restart: () => basic('bus'),
  lock: () => [0, 70, 140].forEach((d, i) => later(d, () => beep(1320 + i * 220, 0.07, 0.16, 'square'))),
  unlock: () => [0, 110].forEach((d, i) => later(d, () => beep(990 - i * 330, 0.12, 0.14, 'square'))),
  mark: () => beep(1760, 0.05, 0.12, 'square'),
};
export function play(x) {
  if (!desk()) return;
  if (x.startsWith('sweep:')) {
    // their radar, going over you
    const g = +x.slice(6);
    beep(310, 1.1, 0.28 * g, 'sawtooth', 620);
    later(90, () => beep(1500, 0.9, 0.12 * g, 'sine', 2100));
    return;
  }
  ONE[x] ? ONE[x]() : basic(x);
}
export function steady(s, dt) {
  hum(s.hum);
  if (!loops) return;
  const t = desk().c.currentTime,
    set = (p, v, k = 0.15) => p.setTargetAtTime(v, t, k);
  set(loops.leak.g.gain, s.leak ? 0.22 + 0.1 * Math.min(3, s.leak) : 0);
  set(loops.air.g.gain, s.dead ? 0 : 0.05 + 0.05 * s.fans);
  // breathing: hard work, cold or bad air
  const r = 0.22 + 0.5 * s.fear,
    ph = (s.time * r) % 1,
    lung =
      ph < 0.38 ? Math.sin((ph / 0.38) * Math.PI) : ph > 0.46 && ph < 0.95 ? 0.75 * Math.sin(((ph - 0.46) / 0.49) * Math.PI) : 0;
  set(loops.breath.g.gain, s.dead ? 0 : lung * (0.03 + 0.2 * s.fear), 0.05);
  set(loops.breath.l.frequency, ph < 0.42 ? 980 : 620, 0.06);
  set(loops.dread.g.gain, 0.02 + 0.2 * s.dread, 0.8);
  set(loops.dread2.g.gain, 0.2 * s.dread, 0.8);
  if (s.pulse > 0.05 && t > loops.beat) {
    loops.beat = t + 1.05 - 0.5 * s.pulse;
    thud(75, 0.16, 1.5 * s.pulse);
    later(170, () => thud(62, 0.2, 1.1 * s.pulse));
  }
  // the hull moves as it warms and cools
  loops.creak -= dt * (s.creak ? 2.4 : 0.5);
  if (loops.creak < 0 && !s.dead) {
    loops.creak = 6 + Math.random() * 12;
    const f = 180 + Math.random() * 500;
    beep(f, 0.5 + Math.random(), 0.05, 'triangle', f * (0.8 + Math.random() * 0.5));
    thud(f * 3, 0.1, 0.25, 'bandpass', 6);
  }
}
export { beep, thud };
