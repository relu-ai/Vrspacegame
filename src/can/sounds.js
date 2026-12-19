// Everything you hear, made here. You hear the ship through its own metal, and the outside only through the sensors.
let au = null;
function start() {
  if (au) {
    au.c.resume();
    return;
  }
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return;
  const c = new C(),
    out = c.createDynamicsCompressor(),
    vol = c.createGain(),
    buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate),
    d = buf.getChannelData(0);
  let b = 0;
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  vol.gain.value = 0.8;
  vol.connect(out).connect(c.destination);
  const loop = (type, f, q) => {
      const s = c.createBufferSource(),
        l = c.createBiquadFilter(),
        g = c.createGain();
      s.buffer = buf;
      s.loop = true;
      s.playbackRate.value = 0.9 + 0.2 * Math.random();
      l.type = type;
      l.frequency.value = f;
      l.Q.value = q;
      g.gain.value = 0;
      s.connect(l).connect(g).connect(vol);
      s.start(0, b++ * 0.3);
      return { l, g, s };
    },
    tone = (type, f) => {
      const o = c.createOscillator(),
        g = c.createGain();
      o.type = type;
      o.frequency.value = f;
      g.gain.value = 0;
      o.connect(g).connect(vol);
      o.start();
      return { o, g };
    };
  au = {
    c,
    vol,
    buf,
    reactor: tone('sine', 52),
    reactor2: tone('triangle', 104.7),
    pumps: loop('bandpass', 260, 1.2),
    engine: loop('lowpass', 160, 0.8),
    gun: loop('bandpass', 1500, 0.7),
    ear: loop('bandpass', 900, 0.8),
    prop: tone('sawtooth', 38),
    whine: tone('sawtooth', 620),
    beepAt: 0,
  };
  // the hunter's drive, heard through the dish: a slow beat
  const lfo = c.createOscillator(),
    lg = c.createGain(),
    f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 420;
  au.prop.g.disconnect();
  au.beat = c.createGain();
  au.beat.gain.value = 0.5;
  lfo.frequency.value = 5.5;
  lg.gain.value = 0.5;
  lfo.connect(lg).connect(au.beat.gain);
  au.prop.g.connect(f).connect(au.beat).connect(vol);
  lfo.start();
}
function beep(f, len, gain, type = 'sine', f2 = f, pan = 0) {
  if (!au) return;
  const { c, vol } = au,
    t = c.currentTime,
    o = c.createOscillator(),
    g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, f2), t + len);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0006, t + len);
  let end = vol;
  if (pan && c.createStereoPanner) {
    end = c.createStereoPanner();
    end.pan.value = Math.max(-1, Math.min(1, pan));
    end.connect(vol);
  }
  o.connect(g).connect(end);
  o.start(t);
  o.stop(t + len + 0.03);
}
function thud(f, len, gain, type = 'lowpass', q = 1) {
  if (!au) return;
  const { c, vol, buf } = au,
    t = c.currentTime,
    s = c.createBufferSource(),
    l = c.createBiquadFilter(),
    g = c.createGain();
  s.buffer = buf;
  l.type = type;
  l.frequency.setValueAtTime(f, t);
  l.Q.value = q;
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0006, t + len);
  s.connect(l).connect(g).connect(vol);
  s.start(t, Math.random() * 1.5);
  s.stop(t + len + 0.02);
}
const later = (ms, f) => setTimeout(f, ms);
const ONE = {
  click: () => (thud(3200, 0.03, 0.5, 'bandpass', 2), beep(180, 0.04, 0.2)),
  clack: () => (thud(1900, 0.05, 0.9, 'bandpass', 1.5), beep(110, 0.07, 0.4)),
  notch: () => thud(2600, 0.018, 0.35, 'bandpass', 3),
  cover: () => (thud(900, 0.06, 0.6, 'bandpass', 2), later(45, () => thud(1500, 0.03, 0.4, 'bandpass', 3))),
  no: () => beep(150, 0.12, 0.25, 'square', 140),
  bus: () => (thud(120, 0.3, 1.4), beep(60, 0.5, 0.5, 'sine', 50), later(120, () => ONE.clack())),
  dead: () => (thud(140, 0.4, 1.2), beep(120, 0.9, 0.3, 'triangle', 30)),
  spool: () => beep(40, 3, 0.25, 'triangle', 210),
  trip: () => (thud(2600, 0.08, 2, 'bandpass', 0.8), thud(200, 0.3, 1.4), beep(900, 0.06, 0.4, 'square', 300)),
  steam: () => thud(4200, 2.2, 0.9, 'highpass', 0.5),
  hush: () => (thud(180, 0.5, 0.9), beep(300, 0.7, 0.15, 'sine', 70)),
  wake: () => beep(70, 0.6, 0.2, 'triangle', 190),
  ping: () => {
    beep(1480, 1.5, 0.5, 'sine', 1430);
    beep(2960, 0.5, 0.08, 'sine', 2900);
    later(420, () => beep(1480, 1.2, 0.1, 'sine', 1430));
  },
  reply: () => [0, 170].forEach((d, i) => later(d, () => beep(740 + 250 * i, 0.22, 0.35, 'triangle'))),
  mark: () => beep(1100, 0.05, 0.25, 'square'),
  lock: () => [0, 70].forEach((d) => later(d, () => beep(1300, 0.05, 0.25, 'square'))),
  unlock: () => beep(700, 0.14, 0.2, 'square', 350),
  sink: () => (thud(160, 0.35, 1.7), later(140, () => (thud(5200, 1.8, 0.6, 'highpass', 0.5), beep(240, 1.2, 0.2, 'sine', 60)))),
  // their ping going over you, heard through the hull. And what it sounds like when it goes back
  washed: () => (beep(690, 0.5, 0.22, 'sine', 660), thud(700, 0.4, 0.5, 'bandpass', 6)),
  echo: () => later(130, () => (beep(1380, 0.35, 0.3, 'sine', 1300), thud(1400, 0.2, 0.6, 'bandpass', 8))),
  boost: () => (thud(110, 2.6, 3), thud(420, 1.6, 1.4), beep(46, 2.2, 0.9, 'sine', 30)),
  flip: () => (thud(900, 0.05, 0.7, 'bandpass', 2), beep(120, 1.6, 0.12, 'triangle', 170)),
  contact: () => beep(430, 0.09, 0.2, 'triangle', 400),
  blocked: () => [0, 90].forEach((d) => later(d, () => beep(240, 0.06, 0.25, 'square'))),
  smash: () => (thud(5200, 0.5, 0.8, 'highpass', 1), beep(1500, 0.5, 0.2, 'triangle', 500)),
  burned: () => [0, 420].forEach((d) => later(d, () => beep(196, 0.36, 0.4, 'triangle', 185))),
  missed: () => (thud(260, 1.2, 1.4), beep(330, 0.7, 0.25, 'triangle', 160)),
  clamp: () => (thud(150, 0.25, 1.6), later(90, () => ONE.clack())),
  aboard: () => (
    thud(110, 0.5, 1.8),
    [0, 160, 320].forEach((d, i) => later(d + 250, () => beep(392 * 1.26 ** i, 0.3, 0.25, 'triangle')))
  ),
  paid: () => [392, 523, 659, 784].forEach((f, i) => later(i * 140, () => beep(f, 0.45, 0.28, 'triangle'))),
  kill: () => (thud(90, 1.6, 1.2), beep(880, 0.3, 0.25, 'triangle', 1200)),
  bump: () => (thud(150, 0.8, 2), beep(92, 0.7, 0.6, 'sine', 44), beep(330, 1.2, 0.15, 'triangle', 318)),
  ding: () => (thud(2400 + 2500 * Math.random(), 0.08, 1.1, 'bandpass', 5), beep(170, 0.1, 0.3, 'sine', 90)),
  zip: () => thud(2600 + 2000 * Math.random(), 0.05, 0.3, 'bandpass', 4),
  burst: () => (thud(5000, 0.15, 0.9, 'highpass', 0.5), thud(80, 5, 2), beep(48, 1.6, 0.6, 'sine', 22)),
  lit: () => [0, 110].forEach((d) => later(d, () => beep(980, 0.07, 0.35, 'square'))),
  spotted: () => [0, 110, 220, 330].forEach((d) => later(d, () => beep(1240, 0.07, 0.4, 'square'))),
  launch: () => [0, 260, 520].forEach((d) => later(d, () => beep(620, 0.24, 0.4, 'sawtooth', 980))),
  eject: () => (thud(5000, 0.3, 2, 'highpass', 0.4), thud(120, 3, 2.4), beep(60, 1.4, 0.8, 'sine', 25)),
  lost: () => (thud(300, 3.5, 2.4), thud(60, 5, 2.4), beep(55, 2.4, 0.8, 'sine', 18)),
};
const play = (x) => au && ONE[x]?.();
// the steady sounds, once a frame. s: how things stand, all 0 to 1 unless said
function hum(s) {
  if (!au || au.c.state !== 'running') return;
  const t = au.c.currentTime,
    set = (p, v, k = 0.08) => p.setTargetAtTime(v, t, k);
  set(au.reactor.g.gain, 0.1 * s.spool);
  set(au.reactor.o.frequency, 30 + 22 * s.spool);
  set(au.reactor2.g.gain, 0.012 * s.spool * (s.silent ? 0.2 : 1));
  set(au.pumps.g.gain, s.pumps ? 0.05 : 0, 0.25);
  set(au.pumps.l.frequency, 230 + 25 * Math.sin(t * 9));
  set(au.engine.g.gain, s.push > 0.01 ? 0.08 + 0.75 * Math.sqrt(s.push) : 0, 0.1);
  set(au.engine.l.frequency, 90 + 420 * s.push);
  set(au.gun.g.gain, s.gun ? 0.5 + 0.5 * Math.sign(Math.sin(t * 190)) : 0, 0.004);
  set(au.ear.g.gain, s.ear ? 0.022 + 0.12 * s.ear.hiss : 0, 0.1);
  set(au.prop.g.gain, s.ear ? 0.5 * s.ear.drive : 0, 0.08);
  // a torpedo in your ear: thin, high and fast
  set(au.whine.g.gain, s.ear?.screw ? 0.07 * s.ear.screw * (0.5 + 0.5 * Math.sign(Math.sin(t * 95))) : 0, 0.004);
  // a torpedo: the beeps close up as it does
  if (s.torpedo !== null && t > au.beepAt) {
    const near = 1 - Math.min(1, s.torpedo / 12);
    au.beepAt = t + Math.max(0.08, Math.min(1, s.torpedo * 0.11));
    beep(640 + 800 * near * near, 0.07, 0.25 + 0.35 * near, 'triangle');
  }
}
export { start, play, beep, thud, hum };
export const desk = () => au;
