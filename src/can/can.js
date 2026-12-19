// TIN CAN: the room. Panels, switches, screens, and your hands.
import { T, FONT, Lines, Glyphs, Panel, Weld } from './kit.js';
import * as snd from './sounds.js';
import { dress, worn, Keys } from './dress.js';
import { Tank } from './tank.js';
import {
  create,
  act,
  tick,
  live,
  lamps,
  orders,
  ahead,
  bearing,
  wrap,
  turnTo,
  SYSTEMS,
  RANGES,
  CAN,
  REACH,
  SLOW,
  HOLE,
  GUNS,
  SILENT,
  carries,
  lift as rise,
  arrive,
  burst,
} from './ship.js';
import { K as PH, L3, dot3, sub, mul, mad, clear, haze } from '../sim.js';
import { FOE } from '../enemy.js';
const TAU = Math.PI * 2,
  DEG = Math.PI / 180,
  clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  INK = [1, 0.6, 0.16],
  DIM = [0.55, 0.28, 0.07],
  HOT = [1, 0.86, 0.58],
  RED = [1, 0.16, 0.11],
  GREEN = [0.25, 1, 0.45],
  PALE = [0.62, 0.64, 0.68],
  BONE = [0.82, 0.79, 0.7];
// paint
const HULL = [0.075, 0.078, 0.085],
  PLATE = [0.15, 0.155, 0.16],
  DARK = [0.045, 0.045, 0.047],
  STEEL = [0.5, 0.49, 0.47],
  KNOB = [0.09, 0.09, 0.09],
  REDP = [0.5, 0.06, 0.04];
const ren = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
ren.setClearColor(0x020203);
ren.xr.enabled = true;
ren.xr.setReferenceSpaceType('local');
ren.xr.setFramebufferScaleFactor(1.25);
ren.xr.setFoveation(0.15);
document.body.prepend(ren.domElement);
const el = ren.domElement,
  scene = new T.Scene(),
  cam = new T.PerspectiveCamera(74, 1, 0.03, 20),
  room = new T.Group();
scene.add(cam, room);
const sky = new T.HemisphereLight(0xb8cce6, 0x1a0f08, 0.2),
  bulb = new T.PointLight(0xffd9a8, 0, 4, 1.4);
bulb.position.set(0.25, 0.8, 0.15);
// the two strip lamps beside the screens
const strips = [-1, 1].map((m) => {
  const l = new T.PointLight(0xff8a30, 0, 1.5, 1.5),
    t = new T.Mesh(new T.BoxGeometry(0.016, 0.33, 0.012), new T.MeshBasicMaterial({ color: 0 }));
  l.position.set(m * 0.6, 0.06, -0.56);
  room.add(l);
  return { l, t, m, v: 0, c: new T.Color(1, 0.5, 0.18) };
});
room.add(sky, bulb);

// ---------- the panels
const F = Panel([0, 0.03, -0.68], 0, 0), // in front: the three screens
  C = Panel([0, -0.35, -0.47], -0.95, 0), // the chart table
  L = Panel([-0.66, -0.12, -0.38], 0, 0.92), // power and cargo
  R = Panel([0.66, -0.12, -0.38], 0, -0.92), // the helm
  O = Panel([0, 0.4, -0.5], 0.66, 0); // overhead
const weld = Weld();
for (const s of strips) {
  s.t.position.set(...F.at(s.m * 0.572, 0.02, 0.011));
  room.add(s.t);
}
const WATER = { P: F, x: -0.325, y: 0.06, w: 0.34, h: 0.25 },
  ORDERS = { P: F, x: 0, y: 0.06, w: 0.24, h: 0.25 },
  EYE = { P: F, x: 0.325, y: 0.06, w: 0.34, h: 0.25 },
  PLOT = { P: C, x: 0, y: 0, w: 0.48, h: 0.37 },
  BARS = { P: L, x: 0.075, y: 0.215, w: 0.21, h: 0.1 },
  NAV = { P: R, x: 0.061, y: 0.125, w: 0.27, h: 0.29 };
// dead glass: black, whatever the light does
const ebony = new T.MeshBasicMaterial({ color: 0x050403 });
function black(P, x, y, z, w, h, rx = 0, ry = 0) {
  const m = new T.Mesh(new T.PlaneGeometry(w, h), ebony);
  m.position.set(...P.at(x, y, z));
  m.quaternion.copy(P.q).multiply(new T.Quaternion().setFromEuler(new T.Euler(rx, ry, 0)));
  room.add(m);
}
const hole = (s) => [s.x, s.y, s.w, s.h];
weld.plate(F, 1.06, 0.52, 0.02, PLATE, [WATER, ORDERS, EYE].map(hole));
weld.plate(C, 0.68, 0.43, 0.02, PLATE, [hole(PLOT)]);
weld.plate(L, 0.46, 0.6, 0.02, PLATE, [hole(BARS)]);
weld.plate(R, 0.46, 0.6, 0.02, PLATE, [hole(NAV)]);
weld.plate(O, 0.56, 0.19, 0.02, PLATE);
for (const s of [WATER, ORDERS, EYE, BARS, NAV]) {
  black(s.P, s.x, s.y, -0.0005, s.w + 0.004, s.h + 0.004);
  weld.plate(s.P, s.w + 0.018, s.h + 0.018, 0.006, KNOB, [[0, 0, s.w - 0.002, s.h - 0.002]], 0.01, s.x, s.y, 0.008);
}
// the chart table is a real box, sunk into the panel
const DEEP = 0.12;
{
  const s = PLOT;
  black(C, 0, 0, -DEEP, s.w, s.h);
  for (const m of [-1, 1]) {
    black(C, (m * s.w) / 2, 0, -DEEP / 2, DEEP, s.h, 0, (-m * Math.PI) / 2);
    black(C, 0, (m * s.h) / 2, -DEEP / 2, s.w, DEEP, (m * Math.PI) / 2);
  }
  weld.plate(C, s.w + 0.022, s.h + 0.022, 0.008, KNOB, [[0, 0, s.w, s.h]], 0.01, 0, 0, 0.01);
}
// bolts
for (const [P, w, h] of [
  [F, 1.06, 0.52],
  [C, 0.68, 0.43],
  [L, 0.46, 0.6],
  [R, 0.46, 0.6],
  [O, 0.56, 0.19],
])
  for (const x of w > 0.9 ? [-1, -0.34, 0.34, 1] : [-1, 1])
    for (const y of [-1, 1]) {
      weld.tube(P, x * (w / 2 - 0.014), y * (h / 2 - 0.012), 0.004, 0.0048, 0.004, STEEL, 6);
    }
// the hull around you: ribs, skin, pipes
{
  const g = new T.CylinderGeometry(1.15, 1.15, 3.2, 14, 1, true);
  g.rotateX(Math.PI / 2);
  g.scale(-1, 0.95, 1);
  weld.put(g, HULL, new T.Matrix4().makeTranslation(0, 0.05, 0.3));
  for (const z of [-1.25, -0.6, 0.05, 0.7, 1.35, 1.9]) {
    const t = new T.TorusGeometry(1.13, 0.035, 5, 14);
    t.rotateZ(Math.PI / 14);
    t.scale(1, 0.95, 1);
    weld.put(t, [0.15, 0.148, 0.14], new T.Matrix4().makeTranslation(0, 0.05, z));
  }
  for (const z of [-1.3, 1.9])
    weld.put(
      new T.CircleGeometry(1.15, 14).rotateY(z > 0 ? Math.PI : 0),
      [0.07, 0.07, 0.074],
      new T.Matrix4().makeTranslation(0, 0.05, z),
    );
  dress(weld, room, F, { HULL, STEEL, KNOB });
  weld.box(null, 0, -0.95, 0.3, 1.5, 0.04, 3.2, [0.06, 0.06, 0.062]);
  let s = 7;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 15; i++) {
    const a = 0.25 + r() * 2.6,
      R0 = 1.04 - r() * 0.05,
      p = new T.CylinderGeometry(0.012 + r() * 0.022, 0.012 + r() * 0.022, 3.1, 8);
    p.rotateX(Math.PI / 2);
    const c = 0.1 + r() * 0.12;
    weld.put(
      p,
      i % 6 === 2 ? REDP : [c, c * 0.97, c * 0.9],
      new T.Matrix4().makeTranslation(Math.cos(a) * R0, 0.05 + Math.sin(a) * R0 * 0.95, 0.3),
    );
  }
  for (let i = 0; i < 12; i++) {
    const a = r() * 6.28,
      c = 0.12 + r() * 0.1;
    const b = new T.BoxGeometry(0.1, 0.12 + r() * 0.16, 0.14 + r() * 0.2);
    b.rotateZ(a);
    weld.put(
      b,
      [c, c * 0.98, c * 0.92],
      new T.Matrix4().makeTranslation(Math.cos(a) * 1.05, 0.05 + Math.sin(a) * 1.0, -1 + r() * 2.6),
    );
  }
  // brackets behind the panels, so they do not float
  for (const [P, w] of [
    [F, 0.9],
    [L, 0.3],
    [R, 0.3],
    [O, 0.4],
  ])
    for (const m of [-1, 1]) weld.box(P, (m * w) / 2, 0, -0.2, 0.035, 0.05, 0.36, HULL);
  for (const m of [-1, 1]) weld.box(null, m * 0.28, -0.72, -0.52, 0.05, 0.6, 0.05, HULL);
}
// ---------- controls
const ctl = {},
  paint = () => worn(new T.MeshLambertMaterial({ vertexColors: true }), 0.5),
  part = (P, x, y, z, build) => {
    const g = new T.Group(),
      w = Weld();
    build(w);
    const m = w.done(g, paint());
    g.position.set(...P.at(x, y, z));
    g.quaternion.copy(P.q);
    room.add(g);
    return { g, m };
  },
  tags = []; // engraved words
const tag = (P, t, x, y, h = 0.0155, c = BONE, al = 0.5) => tags.push([P, t, x, y, h, c, al]);
const spinX = (o, a) => o.g.quaternion.copy(o.P.q).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), a)),
  spinZ = (o, a) => o.g.quaternion.copy(o.P.q).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), a));
function add(name, P, x, y, r, o) {
  return (ctl[name] = { name, P, x, y, r, ...o });
}
// a switch that stays where you put it. Up is on
function toggle(name, P, x, y, word, get, set, big = 1) {
  weld.tube(P, x, y, 0.003, 0.015 * big, 0.006, STEEL, 6);
  weld.box(P, x, y, 0.001, 0.04 * big, 0.052 * big, 0.004, DARK);
  const o = part(P, x, y, 0.004, (w) => {
    w.tube(null, 0, 0, 0.018 * big, 0.0042 * big, 0.036 * big, STEEL, 12, 0.006 * big);
    w.put(
      new T.SphereGeometry(0.0085 * big, 12, 8),
      big > 1.2 ? REDP : [0.75, 0.74, 0.7],
      new T.Matrix4().makeTranslation(0, 0, 0.037 * big),
    );
  });
  tag(P, word, x, y - (big > 1 ? 0.05 : 0.041));
  return add(name, P, x, y, 0.034 * big, {
    ...o,
    kind: 'toggle',
    get,
    down: () => set(!get()),
    pose(c, dt) {
      const to = c.tripped?.() ? 0 : get() ? -0.5 : 0.5;
      c.a = (c.a ?? to) + (to - (c.a ?? to)) * (1 - Math.exp(-dt * 30));
      spinX(c, c.a);
    },
  });
}
// a push button. `guard` puts a cover over it, which has to be lifted first
function button(name, P, x, y, word, col, o = {}) {
  const r = o.size ?? 0.0165;
  weld.tube(P, x, y, 0.002, r + 0.005, 0.005, KNOB, 24);
  const b = part(P, x, y, 0, (w) => w.tube(null, 0, 0, 0.008, r, 0.012, [1, 1, 1], 24, r * 0.93));
  b.m.material.color.setRGB(...col);
  let lid = null;
  if (o.guard) {
    const s = r * 2 + 0.018;
    lid = part(P, x, y + s / 2, 0.004, (w) => {
      for (const m of [-1, 1]) w.box(null, (m * s) / 2, -s / 2, 0.012, 0.004, s, 0.024, REDP);
      for (const m of [0, 1]) w.box(null, 0, -m * s, 0.012, s + 0.004, 0.004, 0.024, REDP);
      for (const m of [-1, 0, 1]) w.box(null, (m * s) / 3.2, -s / 2, 0.023, 0.0045, s, 0.003, REDP);
    });
    lid.P = P;
  }
  tag(P, word, x, y - r - (o.guard ? 0.021 : 0.013));
  return add(name, P, x, y, Math.max(0.026, r + 0.012), {
    ...b,
    kind: 'button',
    col,
    lid,
    open: !o.guard,
    ...o,
    down(c) {
      if (!c.open) {
        c.open = true;
        c.shut = clock + 7;
        return 'cover';
      }
      c.held = true;
      c.shut = clock + 4;
      c.press?.(true);
    },
    up(c) {
      if (c.held) c.press?.(false);
      c.held = false;
    },
    pose(c, dt) {
      c.z = (c.z ?? 0) + ((c.held ? -0.007 : 0) - (c.z ?? 0)) * (1 - Math.exp(-dt * 40));
      c.g.position.set(...P.at(x, y, c.z));
      const on = c.lit?.() ?? 0;
      c.m.material.emissive.setRGB(...col).multiplyScalar(on);
      if (c.lid) {
        if (c.open && c.shut < clock && !c.held) ((c.open = false), snd.play('cover'));
        c.la = (c.la ?? 0) + ((c.open ? -2 : 0) - (c.la ?? 0)) * (1 - Math.exp(-dt * 16));
        spinX(c.lid, c.la);
      }
    },
  });
}
// a knob: hold it and twist your wrist, or drag sideways
function knob(name, P, x, y, r, word, get, set, gear = 1) {
  weld.tube(P, x, y, 0.002, r + 0.008, 0.004, KNOB, 40);
  const b = part(P, x, y, 0, (w) => {
    w.tube(null, 0, 0, 0.012, r, 0.02, [0.13, 0.13, 0.13], 28, r * 0.9);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      w.box(null, Math.cos(a) * r, Math.sin(a) * r, 0.011, 0.004, 0.004, 0.016, [0.2, 0.2, 0.2]);
    }
    w.box(null, 0, r * 0.55, 0.0225, 0.004, r * 0.75, 0.002, [0.95, 0.9, 0.8]);
  });
  if (word) tag(P, word, x, y - r - 0.013);
  return add(name, P, x, y, r + 0.014, {
    ...b,
    kind: 'knob',
    drag(c, g) {
      const d = (g.roll * 1.6 + g.dx * 5) * (180 / Math.PI) * gear;
      if (Math.abs(d) < 0.01) return;
      set(get() + d);
      const n = Math.round(get() / 10);
      if (n !== c.notch) {
        c.notch = n;
        return 'notch';
      }
    },
    pose: (c) => spinZ(c, -get() * DEG * (name === 'dish' || name === 'course' ? 1 : 2)),
  });
}
// a lever in a slot, from y0 to y1
function lever(name, P, x, y0, y1, lo, hi, get, set, steps) {
  const mid = (y0 + y1) / 2,
    len = y1 - y0;
  weld.box(P, x, mid, 0.001, 0.026, len + 0.05, 0.005, KNOB);
  weld.box(P, x, mid, 0.0036, 0.008, len + 0.03, 0.002, [0, 0, 0]);
  const b = part(P, x, y0, 0, (w) => {
    w.box(null, 0, 0, 0.016, 0.006, 0.012, 0.03, STEEL);
    w.box(null, 0, 0, 0.038, 0.056, 0.022, 0.018, steps ? REDP : [0.14, 0.14, 0.14]);
  });
  const yOf = (v) => y0 + (len * (v - lo)) / (hi - lo);
  return add(name, P, x, mid, 0.03, {
    ...b,
    kind: 'lever',
    h: len / 2 + 0.035,
    drag(c, g) {
      if (g.y === null) return;
      c.raw = clamp((c.raw ?? get()) + (g.dy / len) * (hi - lo), lo, hi);
      const v = steps ? Math.round(c.raw) : c.raw;
      if (v === get()) return;
      const n = steps ? v : Math.round(v / 10),
        was = c.notch;
      set(v);
      c.notch = n;
      if (n !== was) return steps ? 'clack' : 'notch';
    },
    up: (c) => (c.raw = undefined),
    pose(c, dt) {
      const to = yOf(c.raw ?? get());
      c.yy = (c.yy ?? to) + (to - (c.yy ?? to)) * (1 - Math.exp(-dt * 30));
      c.g.position.set(...P.at(x, c.yy, 0));
    },
  });
}
let S = create(),
  clock = 0;
const on = (k) => () => S.on[k] && !S.trip[k],
  sw = (k) => (v) => act(S, k, v),
  volts = () => S.battery && (S.charge > 0 || S.spool > 0.9);
// left: power, then running silent, then cargo
toggle('battery', L, -0.14, 0.215, 'BATTERY', () => S.battery, sw('battery'), 1.35);
[
  ['pumps', -0.15, 0.1],
  ['reactor', -0.05, 0.1],
  ['gyro', 0.05, 0.1],
  ['sensors', 0.15, 0.1],
  ['drive', -0.15, 0.0],
].forEach(([k, x, y]) => {
  const c = toggle(k, L, x, y, k.toUpperCase(), on(k), () => act(S, k, true));
  // a breaker that is on can be pulled too
  c.down = () => act(S, k, S.trip[k] ? true : !S.on[k]);
  c.tripped = () => S.trip[k];
});
toggle('silent', L, 0.08, -0.005, 'RUN SILENT', () => S.silent, sw('silent'), 1.35);
toggle('bay', L, -0.15, -0.15, 'BAY', () => S.bay, sw('bay'));
toggle('clamp', L, -0.04, -0.15, 'CLAMP', () => S.clamp, sw('clamp'));
button('reel', L, 0.09, -0.15, 'REEL', [0.12, 0.5, 0.22], {
  size: 0.022,
  press: sw('reel'),
  lit: () => (S.reachable && S.clamp && S.bay ? 0.5 : 0),
});
tag(L, 'POWER', -0.205, 0.288, 0.016, BONE, 0);
tag(L, 'CARGO', -0.205, -0.088, 0.016, BONE, 0);
// right: the helm
lever('thr', R, -0.165, -0.22, 0.2, 0, 1, () => S.thr, sw('thr'));
// the stick. Take hold and point: the nose goes the way your hand goes. Let go and it stops
{
  const x = 0.088,
    y = -0.16;
  weld.tube(R, x, y, 0.002, 0.052, 0.006, KNOB, 40);
  weld.tube(R, x, y, 0.006, 0.034, 0.008, [0.05, 0.05, 0.05], 28, 0.026);
  const b = part(R, x, y, 0.006, (w) => {
    w.tube(null, 0, 0, 0.03, 0.008, 0.06, STEEL, 12);
    w.tube(null, 0, 0, 0.078, 0.019, 0.05, [0.12, 0.12, 0.125], 20, 0.016);
    w.tube(null, 0, 0, 0.104, 0.013, 0.008, REDP, 16);
  });
  tag(R, 'STICK', x, y - 0.062);
  add('stick', R, x, y, 0.066, {
    ...b,
    kind: 'stick',
    down: (c) => {
      c.from = null;
      act(S, 'view', 'nose');
    },
    up: () => act(S, 'stick', [0, 0]),
    pose(c, dt) {
      const k = 1 - Math.exp(-dt * 18);
      c.sx = (c.sx ?? 0) + (S.stick[0] - (c.sx ?? 0)) * k;
      c.sy = (c.sy ?? 0) + (S.stick[1] - (c.sy ?? 0)) * k;
      c.g.quaternion.copy(R.q).multiply(new T.Quaternion().setFromEuler(new T.Euler(-c.sy * 0.45, c.sx * 0.45, 0)));
    },
  });
}
toggle('assist', R, 0.196, -0.075, 'STEADY', () => S.assist, sw('assist'));
button('flip', R, -0.055, -0.083, 'FLIP', [0.55, 0.3, 0.05], { size: 0.018, press: (v) => v && act(S, 'flip'), lit: () => 0.15 });
button('boost', R, -0.052, -0.195, 'BOOST', [0.7, 0.09, 0.04], {
  guard: true,
  size: 0.024,
  press: (v) => v && act(S, 'boost'),
  lit: () => (S.boost > 0 ? 1 : S.time - S.boostAt > 8 && S.spool > 0.9 ? 0.35 : 0),
});
tag(R, 'SPEED', -0.165, 0.272, 0.016);
for (const [v, t, c] of [
  [0, 'OFF', BONE],
  [SILENT, 'SILENT', [0.5, 0.95, 0.6]],
  [1, 'FULL', [1, 0.42, 0.3]],
])
  tag(R, t, -0.134, -0.22 + v * 0.42 + 0.008, 0.0145, c, 0);

// under the sonar: where to listen, and what to say
knob('dish', F, -0.44, -0.155, 0.034, 'LISTEN', () => S.dish, sw('dish'), 0.6);
button('bearing', F, -0.34, -0.155, 'MARK', [0.6, 0.36, 0.08], { press: (v) => v && act(S, 'bearing'), lit: () => 0.1 });
button('ping', F, -0.245, -0.155, 'PING', [0.75, 0.45, 0.06], {
  guard: true,
  size: 0.019,
  press: (v) => v && act(S, 'ping'),
  lit: () => (S.time - S.pingAt < 3 ? 0 : 0.35),
});
button('sink', F, -0.06, -0.155, 'SINK', [0.5, 0.5, 0.48], {
  guard: true,
  size: 0.019,
  press: (v) => v && act(S, 'sink'),
  lit: () => (S.sinks ? (S.heat > 0.7 ? 0.5 + 0.4 * Math.sin(clock * 9) : 0.2) : 0),
});
// under the camera: the gun
button('nose', F, 0.2, -0.155, 'NOSE', [0.45, 0.42, 0.36], {
  size: 0.017,
  press: (v) => v && act(S, 'view', 'nose'),
  lit: () => (S.view === 'nose' && !S.track ? 0.8 : 0),
});
button('zoom', F, 0.268, -0.155, 'ZOOM', [0.45, 0.42, 0.36], {
  size: 0.015,
  press: (v) => v && act(S, 'zoom'),
  lit: () => (S.zoom ? 0.8 : 0),
});
button('track', F, 0.336, -0.155, 'TRACK', [0.6, 0.36, 0.08], {
  size: 0.019,
  press: (v) => v && act(S, 'track'),
  lit: () => (S.track ? 0.9 : 0.05),
});
toggle('arm', F, 0.398, -0.15, 'GUN', () => S.armed, sw('arm'));
button('fire', F, 0.465, -0.155, 'FIRE', [0.65, 0.05, 0.03], {
  size: 0.026,
  press: sw('fire'),
  lit: () => (S.armed && S.rounds ? 0.55 : 0),
});
// the plot
button('closer', C, 0.293, 0.06, 'IN', [0.2, 0.2, 0.2], { size: 0.015, press: (v) => v && act(S, 'range', -1) });
button('wider', C, 0.293, -0.02, 'OUT', [0.2, 0.2, 0.2], { size: 0.015, press: (v) => v && act(S, 'range', 1) });
// overhead
button('eject', O, 0, 0.012, 'EJECT', [0.8, 0.05, 0.03], {
  guard: true,
  size: 0.03,
  press: (v) => v && act(S, 'eject'),
  lit: () => (S.hull < 0.45 || lamp.fixed ? 0.4 + 0.4 * Math.sin(clock * 12) : 0),
});
// rows of lit keys along the top of the front panel
const ROWS = [
    ['NOISE', -0.495, 0.244, 14, 0.0185],
    ['HEAT', -0.495, 0.221, 14, 0.0185],
    ['HULL', -0.112, 0.244, 9, 0.0185],
    ['CELLS', -0.112, 0.221, 9, 0.0185],
    ['ROUNDS', 0.155, 0.244, 14, 0.0185],
    ['SINKS', 0.155, 0.221, 3, 0.0185],
  ],
  keyAt = {};
{
  const list = [];
  for (const [k, x, y, n, p] of ROWS) {
    tag(F, k, x, y + 0.0065, 0.0125, BONE, 0);
    keyAt[k] = [list.length, n];
    for (let i = 0; i < n; i++) list.push([F, x + 0.062 + i * p, y, p - 0.0045, 0.0155]);
    weld.box(F, x + 0.062 + ((n - 1) * p) / 2, y, 0.001, n * p + 0.004, 0.021, 0.003, [0.012, 0.012, 0.012]);
  }
  keyAt.keys = Keys(room, list);
}
function drawKeys() {
  const K = keyAt.keys,
    up = volts(),
    row = (k, f, col) => {
      const [at, n] = keyAt[k];
      for (let i = 0; i < n; i++) K.set(at + i, col(i / n), up ? (i < f * n - 0.02 ? 1 : 0.07) : 0.02);
    },
    noise = S.w.s.sig || 0;
  // pale keys are safe. The orange ones are louder than a hunter needs
  row('NOISE', noise <= FOE.hush ? (noise / FOE.hush) * 0.36 : 0.36 + 0.64 * Math.min(1, noise), (u) =>
    u < 0.35 ? BONE : [1, 0.42, 0.06],
  );
  row('HEAT', S.heat, (u) => (u < 0.72 ? BONE : RED));
  row('HULL', S.hull, () => (S.hull < 0.45 ? RED : BONE));
  row('CELLS', S.charge, () => BONE);
  row('ROUNDS', S.rounds / CAN.rounds, () => INK);
  row('SINKS', S.sinks / CAN.sinks, () => INK);
  K.end();
}
const shell = weld.done(room, worn(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })));
// screens you can touch
for (const [name, s, hit] of [['water', WATER, (x) => act(S, 'dish', (x / WATER.w + 0.5) * 360)]])
  add(name, s.P, s.x, s.y, 0, {
    kind: 'glass',
    hw: s.w / 2,
    hh: s.h / 2,
    down: (c, x, y) => {
      if (!volts()) return 'no';
      hit(x - s.x, y - s.y);
      c.tapped = [x, y, clock];
      return 'mark';
    },
  });
// ---------- drawing on glass
const ink = Lines(8000, room),
  text = Glyphs(1500, room, true),
  plain = Glyphs(700, room, false);
const line = (P, x1, y1, x2, y2, c, al = 1, w = 0.0009, z = 0.002) => ink.add(P.at(x1, y1, z), P.at(x2, y2, z), c, al, w);
const box = (P, x, y, w, h, c, al, wd, z) => {
  line(P, x - w / 2, y - h / 2, x + w / 2, y - h / 2, c, al, wd, z);
  line(P, x + w / 2, y - h / 2, x + w / 2, y + h / 2, c, al, wd, z);
  line(P, x + w / 2, y + h / 2, x - w / 2, y + h / 2, c, al, wd, z);
  line(P, x - w / 2, y + h / 2, x - w / 2, y - h / 2, c, al, wd, z);
};
const disc = (P, x, y, r, c, al, wd, n = 24, z) => {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU,
      b = ((i + 1) / n) * TAU;
    line(P, x + Math.cos(a) * r, y + Math.sin(a) * r, x + Math.cos(b) * r, y + Math.sin(b) * r, c, al, wd, z);
  }
};
const three = (n) => String(Math.round(wrap(n)) % 360).padStart(3, '0'),
  sign = (n) => (n > 0 ? '+' : n < 0 ? '-' : '') + Math.abs(Math.round(n));
// the sonar: bearing across, time down
const KIND = {
  hunter: [RED, 0.0032],
  pulse: [RED, 0.006],
  torpedo: [[1, 0.94, 0.8], 0.0022],
  guns: [RED, 0.008],
  sink: [INK, 0.004],
};
function drawWater() {
  const { P, x, y, w, h } = WATER,
    X = (b) => x - w / 2 + 0.008 + ((w - 0.016) * wrap(b)) / 360,
    top = y + h / 2 - 0.03,
    row = (h - 0.05) / 60;
  for (let b = 0; b <= 360; b += 30) {
    line(P, X(b === 360 ? 359.9 : b), top + 0.003, X(b === 360 ? 359.9 : b), top + (b % 90 ? 0.006 : 0.01), INK, 0.8);
    if (b % 90 === 0 && b < 360) text.write(P, three(b), X(b) + (b ? 0 : 0.013), top + 0.027, 0.0145, INK, 0.9, 0.5);
  }
  if (!live(S, 'sensors')) {
    text.write(P, S.trip.sensors ? 'BREAKER OPEN' : 'NO FEED', x, y + 0.008, 0.018, RED, 0.5 + 0.5 * Math.sin(clock * 6), 0.5);
    return;
  }
  const own = S.silent ? 0 : Math.min(1, (S.w.s.sig || 0) * 1.6);
  S.water.forEach((r, i) => {
    const yy = top - (i + 0.5) * row - 0.002,
      f = 1 - i / 70;
    if (!r) return;
    // the hiss of the sea of rock, and your own engine on top of it
    for (let j = 0; j < 4 + own * 14; j++) {
      const q = (Math.sin((r.s ??= Math.random() * 999) + j * 78.233) * 43758.5453) % 1,
        b = Math.abs(q) * 360;
      line(P, X(b), yy, X(b) + 0.002, yy, DIM, 0.5 * f, row * 0.6);
    }
    for (const c of r) {
      const [col, wide] = KIND[c.kind],
        z = wide * (0.5 + c.n);
      if (c.kind === 'torpedo') {
        for (const m of [-1, 1])
          line(P, X(c.b) + m * 0.0028 - 0.0008, yy, X(c.b) + m * 0.0028 + 0.0008, yy, col, f * (i % 2 ? 0.45 : 1), row * 0.9);
        continue;
      }
      line(
        P,
        Math.max(x - w / 2 + 0.005, X(c.b) - z / 2),
        yy,
        Math.min(x + w / 2 - 0.005, X(c.b) + z / 2),
        yy,
        col,
        f * (0.25 + 0.75 * c.n),
        row * 0.85,
      );
    }
  });
  const d = X(S.dish);
  line(P, d, top + 0.004, d, y - h / 2 + 0.012, HOT, 0.55, 0.0008);
  for (const m of [-1, 1]) line(P, d + m * 0.004, top + 0.011, d, top + 0.003, HOT, 1, 0.0013);
  const c = X(S.course);
  line(P, c, y - h / 2 + 0.005, c, y - h / 2 + 0.014, INK, 1, 0.002);
  if (own > 0.12) text.write(P, 'OWN NOISE', x + w / 2 - 0.01, y - h / 2 + 0.022, 0.0145, RED, 0.9, 1);
}
function drawOrders(o) {
  const { P, x, y, w, h } = ORDERS,
    L0 = x - w / 2 + 0.012,
    t = y + h / 2;
  // the job at hand. It works off its own cell, so it is the one thing lit on a dead ship
  text.write(P, o.head, L0, t - 0.01, 0.021, HOT, 1);
  line(P, L0, t - 0.036, x + w / 2 - 0.012, t - 0.036, DIM, 1);
  const c = ctl[o.use[0]],
    where = c && (c.P === L ? '< LEFT PANEL' : c.P === R ? 'RIGHT PANEL >' : '');
  if (where) text.write(P, where, L0, t - 0.044 - o.lines.length * 0.021, 0.0155, GREEN, 0.6 + 0.4 * Math.sin(clock * 5));
  o.lines.forEach((l, i) => text.write(P, l, L0, t - 0.044 - i * 0.021, 0.0155, INK, 1));
  if (!volts()) return;
  // how far off you can be noticed, right now
  const nz = Math.min(1, Math.max(S.w.s.sig || 0, S.shooting ? 0.45 : 0)),
    far = carries(nz) / 4;
  text.write(P, 'NOISE CARRIES ' + Math.round(far) + ' KM', L0, y - h / 2 + 0.121, 0.0145, far > 1 ? RED : GREEN, 0.95);
  text.write(
    P,
    'HEAT SHOWS ' + Math.round(S.seen / 4) + ' KM',
    L0,
    y - h / 2 + 0.103,
    0.0145,
    S.seen > 100 ? RED : S.seen > 45 ? INK : GREEN,
    0.95,
  );
  const M = [
    ['echo', 'PINGED'],
    ['fixed', 'HAS YOU'],
    ['heard', 'HEARD'],
    ['seen', 'SEEN HOT'],
    ['rock', 'ROCK AHEAD'],
    ['heat', 'TOO HOT'],
  ];
  M.forEach(([k, name], i) => {
    const a = lamp[k],
      X = L0 + (i % 2) * 0.11,
      Y = y - h / 2 + 0.073 - ((i / 2) | 0) * 0.0255,
      blink = a && (clock * 4) % 1 < 0.7;
    box(P, X + 0.05, Y, 0.1, 0.02, a ? RED : DIM, a ? 1 : 0.35, a ? 0.0016 : 0.0008);
    if (blink) line(P, X + 0.002, Y, X + 0.098, Y, RED, 0.45, 0.017);
    text.write(P, name, X + 0.05, Y + 0.0065, 0.013, a ? HOT : DIM, a ? 1 : 0.6, 0.5);
  });
}
// a line across a screen, cut off at its edges
function glassLine(s, a, b, c, al, wd) {
  let t0 = 0,
    t1 = 1;
  for (const i of [0, 1])
    for (const m of [-1, 1]) {
      const p = m * (b[i] - a[i]),
        q = (i ? s.h : s.w) / 2 - 0.004 - m * a[i];
      if (Math.abs(p) < 1e-9) {
        if (q < 0) return;
      } else if (p > 0) t1 = Math.min(t1, q / p);
      else t0 = Math.max(t0, q / p);
    }
  if (t0 < t1)
    line(
      s.P,
      s.x + a[0] + (b[0] - a[0]) * t0,
      s.y + a[1] + (b[1] - a[1]) * t0,
      s.x + a[0] + (b[0] - a[0]) * t1,
      s.y + a[1] + (b[1] - a[1]) * t1,
      c,
      al,
      wd,
    );
}
// where something outside lands on the camera's screen
const PV = new T.Vector3();
function seenAt(d) {
  PV.set(...d).applyMatrix4(eyeCam.matrixWorldInverse);
  if (PV.z > -0.3) return null;
  PV.applyMatrix4(eyeCam.projectionMatrix);
  return [(PV.x * EYE.w) / 2, (PV.y * EYE.h) / 2];
}
function drawEye() {
  const { P, x, y, w, h } = EYE,
    s = S.w.s,
    V = L3(s.v);
  const k = S.track ? HOT : INK;
  for (const [a, b] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ])
    line(P, x + a * 0.006, y + b * 0.006, x + a * 0.016, y + b * 0.016, k, 0.9, 0.001);
  // where you are really going: a ring with three ticks. Where the nose points: a small v
  const inn = (q) => q && Math.abs(q[0]) < w / 2 - 0.016 && Math.abs(q[1]) < h / 2 - 0.016;
  if (V > 0.15) {
    const q = seenAt(s.v);
    if (inn(q)) {
      disc(P, x + q[0], y + q[1], 0.0065, lamp.rock ? RED : HOT, 1, 0.0015, 18);
      for (const [a, b] of [
        [1, 0],
        [-1, 0],
        [0, 1],
      ])
        line(
          P,
          x + q[0] + a * 0.0065,
          y + q[1] + b * 0.0065,
          x + q[0] + a * 0.012,
          y + q[1] + b * 0.012,
          lamp.rock ? RED : HOT,
          1,
          0.0014,
        );
    }
  }
  const n = seenAt(s.nose ?? [0, 0, -1]);
  if (inn(n)) for (const m of [-1, 1]) line(P, x + n[0] + m * 0.009, y + n[1] + 0.007, x + n[0], y + n[1], INK, 1, 0.0014);
  // the way into the hole, as a run of hoops
  const H = S.hole;
  if (H) {
    const side = [-H.ax[2], 0, H.ax[0]],
      c = S.burned ? RED : GREEN;
    for (const d of [0, 40, 90, 150, 220]) {
      let was = null;
      for (let i = 0; i <= 24; i++) {
        const a = (i / 24) * TAU,
          q = seenAt(sub(mad(mad(mad(H.p, H.ax, d), side, Math.cos(a) * HOLE.mouth), [0, 1, 0], Math.sin(a) * HOLE.mouth), s.p));
        if (q && was) glassLine(EYE, was, q, c, d ? 0.55 - d * 0.0015 : 1, d ? 0.0009 : 0.002);
        was = q;
      }
    }
  }
  // off the edge: an arrow says which way to turn
  const look = S.fix ? sub(S.fix.p, s.p) : S.w.job.state === 'find' ? S.lines.findLast((l) => l.kind === 'cargo')?.u : null;
  if (look && !S.track && !inn(seenAt(look))) {
    PV.set(...look)
      .normalize()
      .transformDirection(eyeCam.matrixWorldInverse);
    const m = Math.hypot(PV.x, PV.y) || 1,
      a = [PV.x / m, PV.y / m],
      e = Math.min((w / 2 - 0.018) / Math.abs(a[0] || 1e-6), (h / 2 - 0.026) / Math.abs(a[1] || 1e-6)),
      X = x + a[0] * e,
      Y = y + a[1] * e;
    for (const g of [-1, 1])
      line(
        P,
        X,
        Y,
        X - a[0] * 0.014 - a[1] * g * 0.011,
        Y - a[1] * 0.014 + a[0] * g * 0.011,
        GREEN,
        0.6 + 0.4 * Math.sin(clock * 6),
        0.0026,
      );
  }
  if (S.fix && !S.fix.drop) {
    const q = seenAt(sub(S.fix.p, s.p));
    if (inn(q))
      for (const [a, b] of [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ])
        line(P, x + q[0] + a * 0.011, y + q[1], x + q[0], y + q[1] + b * 0.011, GREEN, 0.9, 0.0013);
  }
  if (S.track) {
    const d = L3(sub(S.track.o.p, s.p)),
      tp = S.track.kind === 'torpedo',
      near = d < GUNS.reach,
      ready = near && S.armed && S.aim > 0.6;
    // the lead settling: the ring closes in
    disc(P, x, y, 0.052 - 0.034 * S.aim, ready ? GREEN : tp ? RED : HOT, 1, 0.0016, 32);
    text.write(P, Math.round(d / 4) + ' KM', x, y - 0.054, 0.016, HOT, 1, 0.5);
    text.write(
      P,
      !S.armed ? 'GUN OFF' : !near ? 'TOO FAR' : S.push > 0.2 ? 'ENGINE SHAKES IT' : ready ? 'FIRE' : 'SETTLING',
      x,
      y + 0.072,
      0.017,
      ready ? GREEN : RED,
      1,
      0.5,
    );
    if (S.track.o.dazed > S.w.time) text.write(P, 'IT IS DEAF', x, y - 0.072, 0.016, GREEN, 1, 0.5);
  }
  const name = S.track ? 'TRACK' : S.view === 'ear' ? 'EAR' : S.view === 'nose' ? 'NOSE' : 'DRIFT';
  text.write(
    P,
    name + ' ' + three(S.eye[0]) + '° ' + sign(S.eye[1]) + '°',
    x - w / 2 + 0.01,
    y + h / 2 - 0.008,
    0.0155,
    INK,
    0.95,
  );
  if (S.zoom) text.write(P, 'ZOOM', x + w / 2 - 0.01, y + h / 2 - 0.008, 0.0155, HOT, 0.95, 1);
}
// the ball: every direction there is, seen from where you sit. The middle is where the nose points
function drawBall() {
  const { P, x, y, w, h } = NAV,
    s = S.w.s,
    R0 = 0.098,
    cy = y + 0.002,
    n = s.nose ?? [0, 0, -1],
    V = L3(s.v),
    rl = Math.hypot(n[0], n[2]) || 1,
    r = [-n[2] / rl, 0, n[0] / rl],
    u = [r[1] * n[2] - r[2] * n[1], r[2] * n[0] - r[0] * n[2], r[0] * n[1] - r[1] * n[0]],
    to = (d) => [dot3(d, r), dot3(d, u), dot3(d, n)],
    at = (q) => P.at(x + q[0] * R0, cy + q[1] * R0, 0.002 + Math.max(0, q[2]) * 0.03),
    ok = live(S, 'gyro');
  const arc = (a, b, c, al, wd) => {
    const p = to(a),
      q = to(b);
    if (p[2] < 0 && q[2] < 0) return;
    ink.add(at(p), at(q), c, al * (0.25 + 0.75 * Math.max(0, p[2])), wd);
  };
  for (let b = 0; b < 360; b += 30)
    for (let e = -75; e < 75; e += 15) arc(ahead(b, e), ahead(b, e + 15), b % 90 ? DIM : INK, b % 90 ? 0.55 : 0.6, 0.0008);
  for (let e = -60; e <= 60; e += 30)
    for (let b = 0; b < 360; b += 10) arc(ahead(b, e), ahead(b + 10, e), e ? DIM : INK, e ? 0.55 : 0.95, e ? 0.0008 : 0.0014);
  for (let b = 0; b < 360; b += 30) {
    const q = to(ahead(b, 4));
    if (q[2] > 0.35) text.write(P, three(b), x + q[0] * R0, cy + q[1] * R0 + 0.013, 0.0125, INK, q[2], 0.5, 0.004 + q[2] * 0.03);
  }
  disc(P, x, cy, R0, INK, 0.9, 0.0014, 48);
  // things on the ball. Behind you, they wait at the rim
  const pip = (d, c, draw, al = 1) => {
    const L = L3(d);
    if (L < 1e-6) return;
    const q = to(mul(d, 1 / L));
    if (q[2] > 0) return draw(x + q[0] * R0, cy + q[1] * R0, 0.004 + q[2] * 0.03, c, al);
    const m = Math.hypot(q[0], q[1]) || 1,
      a = [q[0] / m, q[1] / m];
    for (const g of [-1, 1])
      line(
        P,
        x + a[0] * R0 * 1.12,
        cy + a[1] * R0 * 1.12,
        x + (a[0] * 1.02 + a[1] * g * 0.05) * R0,
        cy + (a[1] * 1.02 - a[0] * g * 0.05) * R0,
        c,
        al * 0.9,
        0.0018,
      );
  };
  const ring = (X, Y, z, c, al) => {
      disc(P, X, Y, 0.0085, c, al, 0.0019, 18, z);
      for (const [a, b] of [
        [1, 0],
        [-1, 0],
        [0, 1],
      ])
        line(P, X + a * 0.0085, Y + b * 0.0085, X + a * 0.015, Y + b * 0.015, c, al, 0.0017, z);
    },
    cross = (X, Y, z, c, al) => {
      disc(P, X, Y, 0.0085, c, al, 0.0019, 18, z);
      for (const m of [-1, 1]) line(P, X - 0.006, Y - 0.006 * m, X + 0.006, Y + 0.006 * m, c, al, 0.0017, z);
    },
    gem = (X, Y, z, c, al) => {
      const g = 0.0105;
      for (const [a, b] of [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ])
        line(P, X + a * g, Y, X, Y + b * g, c, al, 0.0022, z);
    };
  pip(ahead(S.order, S.pitch), INK, (X, Y, z, c, al) => box(P, X, Y, 0.012, 0.012, c, al, 0.0012, z), 0.7);
  if (S.fix) pip(sub(S.fix.p, s.p), GREEN, gem);
  else if (S.w.job.state === 'find') for (const l of S.lines) if (l.kind === 'cargo') pip(l.u, GREEN, gem, 0.45);
  for (const c of S.contacts) if (S.time - c.at < 30) pip(sub(c.p, s.p), RED, gem, 0.8);
  if (S.track?.kind === 'torpedo') pip(sub(S.track.o.p, s.p), RED, gem, (clock * 5) % 1 < 0.7 ? 1 : 0.2);
  if (V > 0.15) {
    pip(s.v, HOT, ring);
    if (!S.assist) pip(mul(s.v, -1), HOT, cross, 0.85);
  }
  // the nose
  for (const m of [-1, 1]) {
    line(P, x + m * 0.026, cy, x + m * 0.011, cy, ok ? HOT : RED, 1, 0.0024, 0.036);
    line(P, x + m * 0.011, cy, x + m * 0.0055, cy - 0.0055, ok ? HOT : RED, 1, 0.0024, 0.036);
  }
  const T0 = y + h / 2 - 0.008,
    B0 = y - h / 2 + 0.023,
    l = x - w / 2 + 0.009,
    rr = x + w / 2 - 0.009,
    stop = ((V * V) / (2 * (S.assist ? 1.5 : PH.sa)) / 4) * (S.cargo ? 1.4 : 1),
    rng = S.fix ? L3(sub(S.fix.p, s.p)) / 4 : null;
  text.write(P, (V * 0.6).toFixed(1), l, T0, 0.024, HOT, 1);
  text.write(P, 'KM/S', l, T0 - 0.024, 0.0135, INK, 0.9);
  text.write(P, three(S.course), rr, T0, 0.024, ok ? HOT : RED, 1, 1);
  text.write(P, 'NOSE', rr, T0 - 0.024, 0.0135, INK, 0.9, 1);
  text.write(
    P,
    stop.toFixed(stop < 10 ? 1 : 0) + ' KM',
    l,
    B0 + 0.004,
    0.0185,
    rng !== null && stop > rng * 0.75 && V > 0.6 ? RED : HOT,
    1,
  );
  text.write(P, 'TO STOP', l, B0 + 0.019, 0.0135, INK, 0.9);
  if (rng !== null) {
    text.write(P, rng.toFixed(rng < 10 ? 1 : 0) + ' KM', rr, B0 + 0.004, 0.0185, GREEN, 1, 1);
    text.write(P, 'TO GO', rr, B0 + 0.019, 0.0135, INK, 0.9, 1);
  }
}
function drawSides() {
  const bar = (i, name, v, c) => {
    const { P, x, y, w, h } = BARS,
      X = x - w / 2 + 0.062,
      Y = y + h / 2 - 0.02 - i * 0.03,
      W = w - 0.074;
    text.write(P, name, x - w / 2 + 0.008, Y + 0.0075, 0.015, c, 0.95);
    box(P, X + W / 2, Y, W, 0.013, c, 0.5);
    for (let k = 0; k < 24; k++)
      if (k / 24 < v)
        line(P, X + 0.003 + (k / 24) * (W - 0.004), Y - 0.0045, X + 0.003 + (k / 24) * (W - 0.004), Y + 0.0045, c, 1, 0.003);
  };
  if (volts() || S.battery) {
    bar(0, 'HULL', S.hull, S.hull < 0.45 ? RED : INK);
    bar(1, 'HEAT', S.heat, S.heat > 0.75 ? RED : INK);
    bar(2, 'CELLS', S.charge, S.charge < 0.25 ? RED : INK);
  }
  if (!volts()) return;
  drawBall();
  // overhead
  text.write(O, 'RUN ' + S.run, -0.25, 0.05, 0.019, INK, 1);
  text.write(O, S.cash + ' PAID', -0.25, 0.016, 0.019, HOT, 1);
  text.write(O, 'SINKS ' + S.sinks, 0.25, 0.05, 0.016, S.sinks ? INK : RED, 1, 1);
  if (S.last && S.time - S.jobAt < 25)
    text.write(O, (S.last.clean ? 'CLEAN +' : 'SEEN +') + S.last.pay, 0.25, 0.016, 0.019, S.last.clean ? GREEN : RED, 1, 1);
  if (S.cargo) text.write(O, 'CARGO ABOARD', 0.25, 0.016, 0.019, GREEN, 1, 1);
}
// ---------- the plot: a shallow box of space, seen from above. North is away from you, and higher things are nearer the glass
const reach = () => RANGES[S.range],
  scale = () => PLOT.h / 2 / reach(),
  MID = -0.048;
const plotG = new T.Group();
plotG.matrixAutoUpdate = false;
plotG.matrix.copy(C.m);
room.add(plotG);
const tank = Tank(plotG, PLOT.w, PLOT.h, DEEP, MID),
  M4 = new T.Matrix4();
// you, in the middle of it
const me = (() => {
  const w = Weld(),
    g = new T.Group(),
    c = [0.75, 0.68, 0.56];
  w.put(new T.ConeGeometry(0.0034, 0.013, 6).rotateX(-Math.PI / 2), c, new T.Matrix4().makeTranslation(0, 0, -0.0055));
  w.box(null, 0, 0, 0.004, 0.0058, 0.0036, 0.0085, [0.4, 0.37, 0.33]);
  for (const m of [-1, 1]) w.box(null, m * 0.0052, 0, 0.0055, 0.004, 0.0008, 0.0055, [0.85, 0.42, 0.1]);
  w.done(g, new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x2a1c0c }));
  plotG.add(g);
  return g;
})();
const toPlot = (p) => {
  const d = sub(p, S.w.s.p),
    k = scale();
  return [d[0] * k, -d[2] * k, MID + d[1] * k];
};
// a line on the plot, cut off at the edges of the box
function plotLine(a, b, c, al = 1, w = 0.0012) {
  let t0 = 0,
    t1 = 1;
  const d = sub(b, a),
    lim = [PLOT.w / 2 - 0.004, PLOT.h / 2 - 0.004];
  for (const i of [0, 1])
    for (const m of [-1, 1]) {
      const p = m * d[i],
        q = lim[i] - m * a[i];
      if (Math.abs(p) < 1e-9) {
        if (q < 0) return;
      } else if (p > 0) t1 = Math.min(t1, q / p);
      else t0 = Math.max(t0, q / p);
    }
  if (t0 >= t1) return;
  const at = (t) => {
    const p = mad(a, d, t);
    return C.at(p[0], p[1], clamp(p[2], -DEEP + 0.004, 0.004));
  };
  ink.add(at(t0), at(t1), c, al, w);
}
const inside = (p) => Math.abs(p[0]) < PLOT.w / 2 - 0.012 && Math.abs(p[1]) < PLOT.h / 2 - 0.012;
function plotMark(p, z, c, al, wd = 0.0016) {
  const q = [
    [p[0] + z, p[1], p[2]],
    [p[0], p[1] + z, p[2]],
    [p[0] - z, p[1], p[2]],
    [p[0], p[1] - z, p[2]],
  ];
  for (let i = 0; i < 4; i++) plotLine(q[i], q[(i + 1) % 4], c, al, wd);
}
// something off the edge waits at the rim, in the right direction
const pin = (p) => {
  const f = Math.min(1, (PLOT.w / 2 - 0.016) / Math.abs(p[0] || 1e-9), (PLOT.h / 2 - 0.016) / Math.abs(p[1] || 1e-9));
  return { p: f < 1 ? [p[0] * f, p[1] * f, MID] : p, out: f < 1 };
};
const aimAt = (o, n, up = [0, 1, 0]) => {
  // a direction outside, as the tank has it: x right, y away from you, z up
  const a = new T.Vector3(n[0], -n[2], n[1]),
    b = new T.Vector3(up[0], -up[2], up[1]),
    z = a.clone().negate(),
    x = b.clone().cross(z).normalize();
  o.quaternion.setFromRotationMatrix(M4.makeBasis(x, z.clone().cross(x), z));
};
function drawPlot() {
  const up = volts();
  tank.show(up);
  me.visible = up;
  minis.forEach((m) => (m.visible = false));
  if (!up) return;
  const k = scale(),
    s = S.w.s,
    w2 = PLOT.w / 2 - 0.004,
    h2 = PLOT.h / 2 - 0.004,
    U = tank.u;
  U.on.value = live(S, 'sensors') ? 1 : 0.3;
  const sp = (reach() / 8) * k,
    md = sp * 4;
  U.grid.value.set((((s.p[0] * k) % md) + md) % md, (((-s.p[2] * k) % md) + md) % md, sp, 0);
  if (S.front !== null && S.front !== undefined && S.pingFrom) U.ping.value.set(...toPlot(S.pingFrom), S.front * k);
  else U.ping.value.w = -1;
  tank.start();
  for (const r of S.w.rocks) {
    if (!r.known) continue;
    const p = toPlot(r.p),
      z = r.r * k * Math.min(1, (S.time - r.known) * 3);
    if (Math.abs(p[0]) - z > w2 || Math.abs(p[1]) - z > h2 || p[2] + z < -DEEP || p[2] - z > 0 || z < 0.0007) continue;
    tank.rock(p, z, r.q, 0.8 * Math.exp(-(S.time - r.known) / 1.2));
  }
  tank.end();
  me.position.set(0, 0, MID);
  aimAt(me, s.nose ?? [0, 0, -1]);
  // distance rings at your own level, and the compass round the rim
  for (const f of [0.5, 1])
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * TAU,
        b = ((i + 0.45) / 60) * TAU,
        q = h2 * f;
      plotLine([Math.sin(a) * q, Math.cos(a) * q, MID], [Math.sin(b) * q, Math.cos(b) * q, MID], INK, 0.32, 0.0007);
    }
  for (let b = 0; b < 360; b += 10) {
    const a = ahead(b),
      g = b % 30 ? 0.978 : 0.95;
    plotLine([a[0] * h2 * g, -a[2] * h2 * g, MID], [a[0] * h2, -a[2] * h2, MID], INK, b % 30 ? 0.4 : 0.9, 0.001);
  }
  // corners of the box, top to bottom
  for (const a of [-1, 1])
    for (const b of [-1, 1]) ink.add(C.at(a * w2, b * h2, -0.002), C.at(a * w2, b * h2, -DEEP + 0.003), INK, 0.25, 0.0008);
  text.write(C, 'N', 0, h2 - 0.003, 0.017, INK, 0.9, 0.5, 0.004);
  text.write(C, reach() / 4 + ' KM', w2 - 0.006, -h2 + 0.021, 0.017, INK, 0.95, 1, 0.004);
  // bearings
  for (const l of S.lines) {
    const a = toPlot(l.p),
      b = toPlot(mad(l.p, l.u, 700)),
      f = l.life > 1e6 ? 0.75 : 1 - (S.time - l.at) / l.life;
    plotLine(a, b, l.kind === 'cargo' ? GREEN : l.kind === 'hunter' ? RED : INK, f, 0.0013);
  }
  // a torpedo is not on here at all until the camera has hold of it
  if (S.track?.kind === 'torpedo') {
    const q = pin(toPlot(S.track.o.p));
    plotMark(q.p, 0.006, RED, 1, 0.002);
    plotLine([0, 0, MID], q.p, RED, 0.7);
  }
  if (S.lure) plotMark(toPlot(S.lure.p), 0.004 + 0.003 * ((clock * 1.4) % 1), INK, 0.9, 0.0012);
  // hunters, where you last had them
  S.contacts.forEach((c, ci) => {
    const age = S.time - c.at,
      q = pin(toPlot(c.p)),
      al = Math.max(0.25, 1 - age / 90);
    const m = minis[ci];
    if (m && !q.out) {
      m.visible = true;
      m.position.set(...q.p);
      aimAt(m, L3(c.v) > 0.1 ? mul(c.v, 1 / L3(c.v)) : [0, 0, -1]);
      m.children[0].material.emissive.setRGB(0.9 * al, 0.07 * al, 0.04 * al);
    } else plotMark(q.p, 0.0075, RED, al, 0.002);
    if (!q.out) {
      plotLine(q.p, toPlot(mad(c.p, c.v, 10)), RED, al * 0.7);
      // a post down to your own level, so you can see how far above or below it was
      plotLine(q.p, [q.p[0], q.p[1], MID], RED, al * 0.6, 0.0008);
      if (age > 2) text.write(C, Math.round(age) + 'S', q.p[0] + 0.011, q.p[1] + 0.008, 0.015, RED, al, 0, 0.005);
    }
  });
  if (S.fix) {
    const q = pin(toPlot(S.fix.p)),
      pulse = 0.55 + 0.45 * Math.sin(clock * 5);
    plotMark(q.p, 0.009, GREEN, pulse, 0.0022);
    if (!S.fix.sure) plotMark(q.p, 0.014, GREEN, 0.4);
    if (!q.out) plotLine(q.p, [q.p[0], q.p[1], MID], GREEN, 0.6, 0.0008);
  }
  // the hole: the way in, how far its watchers see, and the mouth
  const H = S.hole;
  if (H) {
    const c = S.burned ? RED : GREEN,
      o = toPlot(H.p);
    for (let d = 16; d < HOLE.lane; d += 12) plotLine(toPlot(mad(H.p, H.ax, d)), toPlot(mad(H.p, H.ax, d + 7)), c, 0.9, 0.0016);
    const R0 = HOLE.watch * k;
    for (let i = 0; i < 72; i += 2) {
      const a = (i / 72) * TAU,
        b = ((i + 1) / 72) * TAU;
      plotLine(
        [o[0] + Math.sin(a) * R0, o[1] + Math.cos(a) * R0, o[2]],
        [o[0] + Math.sin(b) * R0, o[1] + Math.cos(b) * R0, o[2]],
        c,
        0.55,
        0.001,
      );
    }
  }
  // the way you are really going, a tick for every ten seconds. It stops at the rock you would hit
  const v = s.v,
    V = L3(v);
  if (V > 0.1) {
    const end = S.close ? Math.min(60 * 2.4, S.close.eta) : 60 * 2.4,
      pt = (t) => toPlot(mad(s.p, v, t)),
      c = S.close && S.close.k.known ? RED : HOT;
    plotLine([0, 0, MID], pt(S.close?.k.known ? end : 144), c, 0.9, 0.0014);
    for (let t = 24; t <= 144; t += 24) {
      if (S.close?.k.known && t > end) break;
      const q = pt(t),
        a = [-v[2] / V, -v[0] / V];
      plotLine(
        [q[0] - a[0] * 0.004, q[1] - a[1] * 0.004, q[2]],
        [q[0] + a[0] * 0.004, q[1] + a[1] * 0.004, q[2]],
        c,
        0.9,
        0.0012,
      );
    }
    if (S.close?.k.known) plotMark(pt(end), 0.005, RED, (clock * 4) % 1 < 0.6 ? 1 : 0.3, 0.002);
  }
  // the engine
  if (S.push > 0.01) {
    const n = s.nose,
      L = (0.012 + 0.03 * S.push) * (0.85 + 0.3 * Math.random());
    ink.add(C.at(-n[0] * 0.009, n[2] * 0.009, MID - n[1] * 0.009), C.at(-n[0] * L, n[2] * L, MID - n[1] * L), HOT, 1, 0.0022);
  }
}
// ---------- the camera outside
const out = new T.Scene(),
  eyeCam = new T.PerspectiveCamera(44, EYE.w / EYE.h, 0.5, 600),
  shot = new T.WebGLRenderTarget(1024, Math.round((1024 * EYE.h) / EYE.w), { samples: 4 });
const stone = [0, 1, 2].map((n) => {
  const g = new T.IcosahedronGeometry(1, 2),
    p = g.attributes.position,
    b = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    let d = 1 + 0.16 * Math.sin(2.7 * x + n * 2) * Math.cos(2.3 * y + n) + 0.1 * Math.sin(4.3 * z + n + 2 * x);
    const c = [0.6, -0.7, 0.4, -0.5, 0.3, 0.8];
    for (let q = 0; q < 6; q++) {
      const a = c[q] + n,
        k = x * Math.cos(a * 5) * 0.8 + y * Math.sin(a * 3) * 0.6 + z * Math.sin(a * 5) * 0.8;
      if (k > 0.35) d = Math.min(d, 0.72 / k);
    }
    p.setXYZ(i, x * d, y * d * 0.86, z * d);
    b[i * 3 + (i % 3)] = 1;
  }
  g.setAttribute('b', new T.BufferAttribute(b, 3));
  const m = new T.InstancedMesh(
    g,
    new T.ShaderMaterial({
      uniforms: { lit: { value: 0 }, flash: { value: new T.Vector4() } },
      vertexShader:
        'attribute vec3 b;varying vec3 w,k;void main(){k=b;vec4 q=modelMatrix*instanceMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
      fragmentShader:
        'uniform float lit;uniform vec4 flash;varying vec3 w,k;void main(){vec3 n=normalize(cross(dFdx(w),dFdy(w)));float s=max(0.,dot(n,normalize(vec3(.4,.7,.35)))),d=length(w),f=exp(-d/150.),e=min(k.x,min(k.y,k.z)),a=1.-smoothstep(0.,fwidth(e)*1.3,e);float c=(.09+.42*s+lit*.5*max(0.,dot(n,-normalize(w))))*(.25+.75*f)+a*.2*f;if(flash.w>0.){vec3 q=flash.xyz-w;c+=flash.w*max(0.,dot(n,normalize(q)))/(1.+dot(q,q)*.0006);}gl_FragColor=vec4(vec3(c),1.);}',
    }),
    520,
  );
  m.frustumCulled = false;
  out.add(m);
  return m;
});
const hunterG = (() => {
  const w = Weld(),
    c = [0.5, 0.5, 0.5];
  w.box(null, 0, 0, 0, 5.2, 1.7, 1.3, c);
  w.box(null, 2.9, 0, 0, 2.1, 1.1, 0.8, c);
  w.box(null, -3, 0, 0, 1.8, 2.5, 1.9, c);
  for (const m of [-1, 1]) {
    w.box(null, -1.2, m * 1.15, 0, 2.6, 0.35, 1.5, c);
    w.box(null, 1.4, m * 0.95, 0.4, 0.6, 0.5, 0.6, c);
  }
  return w;
})();
const foeMat = new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x222222 });
{
  const sun = new T.DirectionalLight(0xffffff, 1.6);
  sun.position.set(0.4, 0.7, 0.35);
  out.add(sun, new T.AmbientLight(0xffffff, 0.25));
}
const foeProto = hunterG.done(new T.Group(), foeMat),
  minis = Array.from({ length: 4 }, () => {
    const g = new T.Group(),
      m = foeProto.clone();
    m.material = new T.MeshLambertMaterial({ color: 0x661111, emissive: 0xff2010 });
    m.rotation.y = Math.PI / 2;
    m.scale.setScalar(0.0021);
    g.add(m);
    g.visible = false;
    plotG.add(g);
    return g;
  }),
  foes = Array.from({ length: 5 }, () => {
    const g = new T.Group(),
      m = foeProto.clone(),
      fire = new T.Mesh(new T.SphereGeometry(1, 10, 8), new T.MeshBasicMaterial({ color: 0xffffff }));
    g.visible = false;
    g.add(m, fire);
    out.add(g);
    return { g, m, fire };
  }),
  nukes = Array.from({ length: 3 }, () => {
    const m = new T.Mesh(new T.SphereGeometry(1, 10, 8), new T.MeshBasicMaterial({ color: 0xffffff }));
    out.add(m);
    return m;
  }),
  crate = new T.Mesh(new T.BoxGeometry(1.5, 1, 1), new T.MeshLambertMaterial({ color: 0xaaaaaa })),
  blink = new T.Mesh(new T.SphereGeometry(1, 8, 6), new T.MeshBasicMaterial({ color: 0xffffff })),
  bang = new T.Mesh(
    new T.SphereGeometry(1, 24, 16),
    new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: T.AdditiveBlending, depthWrite: false }),
  ),
  shotsG = Lines(700, out);
out.add(crate, blink, bang);
const screen = new T.Mesh(
  new T.PlaneGeometry(EYE.w - 0.002, EYE.h - 0.002),
  new T.ShaderMaterial({
    uniforms: { t: { value: shot.texture }, k: { value: 0 }, on: { value: 0 }, bad: { value: 0 } },
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      'uniform sampler2D t;uniform float k,on,bad;varying vec2 v;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+k*7.)*43758.5453);}void main(){vec2 u=v;float r=floor(v.y*340.);u.x+=(h(vec2(r,1.))-.5)*(.003+.12*bad*step(.6,h(vec2(floor(v.y*14.),3.))));float c=texture2D(t,u).r;c+=(h(floor(v*vec2(620.,460.)))-.5)*(.05+.5*bad);c*=.88+.12*sin(v.y*340.*6.2832);vec2 e=abs(v-.5)*2.;c*=1.-.35*dot(e*e,e*e)*.5;c=max(c,0.);gl_FragColor=vec4(mix(vec3(1.,.62,.24)*c,vec3(1.,.95,.86)*c,smoothstep(.55,1.2,c))*on+vec3(.012,.009,.006),1.);}',
  }),
);
screen.position.set(...EYE.P.at(EYE.x, EYE.y, 0.0005));
screen.quaternion.copy(EYE.P.q);
room.add(screen);
let shotAt = 0;
const dust = [];
const eu = new T.Euler(),
  Q1 = new T.Quaternion(),
  V1 = new T.Vector3(),
  V2 = new T.Vector3();
function film() {
  screen.material.uniforms.on.value = volts() ? 1 : 0;
  screen.material.uniforms.k.value = (clock * 13) % 10;
  screen.material.uniforms.bad.value = Math.max(0, 1 - (S.time - (S.jolt?.at ?? -9)) / 0.5) * 0.8;
  if (!volts() || clock - shotAt < 1 / 24) return;
  shotAt = clock;
  const { w } = S,
    s = w.s.p,
    u = ahead(S.eye[0], S.eye[1]),
    fov = S.zoom ? 12 : 44;
  eyeCam.position.set(0, 0, 0);
  eyeCam.up.set(0, 1, 0);
  eyeCam.lookAt(...u);
  eyeCam.fov += (fov - eyeCam.fov) * 0.3;
  eyeCam.updateProjectionMatrix();
  eyeCam.updateMatrixWorld();
  const n = [0, 0, 0],
    lit = Math.exp(-Math.max(0, S.time - S.pingAt) / 3) * (S.time - S.pingAt < 12 ? 1 : 0);
  for (const r of w.rocks) {
    const d = sub(r.p, s),
      D = L3(d);
    if (D - r.r > 300 || (D > r.r * 2 && (d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) / D < 0.75 - r.r / D) || r.r < D * 0.006)
      continue;
    const i = Math.floor(r.q[0] * 97) % 3;
    if (n[i] >= 520) continue;
    Q1.setFromEuler(eu.set(r.q[1], r.q[2], r.q[3]));
    stone[i].setMatrixAt(n[i]++, M4.compose(V1.set(...d), Q1, V2.set(r.r, r.r, r.r)));
  }
  foes.forEach((f, i) => {
    const o = w.foes[i];
    f.g.visible = !!o;
    if (!o) return;
    const d = sub(o.p, s),
      D = L3(d),
      nn = o.nose,
      up = o.up ?? [0, 1, 0];
    V1.set(...nn);
    V2.set(...up);
    const x = V1.clone(),
      z = x.clone().cross(V2).normalize(),
      y = z.clone().cross(x);
    f.g.quaternion.setFromRotationMatrix(M4.makeBasis(x, y, z));
    f.g.position.set(...d);
    const h = Math.min(1, (o.sig || 0) * 1.6);
    f.fire.visible = h > 0.03;
    f.fire.position.set(-4.2, 0, 0);
    f.fire.scale.setScalar((0.3 + 1.3 * h) * (0.9 + 0.2 * Math.random()) * Math.max(1, D / 90));
  });
  nukes.forEach((m, i) => {
    const t = w.fish[i];
    m.visible = !!t;
    if (!t) return;
    const d = sub(t.p, s);
    m.position.set(...d);
    m.scale.setScalar(0.25 + L3(d) * 0.006 * (0.8 + 0.4 * Math.random()));
  });
  const j = w.job;
  crate.visible = j.state === 'find';
  if (crate.visible) crate.position.set(...sub(j.box.p, s));
  blink.visible = crate.visible && clock % 1.6 < 0.22;
  if (blink.visible) {
    blink.position.copy(crate.position);
    blink.position.y += 0.8;
    blink.scale.setScalar(0.15 + crate.position.length() * 0.004);
  }
  const cl = w.clouds?.at(-1),
    age = cl ? w.time - cl.at : 99;
  bang.visible = age < 14;
  if (bang.visible) {
    bang.position.set(...sub(cl.p, s));
    bang.scale.setScalar(cl.r > 30 ? 16 + age * 2.4 : Math.max(1, haze(w, cl) * 0.8));
    bang.material.opacity = cl.r > 30 ? Math.exp(-age / 3.2) : 0.12;
  }
  for (const m of stone) {
    const i = stone.indexOf(m);
    m.count = n[i];
    m.instanceMatrix.needsUpdate = true;
    m.material.uniforms.lit.value = lit;
    if (bang.visible && cl.r > 30) m.material.uniforms.flash.value.set(...bang.position.toArray(), 3 * Math.exp(-age / 1.4));
    else m.material.uniforms.flash.value.w = 0;
  }
  shotsG.start();
  // dust going past, so the camera shows how fast you are moving
  if (!dust.length) for (let i = 0; i < 160; i++) dust.push([Math.random() * 50, Math.random() * 50, Math.random() * 50]);
  for (const q of dust) {
    const p = q.map((x, i) => ((((x - s[i]) % 50) + 50) % 50) - 25),
      D = L3(p);
    if (D > 2 && D < 25) shotsG.add(p, mad(p, w.s.v, -0.06), [1, 1, 1], 0.35 * (1 - D / 25), 0.018);
  }
  for (const b of w.rounds || []) {
    const p = sub(b.p, s);
    shotsG.add(mad(p, b.v, -0.09), p, [1, 1, 1], 1, 0.1);
  }
  if (S.shooting)
    for (let i = 0; i < 7; i++) {
      const t = Math.random() * 120,
        q = [0, 1, 2].map((i) => u[i] + (Math.random() - 0.5) * 0.02);
      shotsG.add(mad([0, -0.6, 0], q, t), mad([0, -0.6, 0], q, t + 5), [1, 1, 1], 1, 0.08);
    }
  shotsG.end();
  const was = ren.getRenderTarget(),
    xr = ren.xr.enabled;
  ren.xr.enabled = false;
  ren.setRenderTarget(shot);
  ren.setClearColor(0x030303);
  ren.clear();
  ren.render(out, eyeCam);
  ren.setRenderTarget(was);
  ren.setClearColor(0x020203);
  ren.xr.enabled = xr;
}
// ---------- hands. Touch a thing, or point at it, and pull the trigger
const ptr = [0, 1].map((i) => {
  const c = ren.xr.getController(i);
  scene.add(c);
  const o = { i, c, src: null, on: false, hot: null, grab: null, p: null, d: null, q: new T.Quaternion() };
  c.addEventListener('connected', (e) => (o.src = e.data));
  c.addEventListener('disconnected', () => ((o.src = null), release(o)));
  c.addEventListener('selectstart', () => {
    snd.start();
    press(o);
  });
  c.addEventListener('selectend', () => release(o));
  const tip = new T.Group(),
    w = Weld();
  w.tube(null, 0, 0, -0.035, 0.0055, 0.07, [0.16, 0.16, 0.165], 12, 0.0035);
  w.put(new T.SphereGeometry(0.0045, 10, 8), [0.9, 0.55, 0.15], new T.Matrix4().makeTranslation(0, 0, -0.072));
  w.done(tip, new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x1a1008 }));
  c.add(tip);
  return o;
});
const mouse = { i: 2, src: 'mouse', on: false, hot: null, grab: null, p: null, d: null, roll: 0, x: 0, y: 0 };
const buzz = (o, a, ms) => {
  try {
    o?.src?.gamepad?.hapticActuators?.[0]?.pulse(a, ms);
  } catch {}
};
// where this hand meets a surface: straight down if it is touching, along its line if it is not
function meet(o, P) {
  const a = P.to(o.p),
    tip = P.to(mad(o.p, o.d, 0.072));
  if (o.i < 2 && tip[2] < 0.045 && tip[2] > -0.06) return { x: tip[0], y: tip[1], t: 0 };
  const b = P.to(mad(o.p, o.d, 1)),
    dz = b[2] - a[2];
  if (dz > -0.05) return null;
  const t = -(a[2] - 0.008) / dz;
  return t > 0 && t < 2.2 ? { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, t } : null;
}
function aim(o) {
  o.hot = o.at = null;
  if (!o.p) return;
  let best = null;
  const seen = new Map();
  for (const c of Object.values(ctl)) {
    if (!seen.has(c.P)) seen.set(c.P, meet(o, c.P));
    const m = seen.get(c.P);
    if (!m) continue;
    const dx = Math.abs(m.x - c.x),
      dy = Math.abs(m.y - c.y);
    let d;
    if (c.kind === 'glass') {
      if (dx > c.hw || dy > c.hh) continue;
      d = 0.9;
    } else if (c.kind === 'lever') {
      if (dx > 0.034 || dy > c.h) continue;
      d = dx / 0.034;
    } else {
      d = Math.hypot(dx, dy) / c.r;
      if (d > 1) continue;
    }
    const score = d * 0.5 + m.t;
    if (!best || score < best.score) best = { c, m, score };
  }
  if (best) {
    o.at = best.m;
    if (o.was !== best.c && !o.grab) buzz(o, 0.12, 8);
    o.hot = best.c;
  }
  o.was = o.hot;
}
function press(o) {
  o.on = true;
  const c = o.hot;
  if (!c) return;
  o.grab = c;
  const m = meet(o, c.P);
  o.last = { x: m?.x, y: m?.y, q: o.q?.clone?.() };
  const said = c.down?.(c, m?.x, m?.y);
  buzz(o, 0.7, 28);
  snd.play(said ?? { toggle: 'clack', button: 'click', knob: 'notch', lever: 'notch' }[c.kind]);
}
function release(o) {
  o.on = false;
  o.grab?.up?.(o.grab);
  o.grab = null;
}
function hold(o) {
  const c = o.grab;
  if (c?.kind === 'stick') {
    // how far your hand has turned, and moved, since you took hold
    const t = [Math.atan2(o.d[0], -o.d[2]), Math.asin(clamp(o.d[1], -1, 1))];
    c.from ??= { t, p: [...o.p] };
    const f = (turn, move) => {
      const v = turn / (22 * DEG) + move / 0.11,
        a = Math.abs(v);
      return a < 0.08 ? 0 : Math.sign(v) * Math.min(1, (a - 0.08) / 0.92);
    };
    act(S, 'stick', [
      f(Math.atan2(Math.sin(t[0] - c.from.t[0]), Math.cos(t[0] - c.from.t[0])), o.p[0] - c.from.p[0]),
      f(t[1] - c.from.t[1], o.p[1] - c.from.p[1]),
    ]);
    return;
  }
  if (!c?.drag) return;
  const m = meet(o, c.P),
    L0 = o.last,
    g = {
      dx: m && L0.x !== undefined ? m.x - L0.x : 0,
      dy: m && L0.y !== undefined ? m.y - L0.y : 0,
      y: m ? m.y : null,
      roll: 0,
    };
  // the twist of the wrist, about the way the hand points
  if (o.i < 2 && L0.q) {
    const r = o.q.clone().multiply(L0.q.clone().invert());
    if (r.w < 0) r.set(-r.x, -r.y, -r.z, -r.w);
    g.roll = 2 * Math.atan2(r.x * o.d[0] + r.y * o.d[1] + r.z * o.d[2], r.w);
    if (c.kind === 'knob') g.dx *= 0.35;
  }
  const said = c.drag(c, g);
  if (said) {
    snd.play(said);
    buzz(o, said === 'clack' ? 0.8 : 0.25, said === 'clack' ? 30 : 10);
  }
  o.last = { x: m?.x ?? L0.x, y: m?.y ?? L0.y, q: o.q?.clone?.() };
}
const inv = new T.Matrix4(),
  rq = new T.Quaternion();
function hands(dt) {
  inv.copy(room.matrixWorld).invert();
  rq.copy(room.quaternion).invert();
  for (const o of ptr) {
    o.p = null;
    if (!o.src || !o.c.visible || !ren.xr.isPresenting) continue;
    V1.setFromMatrixPosition(o.c.matrixWorld).applyMatrix4(inv);
    o.p = V1.toArray();
    o.c.getWorldQuaternion(o.q).premultiply(rq);
    o.d = V1.set(0, 0, -1).applyQuaternion(o.q).toArray();
    const b = o.src.gamepad?.buttons?.[4]?.pressed;
    if (b && !o.re) recentre();
    o.re = b;
  }
  if (!ren.xr.isPresenting) {
    V1.set(mouse.x, mouse.y, 0.5).unproject(cam).sub(cam.position).normalize();
    mouse.p = cam.position.toArray();
    mouse.d = V1.toArray();
  } else mouse.p = null;
  for (const o of [...ptr, mouse]) {
    if (!o.grab) aim(o);
    else if (o.p) hold(o);
    // the line from your hand, and the spot it lands on
    if (!o.p || o.i === 2) continue;
    const c = o.grab || o.hot,
      m = c ? meet(o, c.P) : null,
      a = mad(o.p, o.d, 0.075);
    if (m && m.t) {
      const e = c.P.at(m.x, m.y, 0.009);
      ink.add(a, e, INK, 0.35, 0.0008);
      disc(c.P, m.x, m.y, 0.004, HOT, 1, 0.0016, 10, 0.03);
    } else if (!m) ink.add(a, mad(o.p, o.d, 0.3), INK, 0.12, 0.0008);
  }
}
let placed = false,
  enterAt = 0;
function recentre() {
  const p = new T.Vector3(),
    d = new T.Vector3();
  cam.getWorldPosition(p);
  cam.getWorldDirection(d);
  room.position.copy(p);
  room.rotation.set(0, Math.atan2(-d.x, -d.z), 0);
  room.updateMatrixWorld(true);
}
// ---------- round a control: a ring if it is under your hand, and a slow beat if it is the next thing to do
function rings(o) {
  for (const p of [...ptr, mouse]) {
    const c = p.grab || p.hot;
    if (c && c.kind !== 'glass') halo(c, HOT, 0.8, 0);
  }
  for (const k of o.use) {
    const c = ctl[k];
    if (!c) continue;
    if (c.lid && !c.open) halo(c, GREEN, 0.5 + 0.5 * Math.sin(clock * 5), 0.004);
    else halo(c, GREEN, 0.45 + 0.55 * Math.sin(clock * 5) ** 2, 0.004);
  }
}
function halo(c, col, al, g) {
  const z = 0.0045;
  if (c.kind === 'glass') box(c.P, c.x, c.y, c.hw * 2 + 0.006, c.hh * 2 + 0.006, col, al, 0.0025, 0.013);
  else if (c.kind === 'lever') box(c.P, c.x, c.y, 0.056 + g * 2, c.h * 2 + g * 2, col, al, 0.0018, z);
  else disc(c.P, c.x, c.y, c.r + g, col, al, 0.0018, 32, z);
}
// ---------- the loop
let lamp = lamps(S),
  prev = 0,
  shake = 0,
  flick = 1;
// engraving does not change, so it is written once
function engrave() {
  plain.start();
  for (const [P, t, x, y, h, c, al] of tags) if (t) plain.write(P, t, x, y, h, c, 0.92, al, 0.001);
  plain.end();
}
function frame(now) {
  const dt = Math.min(0.05, (now - prev) / 1000 || 0);
  prev = now;
  clock += dt;
  if (ren.xr.isPresenting && !placed && ren.xr.getCamera().cameras.length && clock - enterAt > 0.3) {
    recentre();
    placed = true;
  }
  tick(S, dt);
  lamp = S.over ? {} : lamps(S);
  for (const x of S.ev.splice(0)) {
    if (x === 'zip' && clock < (frame.zip || 0)) continue;
    if (x === 'zip') frame.zip = clock + 0.04;
    if (x === 'foeping') {
      for (const e of S.w.foes) {
        if (!live(S, 'sensors') || e.told === e.pinged) continue;
        e.told = e.pinged;
        const r = L3(sub(e.p, S.w.s.p));
        snd.beep(
          690,
          1.5,
          clamp(0.45 * (1 - r / 620), 0.02, 0.4),
          'sine',
          665,
          Math.sin(turnTo(S.course, bearing(sub(e.p, S.w.s.p))) * DEG),
        );
      }
      continue;
    }
    snd.play(x);
    if (['ding', 'bump', 'burst', 'trip', 'eject', 'lost', 'boost'].includes(x)) {
      shake = Math.max(shake, { ding: 0.35, bump: 0.8, burst: 0.7, trip: 0.5, boost: 0.6 }[x] ?? 1);
      for (const o of ptr) buzz(o, Math.min(1, 0.3 + shake), 60 + shake * 160);
    }
    if (x === 'lost') bulb.hit = clock;
  }

  const o = orders(S);
  ink.start();
  text.start();
  for (const c of Object.values(ctl)) c.pose?.(c, dt);
  hands(dt);
  if (S.battery && volts()) {
    drawWater();
    drawEye();
  }
  drawOrders(o);
  drawSides();
  drawKeys();
  drawPlot();
  rings(o);
  for (const k of SYSTEMS) if (S.trip[k] && (clock * 5) % 1 < 0.6) halo(ctl[k], RED, 1, 0.002);
  for (const c of Object.values(ctl))
    if (c.tapped && clock - c.tapped[2] < 0.3)
      disc(
        c.P,
        c.tapped[0],
        c.tapped[1],
        0.006 + (clock - c.tapped[2]) * 0.06,
        HOT,
        1 - (clock - c.tapped[2]) / 0.3,
        0.0014,
        20,
        0.012,
      );
  ink.end();
  text.end();
  // light: warm when the power is good, red when you run silent, and it dips when you are hit
  const p = volts() ? (S.spool > 0.9 ? 1 : 0.45 + 0.3 * S.spool) : 0;
  flick += ((shake > 0.25 && Math.random() < 0.5 ? 0.25 : 1) - flick) * Math.min(1, dt * 30);
  shake *= Math.exp(-dt * 4);
  const quiet = S.silent,
    threat = p && (lamp.torpedo ? 3 : lamp.fixed ? 2 : lamp.echo ? 1 : 0);
  bulb.color.setRGB(0.62, 0.78, 1);
  bulb.intensity = p * flick * (quiet ? 0.22 : 1.5);
  sky.intensity = (0.22 + 0.5 * p * (quiet ? 0.2 : 1)) * (0.5 + 0.5 * flick);
  // the strips: amber when all is well, nearly out when silent, red when something has you
  for (const s of strips) {
    const beat = threat > 1 ? 0.55 + 0.45 * Math.sin(clock * (threat > 2 ? 11 : 5)) : 1,
      k = 1 - Math.exp(-dt * 9);
    s.v += ((threat ? 1.5 * beat : p * (quiet ? 0.05 : 0.55)) - s.v) * k;
    const [a, b, c] = threat ? [1, 0.07, 0.05] : quiet ? [0.25, 0.4, 1] : [1, 0.52, 0.17];
    s.c.r += (a - s.c.r) * k;
    s.c.g += (b - s.c.g) * k;
    s.c.b += (c - s.c.b) * k;
    s.l.color.copy(s.c);
    s.l.intensity = s.v * 1.35 * flick;
    s.t.material.color.copy(s.c).multiplyScalar(0.03 + Math.min(1, s.v * 1.3) * flick);
  }
  // a knock moves the room, not your head, and only a little
  shell.position.set(0, 0, 0);
  const j = shake * 0.004;
  if (!ren.xr.isPresenting) scene.position.set((Math.random() - 0.5) * j, (Math.random() - 0.5) * j, 0);
  const T1 = S.w.fish.filter((t) => S.track?.o === t),
    eta =
      live(S, 'sensors') && T1.length
        ? Math.min(...T1.map((t) => L3(sub(t.p, S.w.s.p)) / Math.max(5, L3(sub(t.v, S.w.s.v))) / 2.4))
        : null,
    h = live(S, 'sensors') ? S.heard.filter((c) => Math.abs(turnTo(S.dish, c.b)) < 12) : null;
  snd.hum({
    spool: S.spool,
    silent: S.silent,
    pumps: live(S, 'pumps') && !S.silent,
    push: S.push,
    gun: S.shooting,
    ear: h && {
      hiss: Math.min(1, 0.2 + (S.w.s.sig || 0)),
      drive: Math.max(0, ...h.filter((c) => c.kind === 'hunter').map((c) => c.n)),
      screw: Math.max(0, ...h.filter((c) => c.kind === 'torpedo').map((c) => c.n)),
    },
    torpedo: S.over ? null : eta,
  });
  film();
  ren.render(scene, cam);
}
// ---------- a flat screen: the mouse is your hand, and dragging empty space turns your head
let look = null,
  yaw = 0,
  pitch = -0.16;
const spot = (e) => {
  mouse.x = (e.clientX / innerWidth) * 2 - 1;
  mouse.y = 1 - (e.clientY / innerHeight) * 2;
};
el.addEventListener('pointerdown', (e) => {
  if (ren.xr.isPresenting) return;
  snd.start();
  el.setPointerCapture(e.pointerId);
  spot(e);
  hands(0);
  if (e.button === 0 && mouse.hot) press(mouse);
  else look = [e.clientX, e.clientY];
});
el.addEventListener('pointermove', (e) => {
  if (look) {
    yaw = clamp(yaw + (e.clientX - look[0]) * 0.003, -1.5, 1.5);
    pitch = clamp(pitch + (e.clientY - look[1]) * 0.003, -1, 0.9);
    look = [e.clientX, e.clientY];
    cam.rotation.set(pitch, yaw, 0, 'YXZ');
    cam.updateMatrixWorld();
  }
  spot(e);
});
const lift = () => {
  look = null;
  release(mouse);
};
el.addEventListener('pointerup', lift);
el.addEventListener('pointercancel', lift);
el.addEventListener('contextmenu', (e) => e.preventDefault());
function size() {
  if (ren.xr.isPresenting) return;
  const a = innerWidth / innerHeight;
  ren.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  ren.setSize(innerWidth, innerHeight);
  cam.aspect = a;
  cam.fov = a > 1.2 ? 74 : 92;
  cam.position.set(0, 0, 0);
  cam.rotation.set(pitch, yaw, 0, 'YXZ');
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
}
addEventListener('resize', size);
size();
addEventListener('visibilitychange', () => !document.hidden && snd.start());
const btn = document.getElementById('vr'),
  note = document.getElementById('note');
(async () => {
  const ok = await navigator.xr?.isSessionSupported('immersive-vr').catch(() => false);
  btn.hidden = !ok;
  note.textContent = ok ? '' : 'Best in a headset. Here, click to work things and drag to look round.';
  note.hidden = ok;
})();
btn.onclick = async () => {
  snd.start();
  try {
    const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'hand-tracking'] });
    enterAt = clock;
    placed = false;
    s.addEventListener('end', () => {
      document.body.classList.remove('xr');
      room.position.set(0, 0, 0);
      room.rotation.set(0, 0, 0);
      setTimeout(size, 50);
    });
    document.body.classList.add('xr');
    await ren.xr.setSession(s);
  } catch (e) {
    note.hidden = false;
    note.textContent = 'VR did not start: ' + e.message;
  }
};
(async () => {
  try {
    await document.fonts.load('44px "Share Tech Mono"');
  } catch {}
  text.m.material.uniforms.t.value = plain.m.material.uniforms.t.value = remake();
  engrave();
  ren.setAnimationLoop(frame);
})();
// the letters were drawn before the font arrived: draw them again
function remake() {
  const t = text.m.material.uniforms.t.value,
    g = t.image.getContext('2d'),
    W = 40,
    H = 72;
  g.clearRect(0, 0, t.image.width, t.image.height);
  g.font = '64px ' + FONT;
  g.fillStyle = '#fff';
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  for (let i = 0; i < 96; i++)
    g.fillText(i === 95 ? '°' : String.fromCharCode(32 + i), (i % 16) * W + W / 2, ((i / 16) | 0) * H + H / 2 + 2);
  t.needsUpdate = true;
  return t;
}
if (location.hash === '#test')
  window.G_ = {
    get S() {
      return S;
    },
    ctl,
    act: (n, v) => act(S, n, v),
    orders: () => orders(S),
    lamps: () => lamp,
    get room() {
      return room;
    },
    get pit() {
      return room.position.toArray();
    },
    ptrs: ptr,
    info: () => ren.info.render,
    look(y, p) {
      yaw = y;
      pitch = p;
      size();
    },
    arrive,
    clear,
    burst,
    mul,
    CAN,
  };
