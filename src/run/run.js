// DARK RUN: the cabin. There is no window. There never was one.
import { T, FONT, Lines, Glyphs, Panel, Weld } from '../can/kit.js';
import { hose, foil, worn } from '../can/dress.js';
import { Deck, TAU, DEG, clamp, STEEL, KNOB, REDP, BONE, HOT, INK, GREEN } from './deck.js';
import { Outside } from './outside.js';
import * as snd from './voice.js';
import { create, act, tick, bright, range, bearing, works, turnTo, wrap, R, GEE } from './sim.js';
const DIM = [0.55, 0.28, 0.07],
  RED = [1, 0.16, 0.11],
  PALE = [0.62, 0.7, 0.8],
  HULL = [0.07, 0.073, 0.08],
  PLATE = [0.15, 0.155, 0.16];
const ren = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
ren.setClearColor(0x010102);
ren.xr.enabled = true;
ren.xr.setReferenceSpaceType('local');
ren.xr.setFramebufferScaleFactor(1.2);
ren.xr.setFoveation(0.2);
document.body.prepend(ren.domElement);
const el = ren.domElement,
  scene = new T.Scene(),
  cam = new T.PerspectiveCamera(74, 1, 0.03, 20),
  room = new T.Group();
scene.add(cam, room);
let S = create(),
  clock = 0;
const sky = new T.HemisphereLight(0xa8c0e0, 0x1a0f08, 0.3),
  bulb = new T.PointLight(0xa0c4ff, 0, 4, 1.4),
  screenL = new T.PointLight(0xffb060, 0, 2.2, 1.5);
bulb.position.set(0.25, 0.85, 0.2);
screenL.position.set(0, 0.12, -0.6);
room.add(sky, bulb, screenL);
// ---------- surfaces
const M = Panel([0, 0.31, -1.0], 0.16, 0), // the big screen
  F = Panel([0, -0.2, -0.66], -0.5, 0),
  C = Panel([0, -0.5, -0.38], -1.1, 0),
  L = Panel([-0.7, -0.1, -0.36], -0.12, 0.98),
  Q = Panel([0.7, -0.1, -0.36], -0.12, -0.98);
const MAIN = { P: M, x: 0, y: 0, w: 1.22, h: 0.44 },
  WATER = { P: F, x: -0.31, y: 0.065, w: 0.4, h: 0.2 },
  WORDS = { P: F, x: 0.015, y: 0.065, w: 0.2, h: 0.2 },
  ROUTE = { P: F, x: 0.325, y: 0.065, w: 0.37, h: 0.2 },
  PLOT = { P: C, x: 0, y: 0, w: 0.5, h: 0.34 },
  VITAL = { P: L, x: 0.06, y: 0.2, w: 0.27, h: 0.13 },
  GAUGE = { P: Q, x: 0.06, y: 0.195, w: 0.27, h: 0.14 };
const DEEP = 0.09,
  weld = Weld(),
  ebony = new T.MeshBasicMaterial({ color: 0x040403 });
function black(P, x, y, z, w, h, rx = 0, ry = 0) {
  const m = new T.Mesh(new T.PlaneGeometry(w, h), ebony);
  m.position.set(...P.at(x, y, z));
  m.quaternion.copy(P.q).multiply(new T.Quaternion().setFromEuler(new T.Euler(rx, ry, 0)));
  room.add(m);
}
const hole = (s) => [s.x, s.y, s.w, s.h];
const SIZE = [
  [M, 1.36, 0.6, [MAIN]],
  [F, 1.1, 0.4, [WATER, WORDS, ROUTE]],
  [C, 0.64, 0.44, [PLOT]],
  [L, 0.46, 0.6, [VITAL]],
  [Q, 0.46, 0.6, [GAUGE]],
];
for (const [P, w, h, s] of SIZE) {
  weld.plate(P, w, h, 0.02, PLATE, s.map(hole));
  for (const q of s) {
    if (q !== PLOT) black(P, q.x, q.y, -0.0005, q.w + 0.004, q.h + 0.004);
    weld.plate(P, q.w + 0.018, q.h + 0.018, 0.007, KNOB, [[0, 0, q.w - 0.002, q.h - 0.002]], 0.01, q.x, q.y, 0.009);
  }
  for (const x of w > 0.9 ? [-1, -0.34, 0.34, 1] : [-1, 1])
    for (const y of [-1, 1]) weld.tube(P, x * (w / 2 - 0.014), y * (h / 2 - 0.012), 0.004, 0.0048, 0.004, STEEL, 6);
}
black(C, 0, 0, -DEEP, PLOT.w, PLOT.h);
for (const m of [-1, 1]) {
  black(C, (m * PLOT.w) / 2, 0, -DEEP / 2, DEEP, PLOT.h, 0, (-m * Math.PI) / 2);
  black(C, 0, (m * PLOT.h) / 2, -DEEP / 2, PLOT.w, DEEP, (m * Math.PI) / 2);
}
// ---------- the hull round you
const CX = 1.15,
  CY = 1.09;
{
  const g = new T.CylinderGeometry(CX, CX, 3.2, 18, 1, true);
  g.rotateX(Math.PI / 2);
  g.scale(-1, 0.95, 1);
  weld.put(g, HULL, new T.Matrix4().makeTranslation(0, 0.05, 0.3));
  for (const z of [-1.2, -0.75, -0.1, 0.6, 1.3]) {
    const t = new T.TorusGeometry(1.125, 0.038, 5, 18);
    t.scale(1, 0.95, 1);
    weld.put(t, [0.14, 0.142, 0.145], new T.Matrix4().makeTranslation(0, 0.05, z));
  }
  for (const z of [-1.28, 1.88])
    weld.put(
      new T.CircleGeometry(CX, 18).rotateY(z > 0 ? Math.PI : 0),
      [0.06, 0.062, 0.066],
      new T.Matrix4().makeTranslation(0, 0.05, z),
    );
  // the hatch behind you, and the couch
  weld.put(new T.TorusGeometry(0.42, 0.05, 8, 28), STEEL, new T.Matrix4().makeTranslation(0, 0.1, 1.84));
  weld.box(null, 0, -0.96, 0.3, 1.5, 0.04, 3.2, [0.06, 0.06, 0.062]);
  weld.box(null, 0, -0.78, 0.12, 0.46, 0.1, 0.5, [0.05, 0.05, 0.055]);
  weld.box(null, 0, -0.28, 0.34, 0.46, 0.95, 0.1, [0.05, 0.05, 0.055], -0.12);
  for (const m of [-1, 1]) weld.box(null, m * 0.29, -0.56, 0.08, 0.07, 0.05, 0.42, [0.09, 0.09, 0.095]);
  let s = 17;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 18; i++) {
    const a = 0.2 + r() * 2.75,
      R0 = 1.05 - r() * 0.05,
      q = 0.01 + r() * 0.022,
      c = 0.09 + r() * 0.12,
      p = new T.CylinderGeometry(q, q, 3.1, 8).rotateX(Math.PI / 2);
    weld.put(
      p,
      i % 7 === 2 ? REDP : [c, c * 0.98, c * 0.94],
      new T.Matrix4().makeTranslation(Math.cos(a) * R0, 0.05 + Math.sin(a) * R0 * 0.95, 0.3),
    );
  }
  for (let i = 0; i < 26; i++) {
    const a = r() * 6.28,
      c = 0.1 + r() * 0.1,
      b = new T.BoxGeometry(0.08 + r() * 0.05, 0.1 + r() * 0.2, 0.1 + r() * 0.26).rotateZ(a);
    weld.put(
      b,
      i % 9 === 4 ? [0.34, 0.2, 0.06] : [c, c, c * 1.02],
      new T.Matrix4().makeTranslation(Math.cos(a) * 1.04, 0.05 + Math.sin(a) * 0.99, -1.1 + r() * 2.7),
    );
  }
  for (const m of [-1, 1]) {
    const RUB = [0.055, 0.055, 0.06],
      CAN = [0.3, 0.29, 0.27],
      RUST = [0.2, 0.09, 0.045];
    hose(
      weld,
      [
        [m * 1.0, 0.62, 0.2],
        [m * 0.96, 0.46, -0.3],
        [m * 0.86, 0.42, -0.7],
        [m * 0.8, 0.3, -0.98],
        [m * 0.84, 0, -1.15],
      ],
      0.034,
      RUB,
    );
    hose(
      weld,
      [
        [m * 0.98, -0.5, 0.35],
        [m * 0.8, -0.6, -0.1],
        [m * 0.5, -0.6, -0.45],
        [m * 0.5, -0.4, -0.75],
        [m * 0.72, -0.1, -1.05],
      ],
      0.03,
      m > 0 ? CAN : RUB,
      0.014,
      0.1,
    );
    hose(
      weld,
      [
        [m * 1.03, 0.2, 0.5],
        [m * 0.99, 0.28, 0],
        [m * 0.9, 0.24, -0.5],
        [m * 0.78, 0.12, -0.9],
        [m * 0.6, -0.1, -1.1],
      ],
      0.02,
      RUST,
      0.009,
    );
    for (let i = 0; i < 4; i++)
      hose(
        weld,
        [
          [m * (0.5 + i * 0.03), 0.95, -0.5],
          [m * (0.6 + i * 0.022), 0.72 - i * 0.02, -0.85],
          [m * (0.735 + i * 0.012), 0.45, -1.02],
          [m * (0.74 + i * 0.01), -0.2, -1.0],
        ],
        0.0055,
        i === 1 ? RUST : i === 2 ? CAN : RUB,
        0,
      );
    weld.box(M, m * 0.71, 0, -0.004, 0.036, 0.46, 0.02, KNOB);
    for (const y of [-0.24, 0.24]) weld.box(M, m * 0.71, y, 0.006, 0.042, 0.02, 0.022, STEEL);
  }
  hose(
    weld,
    [
      [-0.5, 0.7, -0.95],
      [-0.46, 0.675, -0.82],
      [0, 0.668, -0.8],
      [0.46, 0.675, -0.82],
      [0.5, 0.7, -0.95],
    ],
    0.0125,
    STEEL,
    0,
  );
  foil(room, [
    { o: [-1.0, -0.8, -1.12], u: [2.0, 0, 0], v: [0, 1.75, 0.02], nu: 84, nv: 70, lump: 0.011 },
    { o: [-0.98, -0.85, 0.5], u: [-0.02, 0, -1.55], v: [0, 0.75, 0], nu: 60, nv: 30, lump: 0.011 },
    { o: [0.98, -0.85, 0.5], u: [0.02, 0, -1.55], v: [0, 0.75, 0], nu: 60, nv: 30, lump: 0.011 },
  ]);
}
// ---------- the controls. There are not many, and each does one thing
const D = Deck({ ren, scene, cam, room, weld, snd }),
  { ctl, tag } = D,
  sw = (k) => (v) => act(S, k, v),
  go = (k) => (v) => v && act(S, k),
  beat = (f = 5) => 0.5 + 0.5 * Math.sin(clock * f);
D.toggle('reactor', L, -0.15, 0.19, 'REACTOR', () => S.reactor && S.mode !== 'dead', sw('reactor'), { big: 1.5 });
[
  ['drive', -0.15, 'DRIVE'],
  ['gyro', -0.05, 'GYRO'],
  ['dish', 0.05, 'DISH'],
  ['guns', 0.15, 'GUNS'],
].forEach(([k, x, t]) =>
  D.toggle(
    'b_' + k,
    L,
    x,
    0.03,
    t,
    () => !S.trip[k],
    () => act(S, 'reset', k),
    { trip: k },
  ),
);
tag(L, 'BREAKERS', -0.205, 0.093, 0.0145, BONE, 0);
D.button('juice', L, -0.14, -0.13, 'JUICE', [0.2, 0.55, 0.3], {
  guard: true,
  size: 0.022,
  press: go('juice'),
  lit: () => (S.juiced > 0 ? 1 : S.juice ? 0.25 : 0),
});
D.button('papers', L, 0, -0.13, 'PAPERS', [0.55, 0.55, 0.5], {
  guard: true,
  size: 0.022,
  press: go('papers'),
  lit: () => (S.hail && S.papers ? beat(9) : S.papers ? 0.15 : 0),
});
D.button('flare', L, 0.14, -0.13, 'FLARE', [0.75, 0.4, 0.05], {
  guard: true,
  size: 0.022,
  press: go('flare'),
  lit: () => (S.flares ? 0.3 : 0),
});
D.knob('dishK', F, -0.45, -0.115, 0.034, 'DISH', () => S.dish, sw('dish'), 0.5);
D.toggle('guns', F, -0.33, -0.11, 'GUNS', () => S.guns, sw('guns'), { big: 1.2 });
for (const [k, x, t] of [
  ['ahead', -0.08, 'TO STATION'],
  ['back', 0.04, 'TURN ROUND'],
  ['face', 0.16, 'FACE THEM'],
])
  D.button(k, F, x, -0.11, t, [0.55, 0.42, 0.24], { size: 0.022, press: go(k), lit: () => (S.want === k ? 0.8 : 0.04) });
D.lever('drive', Q, -0.15, -0.2, 0.18, () => S.thr, sw('drive'));
D.stick('push', Q, 0.085, -0.1, 'THRUSTERS', sw('push'), () => S.push);
for (const [v, t, c] of [
  [0, 'OFF', BONE],
  [1 / 6, '1 G', BONE],
  [0.5, '3 G', INK],
  [1, '8 G', [1, 0.35, 0.25]],
])
  tag(Q, t, -0.1, -0.2 + v * 0.38 + 0.008, 0.015, c, 0);
tag(Q, 'DRIVE', -0.15, 0.262, 0.017);
D.glass('water', WATER, (x) => (act(S, 'dish', clamp(x / (WATER.w - 0.016), -0.5, 0.5) * 360), undefined));
// ---------- ten places the hull can be opened, and what comes in
const HOLES = [
  [-0.98, 0.42, -0.42],
  [-1.03, 0.2, 0.02],
  [-0.78, 0.76, -0.5],
  [-0.5, 0.96, -0.2],
  [-0.96, -0.26, -0.72],
  [1.0, 0.3, -0.62],
  [1.02, 0.12, -0.18],
  [0.86, 0.68, -0.3],
  [0.6, 0.9, -0.62],
  [0.99, 0.44, -0.1],
].map((p, i) => {
  const n = new T.Vector3(-p[0], (0.05 - p[1]) * 1.05, 0).normalize(),
    yaw = Math.atan2(n.x, 0.0001),
    P = Panel(p, 0, 0);
  // a little surface of its own, facing in
  const m = new T.Matrix4().lookAt(n, new T.Vector3(), new T.Vector3(0, 0, 1)),
    q = new T.Quaternion().setFromRotationMatrix(m),
    v = (x, y, z) => new T.Vector3(x, y, z).applyQuaternion(q).toArray();
  P.X = v(1, 0, 0);
  P.Y = v(0, 1, 0);
  P.Z = v(0, 0, 1);
  P.q = q;
  const at = (x, y, z = 0) => [0, 1, 2].map((k) => p[k] + P.X[k] * x + P.Y[k] * y + P.Z[k] * z);
  P.at = at;
  P.to = (a) => {
    const d = [a[0] - p[0], a[1] - p[1], a[2] - p[2]];
    return [P.X, P.Y, P.Z].map((b) => b[0] * d[0] + b[1] * d[1] + b[2] * d[2]);
  };
  const g = new T.Group(),
    w = Weld();
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU + Math.random() * 0.4,
      z = 0.02 + Math.random() * 0.03,
      c = new T.ConeGeometry(0.011, z * 1.5, 3);
    c.rotateX(0.9);
    c.translate(0, 0.026, 0.008);
    c.rotateZ(a);
    w.put(c, [0.3, 0.3, 0.31]);
  }
  w.done(g, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
  const day = new T.Mesh(new T.CircleGeometry(0.024, 9), new T.MeshBasicMaterial({ color: 0xffffff }));
  day.position.z = 0.003;
  g.add(day);
  g.position.set(...at(0, 0, 0.004));
  g.quaternion.copy(q);
  g.visible = false;
  room.add(g);
  const pg = new T.Group(),
    pw = Weld();
  pw.box(null, 0, 0, 0.006, 0.11, 0.1, 0.008, [0.4, 0.34, 0.2], 0, 0.2 + i);
  pw.box(null, 0.01, 0.005, 0.011, 0.03, 0.13, 0.004, [0.5, 0.5, 0.48], 0, 0.9 + i);
  pw.done(pg, new T.MeshLambertMaterial({ vertexColors: true }));
  pg.position.copy(g.position);
  pg.quaternion.copy(q);
  pg.visible = false;
  room.add(pg);
  const o = { i, p, P, g, pg, day, n };
  D.add('hole' + i, P, 0, 0, 0.085, {
    kind: 'hole',
    live: () => S.holes.some((h) => h.i === i),
    hole: o,
    down: (c) => void (c.held = true),
    up: (c) => (c.held = false),
  });
  return o;
});
// sunlight, through the holes. It is the only outside you will ever see
const beams = HOLES.map((h) => {
  const m = new T.Mesh(
    new T.CylinderGeometry(0.016, 0.03, 1, 10, 1, true).translate(0, -0.5, 0),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      uniforms: { k: { value: 1 } },
      vertexShader:
        'varying float y;varying vec3 n,e;void main(){y=-position.y;vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);e=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
      fragmentShader:
        'uniform float k;varying float y;varying vec3 n,e;void main(){gl_FragColor=vec4(vec3(1.,.93,.8)*k*pow(abs(dot(n,e)),2.)*.34*(1.-y*.6),1.);}',
    }),
  );
  m.visible = false;
  room.add(m);
  return m;
});
const shell = weld.done(room, worn(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })));
// ---------- ink
const ink = Lines(9000, room),
  text = Glyphs(1400, room, true),
  plain = Glyphs(500, room, false);
D.ink = ink;
const line = (P, x1, y1, x2, y2, c, al = 1, w = 0.0009, z = 0.002) => ink.add(P.at(x1, y1, z), P.at(x2, y2, z), c, al, w),
  { disc, box } = D,
  three = (n) => String(Math.round(wrap(n)) % 360).padStart(3, '0'),
  km = (mm) => (mm >= 1 ? Math.round(mm).toLocaleString('en-GB') + ',000' : String(Math.round(mm * 1000))),
  mins = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'),
  power = () => S.mode !== 'dead' && S.cell > 0;
function glassLine(s, a, b, c, al, wd, z) {
  let t0 = 0,
    t1 = 1;
  for (const i of [0, 1])
    for (const m of [-1, 1]) {
      const p = m * (b[i] - a[i]),
        q = (i ? s.h : s.w) / 2 - 0.003 - m * a[i];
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
      z,
    );
}
// ---------- listening: bearing across, time down. The station is in the middle
const KIND = {
  patrol: [RED, 0.0034],
  radar: [RED, 0.011],
  hauler: [PALE, 0.003],
  station: [GREEN, 0.002],
  torpedo: [[1, 0.94, 0.8], 0.0022],
};
const NAME = (c) => (c.kind === 'torpedo' ? 'TORPEDO' : c.name);
function drawWater() {
  const { P, x, y, w, h } = WATER,
    X = (b) => x + ((w - 0.016) * turnTo(0, b)) / 360,
    top = y + h / 2 - 0.024,
    row = (h - 0.05) / 64;
  for (let b = -180; b <= 180; b += 30)
    line(
      P,
      X(b) + (b === 180 ? w - 0.016 : 0),
      top + 0.002,
      X(b) + (b === 180 ? w - 0.016 : 0),
      top + (b % 90 ? 0.005 : 0.009),
      INK,
      0.8,
    );
  text.write(P, 'STATION', x, top + 0.0225, 0.0125, GREEN, 0.8, 0.5);
  text.write(P, 'LEFT', X(-90), top + 0.0225, 0.0125, INK, 0.7, 0.5);
  text.write(P, 'RIGHT', X(90), top + 0.0225, 0.0125, INK, 0.7, 0.5);
  if (!works(S, 'dish')) return text.write(P, 'BREAKER OPEN', x, y + 0.008, 0.018, RED, beat(6), 0.5);
  S.water.forEach((r, i) => {
    const yy = top - (i + 0.5) * row - 0.002,
      f = 1 - i / 74;
    if (!r) return;
    for (let j = 0; j < 5 + r.own * 22; j++) {
      const q = Math.abs((Math.sin((r.s ??= Math.random() * 999) + j * 78.233) * 43758.5453) % 1);
      line(P, x - w / 2 + 0.008 + q * (w - 0.018), yy, x - w / 2 + 0.01 + q * (w - 0.018), yy, DIM, 0.5 * f, row * 0.6);
    }
    for (const c of r.l) {
      const [col, wide] = KIND[c.kind],
        z = wide * (0.5 + c.n),
        a = X(c.b);
      if (c.kind === 'torpedo')
        for (const m of [-1, 1])
          line(P, a + m * 0.0028 - 0.0008, yy, a + m * 0.0028 + 0.0008, yy, col, f * (i % 2 ? 0.45 : 1), row * 0.9);
      else
        line(
          P,
          Math.max(x - w / 2 + 0.005, a - z / 2),
          yy,
          Math.min(x + w / 2 - 0.005, a + z / 2),
          yy,
          col,
          f * (0.2 + 0.8 * c.n),
          row * 0.85,
        );
    }
  });
  const d = X(S.dish),
    e = S.ear;
  for (const m of [-1, 1]) line(P, d + m * 0.0095, top, d + m * 0.0095, y - h / 2 + 0.02, HOT, 0.22, 0.0007);
  line(P, d, top + 0.003, d, y - h / 2 + 0.02, HOT, 0.6, 0.0008);
  // what you have hold of
  const B = y - h / 2 + 0.017;
  if (e) {
    const k = e.c.known;
    if (k < 1) {
      line(P, x - w / 2 + 0.01, B - 0.006, x - w / 2 + 0.01 + k * 0.14, B - 0.006, HOT, 1, 0.004);
      text.write(P, 'HOLD IT THERE', x - w / 2 + 0.16, B, 0.0135, HOT, beat(6));
    } else {
      const c = e.c.kind === 'patrol' ? RED : e.c.kind === 'torpedo' ? HOT : GREEN;
      text.write(P, NAME(e.c), x - w / 2 + 0.01, B, 0.0145, c, 1);
      if (e.c.r) text.write(P, km(e.c.r) + ' KM', x + w / 2 - 0.01, B, 0.0145, c, 1, 1);
    }
  } else text.write(P, 'NOTHING THERE', x - w / 2 + 0.01, B, 0.0135, DIM, 0.9);
}
// ---------- a few words: what matters now, and what was just said
function advice() {
  const t = S.torps[0],
    off = Math.abs(turnTo(S.nose, S.s >= 0 ? 180 : 0)),
    easy = S.run === 1;
  if (S.mode === 'dead')
    return [
      S.hull <= 0 ? 'LOST' : 'GONE',
      [...wrapText(S.cause, 20), S.lost ? S.lost + ' WENT WITH YOU' : ''],
      clock > 0 && S.time - S.at > 4 ? 'reactor' : '',
    ];
  if (S.mode === 'paid')
    return ['PAID ' + S.result.pay, ['YOU HAVE ' + S.cash, S.hull < 1 ? 'LESS FOR THE DENTS' : 'NOT A SCRATCH'], ''];
  const dead = (k) => [
    (k === 'guns' ? 'GUNS' : k === 'dish' ? 'DISH' : k === 'gyro' ? 'GYRO' : 'DRIVE') + ' OUT',
    ['THROW THE BREAKER,', 'ON THE LEFT.'],
    'b_' + k,
  ];
  if (t && S.trip.guns) return dead('guns');
  if (t && S.trip.dish) return dead('dish');
  if (S.holes.length && !(t && t.eta < 14))
    return [
      'AIR ' + Math.round(S.air * 100) + '%',
      ['FIND THE HOLES. POINT', 'OR TOUCH, AND HOLD', 'THE TRIGGER.'],
      'hole' + S.holes[0].i,
    ];
  for (const k in S.trip) if (S.trip[k]) return dead(k);
  if (S.sol > 0.55) return ['RAILGUN', ['SHOVE THE SHIP', 'SIDEWAYS. ANY WAY.'], 'push'];
  if (S.hail)
    return [
      'ANSWER THEM?',
      [
        S.papers ? 'SHOW FALSE PAPERS,' : 'NO PAPERS LEFT.',
        S.papers ? 'OR SAY NOTHING.' : 'SAY NOTHING.',
        Math.max(0, Math.ceil(S.hail.by - S.time)) + ' SECONDS',
      ],
      S.papers ? 'papers' : '',
    ];
  if (t) {
    if (!S.guns) return ['TORPEDO', ['GUNS ON.'], 'guns'];
    if (Math.abs(turnTo(S.nose, t.b)) > 128) return ['TORPEDO', ['THE GUNS CANNOT SEE', 'IT FROM HERE.'], 'face'];
    if (!S.on) return ['TORPEDO', ['FIND ITS LINE ON THE', 'LEFT. KEEP THE DISH', 'ON IT.'], 'dishK'];
    return ['TRACK ' + Math.round(S.track * 100) + '%', ['STAY ON IT.', S.track > 0.55 ? 'THE GUNS WILL DO IT.' : ''], ''];
  }
  if (S.mode === 'moon') {
    if (S.v < 40 && S.s > R.shadow + 12)
      return ['BURN', ['DRIVE UP TO 3 G.', 'FASTER NOW MEANS', 'LESS TIME IN SIGHT.'], S.thr < 0.1 ? 'drive' : ''];
    return ['ENGINE OFF', ['BEFORE THE SHADOW', 'ENDS. THEN FALL.'], S.thr > 0.02 ? 'drive' : ''];
  }
  if (S.mode === 'dock')
    return [
      'BERTH NINE',
      [S.thr < 0.05 && S.port.p[2] > 40 ? 'DRIVE: HOW FAST.' : 'UNDER 2 M/S TO DOCK.', 'THRUSTERS: LINE UP', 'THE TWO CROSSES.'],
      S.thr < 0.05 && S.port.p[2] > 40 ? 'drive' : '',
    ];
  const near = S.ships.filter((c) => c.kind === 'patrol').sort((a, b) => b.a - a.a)[0];
  if (S.spare !== null && S.spare < 60) {
    if (off > 12)
      return [
        'TIME TO STOP',
        ['TURN ROUND, THEN', 'BURN.', mins(Math.max(0, S.spare)) + ' TO SPARE'],
        S.want === 'back' ? '' : 'back',
      ];
    if (S.spare < 12 || S.g > 0)
      return ['HOLD ' + stopG().toFixed(1) + ' G', ['STOPS YOU AT THE', 'STATION.'], S.g < 0.1 ? 'drive' : ''];
    return ['READY', ['BURN IN ' + Math.ceil(S.spare - 5) + ' S'], ''];
  }
  if (S.temp < -9 && !S.reactor) return ['FREEZING', ['REACTOR ON, EVEN', 'IF THEY SEE IT.'], 'reactor'];
  if (near?.state === 'hostile')
    return [
      'THEY HAVE YOU',
      ['GO DARK AND COLD', 'UNTIL THEY LOSE YOU.', S.gas < 30 ? 'THRUSTER GAS LOW' : ''],
      S.reactor && S.temp > 2 ? 'reactor' : '',
    ];
  if (easy && S.thr > 0.02) return ['ENGINE OFF', ['EVERYONE CAN SEE', 'THAT.'], 'drive'];
  const inside = S.ships.find((c) => c.kind === 'patrol' && c.known >= 1 && c.sig > R.faint);
  if (inside)
    return [
      'THEY SEE YOU',
      [
        S.reactor && S.temp > 4 ? 'REACTOR OFF, OR' : 'TURN TO FACE THEM:',
        S.reactor && S.temp > 4 ? 'FACE THEM.' : 'YOU SHINE LESS AHEAD',
      ],
      S.reactor && S.temp > 4 ? 'reactor' : S.want === 'face' ? '' : 'face',
    ];
  if (easy && S.ships.some((c) => c.kind === 'patrol' && c.known < 1 && S.heard.some((h) => h.c === c)))
    return ['WHO IS THAT?', ['TOUCH THE RED LINE', 'ON THE LEFT, AND', 'LISTEN.'], 'water'];
  return ['FALLING', [S.reactor ? '' : 'GETTING COLD', S.worst > 0.2 ? 'SOMEONE IS CURIOUS' : 'NOBODY KNOWS'], ''];
}
const stopG = () => (S.s === 0 ? 0 : (S.v * S.v) / (2 * Math.abs(S.s) * 1000) / GEE);
function wrapText(s, n) {
  const out = [''];
  for (const w of String(s).toUpperCase().split(' ')) {
    if ((out.at(-1) + ' ' + w).trim().length > n) out.push(w);
    else out[out.length - 1] = (out.at(-1) + ' ' + w).trim();
  }
  return out;
}
function drawWords(a) {
  const { P, x, y, w, h } = WORDS,
    l = x - w / 2 + 0.01,
    t = y + h / 2;
  text.write(P, a[0], l, t - 0.012, 0.0225, /TORP|RAIL|AIR|HAVE|SEE|FREEZ|OUT$|LOST|GONE/.test(a[0]) ? RED : HOT, 1);
  line(P, l, t - 0.041, x + w / 2 - 0.01, t - 0.041, DIM, 1);
  a[1].filter(Boolean).forEach((q, i) => text.write(P, q, l, t - 0.05 - i * 0.021, 0.0148, INK, 1));
  if (!power()) return;
  // how far off you can be seen from the side, as a plain number
  const E = bright(S, S.nose + 90),
    far = 100 * Math.sqrt(E / R.faint);
  text.write(P, 'SEEN FROM', l, y - h / 2 + 0.044, 0.0125, INK, 0.8);
  text.write(P, km(Math.min(2000, far)) + ' KM', l, y - h / 2 + 0.028, 0.019, far > 150 ? RED : far > 90 ? INK : GREEN, 1);
}
// ---------- the way there: one line, from the moon to the station
function drawRoute() {
  const { P, x, y, w, h } = ROUTE;
  if (!power()) return;
  const X = (s) => x - w / 2 + 0.022 + (w - 0.044) * clamp(1 - s / R.far, 0, 1),
    Y = y + 0.014,
    me = X(S.s);
  line(P, X(R.far), Y, X(0), Y, DIM, 1, 0.0012);
  line(P, X(R.far), Y, me, Y, INK, 1, 0.002);
  disc(P, X(R.far), Y, 0.008, PALE, 0.8, 0.0012, 18);
  line(P, X(R.far), Y, X(R.shadow), Y + 0.01, PALE, 0.35, 0.001);
  line(P, X(R.far), Y, X(R.shadow), Y - 0.01, PALE, 0.35, 0.001);
  for (const m of [-1, 1]) line(P, X(0) + m * 0.006, Y - 0.008, X(0) + m * 0.006, Y + 0.008, GREEN, 1, 0.0018);
  for (const c of S.ships) {
    if (c.kind === 'station' || c.known < 1) continue;
    const q = clamp(c.x / 130, -1, 1) * 0.042,
      col = c.kind === 'patrol' ? RED : PALE,
      a = X(c.s);
    for (const [i, j] of [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ])
      line(P, a + i * 0.005, Y - q + j * 0.005, a + -j * 0.005, Y - q + i * 0.005, col, 1, 0.0014);
    if (c.kind === 'patrol') line(P, a, Y - q, a, Y, col, 0.3, 0.0008);
  }
  // the last place you can start stopping at 3 g
  if (S.need > 0.2 && S.s > 0 && S.mode === 'run') {
    const b = X(S.need);
    line(P, b, Y - 0.016, b, Y + 0.016, S.spare < 25 ? RED : HOT, S.spare < 25 ? beat(8) : 0.9, 0.0016);
    text.write(P, 'BURN', b, Y + 0.031, 0.0125, S.spare < 25 ? RED : HOT, 0.9, 0.5);
  }
  disc(P, me, Y, 0.0055, HOT, 1, 0.0022, 14);
  const dock = S.mode === 'dock' || S.mode === 'paid',
    T0 = y + h / 2 - 0.01,
    B = y - h / 2,
    l = x - w / 2 + 0.01,
    r = x + w / 2 - 0.01;
  text.write(P, dock ? Math.max(0, S.port?.p[2] ?? 0).toFixed(0) + ' M' : km(Math.abs(S.s)) + ' KM', l, T0, 0.022, HOT, 1);
  text.write(P, dock ? (S.port?.v[2] ?? 0).toFixed(1) + ' M/S' : Math.abs(S.v).toFixed(0) + ' KM/S', r, T0, 0.022, HOT, 1, 1);
  text.write(P, 'DAY ' + (1 + Math.floor(S.out / 86400)) + '  ' + mins((S.out % 86400) / 60), l, B + 0.026, 0.0155, INK, 0.85);
  const slow = S.warp < R.fast * 0.9 && !dock && S.mode !== 'dead';
  text.write(
    P,
    dock || S.warp <= 1 ? 'REAL TIME' : 'TIME X' + Math.round(S.warp),
    r,
    B + 0.026,
    0.0155,
    slow ? RED : INK,
    0.85,
    1,
  );
}
// ---------- what keeps you alive
function bars(s, list) {
  const { P, x, y, w, h } = s;
  list.forEach(([name, v, bad, say], i) => {
    const Y = y + h / 2 - 0.018 - (i * (h - 0.012)) / list.length,
      X = x - w / 2 + 0.066,
      W = w - 0.13,
      c = bad ? RED : INK,
      al = bad ? 0.45 + 0.55 * beat(8) : 1;
    text.write(P, name, x - w / 2 + 0.008, Y + 0.0075, 0.0145, c, 0.95);
    for (let k = 0; k < 20; k++)
      line(
        P,
        X + 0.003 + (k / 20) * W,
        Y - 0.005,
        X + 0.003 + (k / 20) * W,
        Y + 0.005,
        c,
        k / 20 < v - 0.001 ? al : 0.14,
        0.0038,
      );
    text.write(P, say, x + w / 2 - 0.008, Y + 0.0075, 0.0145, c, 0.95, 1);
  });
}
function drawVital() {
  if (!power()) return;
  bars(VITAL, [
    ['HULL', S.hull, S.hull < 0.45, Math.round(S.hull * 100) + '%'],
    ['AIR', S.air, S.holes.length > 0 || S.air < 0.5, Math.round(S.air * 100) + '%'],
    ['CABIN', (S.temp - R.cold) / 40, S.temp < -6, Math.round(S.temp) + '°C'],
    ['CELLS', S.cell, S.cell < 0.25, Math.round(S.cell * 100) + '%'],
  ]);
  const P = L;
  for (const [x, n, of] of [
    [-0.14, S.juice, R.juice],
    [0, S.papers, R.papers],
    [0.14, S.flares, R.flares],
  ])
    for (let i = 0; i < of; i++)
      box(
        P,
        x - (of - 1) * 0.008 + i * 0.016,
        -0.205,
        0.009,
        0.009,
        i < n ? HOT : DIM,
        i < n ? 1 : 0.4,
        i < n ? 0.0035 : 0.001,
        0.003,
      );
}
function drawGauge() {
  if (!power()) return;
  const { P, x, y, w, h } = GAUGE,
    l = x - w / 2 + 0.01,
    r = x + w / 2 - 0.01,
    t = y + h / 2 - 0.009;
  text.write(P, S.g.toFixed(1) + ' G', l, t, 0.034, S.g > 3.4 ? RED : HOT, 1);
  const want = stopG(),
    braking = S.mode === 'run' && S.v * S.s > 0 && Math.abs(turnTo(S.nose, S.s >= 0 ? 180 : 0)) < 40;
  if (braking) {
    text.write(P, 'TO STOP', r, t - 0.002, 0.013, INK, 0.9, 1);
    text.write(P, want.toFixed(1) + ' G', r, t - 0.017, 0.022, want > 8 ? RED : Math.abs(want - S.g) < 0.35 ? GREEN : HOT, 1, 1);
  }
  bars({ P, x, y: y - 0.035, w, h: 0.07 }, [
    ['GAS', S.gas / R.gas, S.gas < 20, Math.round(S.gas) + '%'],
    ['ROUNDS', S.rounds, S.rounds < 0.2, Math.round(S.rounds * 100) + '%'],
  ]);
  if (S.strain > 0.05) line(P, l, y - h / 2 + 0.008, l + (w - 0.02) * S.strain, y - h / 2 + 0.008, RED, 1, 0.006);
  if (S.juiced > 0) text.write(P, 'JUICED ' + Math.ceil(S.juiced), r, t - 0.043, 0.013, GREEN, 1, 1);
}
// ---------- the table: how brightly you shine, which way, and who is standing in it
const TOP = 250; // Mm from you to the edge
function drawPlot() {
  if (!power()) return;
  const s = PLOT,
    k = (s.w / 2 - 0.01) / TOP,
    mid = -0.045,
    put = (b, r, z = mid) => {
      const q = r * k;
      return C.at(Math.sin(b * DEG) * q, -0.03 + Math.cos(b * DEG) * q, z);
    },
    inside = (b, r) =>
      Math.abs(Math.sin(b * DEG) * r * k) < s.w / 2 - 0.008 && Math.abs(-0.03 + Math.cos(b * DEG) * r * k) < s.h / 2 - 0.008,
    seg = (b1, r1, b2, r2, c, al, wd, z1, z2) =>
      inside(b1, r1) && inside(b2, r2) && ink.add(put(b1, r1, z1), put(b2, r2, z2), c, al, wd);
  // rings, every 50,000 km
  for (let r = 50; r <= 250; r += 50)
    for (let i = 0; i < 72; i += 2) seg(i * 5, r, i * 5 + 5, r, INK, 0.28, 0.0007, -DEEP + 0.004, -DEEP + 0.004);
  if (S.mode === 'dock' || S.mode === 'paid') {
    drawBerth(mid);
    return;
  }
  // the way you are falling
  for (let r = 8; r < 250; r += 12)
    seg(S.s >= 0 ? 0 : 180, r, S.s >= 0 ? 0 : 180, r + 6, GREEN, r < Math.abs(S.s) ? 0.5 : 0.08, 0.001);
  if (Math.abs(S.s) < 250)
    for (const m of [-1, 1])
      ink.add(put(m * 1.2, Math.abs(S.s), mid - 0.012), put(m * 1.2, Math.abs(S.s), mid + 0.012), GREEN, 1, 0.002);
  // your own light. Anyone inside it can see you
  const hid = S.mode === 'moon',
    lobe = [],
    N = 64;
  for (let i = 0; i <= N; i++) {
    const b = (i / N) * 360,
      e = bright(S, b),
      want = 100 * Math.sqrt(e / R.faint);
    lobes[i % N] = (lobes[i % N] ?? want) + (want - (lobes[i % N] ?? want)) * 0.18;
    lobe.push([b, lobes[i % N]]);
  }
  const bad = !hid && S.ships.some((c) => c.kind === 'patrol' && c.known >= 1 && c.sig > R.faint),
    col = hid ? PALE : bad ? [1, 0.35, 0.12] : INK;
  for (const [f, z, al] of [
    [1, 0, 1],
    [0.97, 0.009, 0.4],
    [0.97, -0.009, 0.4],
    [0.88, 0.018, 0.25],
    [0.88, -0.018, 0.25],
    [0.7, 0.028, 0.16],
  ])
    for (let i = 0; i < N; i++)
      seg(
        lobe[i][0],
        lobe[i][1] * f,
        lobe[i + 1][0],
        lobe[i + 1][1] * f,
        col,
        al * (hid ? 0.3 : 0.9),
        f === 1 ? 0.002 : 0.001,
        mid + z,
        mid + z,
      );
  for (let i = 0; i < N; i += 2)
    for (let f = 0.1; f < 0.95; f += 0.16)
      seg(
        lobe[i][0],
        lobe[i][1] * f,
        lobe[i][0],
        lobe[i][1] * (f + 0.05 + 0.03 * Math.sin(clock * 3 - f * 12)),
        col,
        (hid ? 0.08 : 0.3) * f,
        0.0009,
      );
  // the ship
  const a = S.nose * DEG,
    z = 0.013,
    pt = (x, y, h = 0) => C.at(Math.sin(a) * y + Math.cos(a) * x, -0.03 + Math.cos(a) * y - Math.sin(a) * x, mid + h);
  for (const h of [-0.003, 0.003]) {
    ink.add(pt(0, z, h), pt(z * 0.32, 0, h), HOT, 1, 0.0016);
    ink.add(pt(0, z, h), pt(-z * 0.32, 0, h), HOT, 1, 0.0016);
    ink.add(pt(z * 0.32, 0, h), pt(z * 0.32, -z * 0.9, h), HOT, 1, 0.0016);
    ink.add(pt(-z * 0.32, 0, h), pt(-z * 0.32, -z * 0.9, h), HOT, 1, 0.0016);
    ink.add(pt(z * 0.32, -z * 0.9, h), pt(-z * 0.32, -z * 0.9, h), HOT, 1, 0.0016);
  }
  if (S.g > 0.05)
    for (const m of [-0.3, 0, 0.3])
      ink.add(pt(m * 0.01, -z), pt(m * 0.016, -z - 0.012 - 0.016 * S.g * (0.8 + 0.4 * Math.random())), [1, 0.9, 0.7], 1, 0.0024);
  // the others
  for (const c of S.ships) {
    if (c.kind === 'station') continue;
    const r = range(S, c),
      b = bearing(S, c);
    if (c.known < 1) {
      // only a direction
      if (S.heard.some((h) => h.c === c))
        for (let q = 30; q < 250; q += 14) seg(b, q, b, q + 5, c.kind === 'patrol' ? RED : PALE, 0.5, 0.001);
      continue;
    }
    if (!inside(b, r)) {
      let q = r;
      while (q > 20 && !inside(b, q)) q -= 4;
      ink.add(put(b, q - 9), put(b, q), c.kind === 'patrol' ? RED : PALE, 0.7, 0.002);
      continue;
    }
    const p = C.to(put(b, r)),
      col = c.kind === 'patrol' ? RED : PALE,
      g = 0.0075;
    for (const [i, j] of [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ])
      line(C, p[0] + i * g, p[1] + j * g, p[0] - j * g, p[1] + i * g, col, 1, 0.0022, mid);
    ink.add(put(b, r), put(b, r, -DEEP + 0.004), col, 0.4, 0.0008);
    if (c.kind !== 'patrol') continue;
    // how sure it is of you closes round it like a clock
    const n = Math.round(clamp(c.a, 0, 1) * 24);
    for (let i = 0; i < n; i++) {
      const u = (i / 24) * TAU,
        v = ((i + 0.8) / 24) * TAU;
      line(
        C,
        p[0] + Math.sin(u) * 0.015,
        p[1] + Math.cos(u) * 0.015,
        p[0] + Math.sin(v) * 0.015,
        p[1] + Math.cos(v) * 0.015,
        c.a > 0.6 ? RED : INK,
        1,
        0.0022,
        mid,
      );
    }
    const sw = S.time - c.swept;
    if (sw < 1.6)
      for (let i = -5; i < 5; i++) {
        const q = r * (1 - sw / 1.6);
        seg(b, q, b, Math.max(0, q - 9), RED, 0.9 - sw * 0.4, 0.003);
      }
    if (c.sig > R.faint)
      for (let q = 12; q < r - 10; q += 10)
        seg(b, q, b, q + 4, HOT, 0.35 + 0.5 * Math.max(0, Math.sin(q * 0.1 - clock * 7)), 0.0014);
  }
  // a torpedo has a long way to come, so the table bends: the last of it takes up most of the room
  for (const t of S.torps) {
    const r = 12 + 215 * clamp(Math.log(1 + t.eta / 6) / Math.log(1 + 1600 / 6), 0, 1);
    seg(t.b, r, t.b, r + 9, [1, 1, 0.9], 1, 0.0045);
    for (let q = r + 9; q < 245; q += 9) seg(t.b, q, t.b, q + 5, RED, 0.6, 0.0012);
    if (inside(t.b, r)) {
      const p = C.to(put(t.b, r));
      text.write(C, t.eta > 60 ? mins(t.eta) : t.eta.toFixed(0) + ' S', p[0] + 0.01, p[1] + 0.02, 0.017, RED, 1, 0, 0.004);
    }
  }
  if (S.time - S.flareAt < 14 && S.flareCold) disc(C, 0.03, -0.045, 0.004 + 0.003 * beat(17), [1, 0.9, 0.6], 1, 0.003, 10, mid);
}
const lobes = [];
// lining up, seen from behind
function drawBerth(mid) {
  const q = S.port;
  if (!q) return;
  const k = 0.0032,
    cx = clamp(q.p[0] * k, -0.22, 0.22),
    cy = clamp(q.p[1] * k, -0.14, 0.14);
  for (const r of [5, 12, 24, 40]) disc(C, 0, 0, r * k, INK, 0.3, 0.0008, 32, mid);
  for (const [a, b] of [
    [1, 0],
    [0, 1],
  ]) {
    line(C, -a * 0.02, -b * 0.02, a * 0.02, b * 0.02, HOT, 1, 0.002, mid);
    line(C, cx - a * 0.02, cy - b * 0.02, cx + a * 0.02, cy + b * 0.02, GREEN, 1, 0.002, mid - clamp(q.p[2] / 640, 0, 1) * 0.04);
  }
  line(C, 0, 0, cx, cy, GREEN, 0.5, 0.001, mid);
  for (const t of S.torps)
    text.write(C, 'TORPEDO ' + Math.max(0, t.eta).toFixed(0) + ' S', 0, 0.15, 0.02, RED, beat(8), 0.5, 0.004);
}
// ---------- the big screen
const X = Outside(ren, MAIN.w, MAIN.h),
  pic = new T.Mesh(
    new T.PlaneGeometry(MAIN.w - 0.002, MAIN.h - 0.002),
    new T.ShaderMaterial({
      uniforms: { t: { value: X.shot.texture }, k: { value: 0 }, on: { value: 1 }, bad: { value: 0 }, frost: { value: 0 } },
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'uniform sampler2D t;uniform float k,on,bad;varying vec2 v;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+k*7.)*43758.5453);}void main(){vec2 u=v;u.x+=(h(vec2(floor(v.y*300.),1.))-.5)*.16*bad*step(.55,h(vec2(floor(v.y*16.),3.)));vec3 c=texture2D(t,u).rgb;float l=dot(c,vec3(.3,.6,.1));c=mix(c,vec3(1.,.8,.55)*l,.22);c+=(h(floor(v*vec2(900.,340.)))-.5)*(.035+.6*bad);c*=.94+.06*sin(v.y*340.*6.2832);vec2 e=abs(v-.5)*2.;c*=1.-.28*dot(e*e,e*e)*.5;gl_FragColor=vec4(max(c,0.)*on+vec3(.008,.007,.006),1.);}',
    }),
  );
pic.position.set(...M.at(0, 0, 0.0005));
pic.quaternion.copy(M.q);
room.add(pic);
let shotAt = 0,
  eyeB = 0,
  bangAt = -99,
  bangP = [0, 0, -1];
const dirOf = (b, e = 0) => [Math.sin(b * DEG) * Math.cos(e), Math.sin(e), -Math.cos(b * DEG) * Math.cos(e)],
  V = new T.Vector3(),
  PV = new T.Vector3();
const torpDir = (t) => dirOf(t.b, Math.sin(S.time * 0.8 + t.ph * 2) * 0.05 * clamp(1.5 - t.eta / 60, 0.1, 1));
function watching() {
  const t = S.torps[0];
  if (S.mode === 'dock' || S.mode === 'paid') return t && t.eta < 11 ? t.b : 0;
  return t && (t.eta < 120 || S.on) ? t.b : S.nose;
}
function film(dt) {
  const w = watching();
  eyeB = wrap(eyeB + turnTo(eyeB, w) * (1 - Math.exp(-dt * (S.torps[0] ? 3.5 : 12))));
  const U = pic.material.uniforms;
  U.on.value = power() ? (S.mode === 'paid' ? Math.max(0.15, 1 - (S.time - S.at) / 5) : 1) : 0;
  U.k.value = (clock * 13) % 10;
  U.bad.value = Math.max(0, 1 - (S.time - (S.jolt?.at ?? -9)) / 0.7) * 0.9;
  if (!power() || clock - shotAt < 1 / 32) return;
  shotAt = clock;
  const dock = S.mode === 'dock' || S.mode === 'paid',
    u = X.u,
    c = X.cam,
    shake = S.g * 0.0009 + Math.max(0, 1 - (S.time - (S.jolt?.at ?? -9)) / 1.2) * 0.02 + (S.firing ? 0.002 : 0);
  V.set(...dirOf(eyeB)).add(PV.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(shake));
  c.position.set(0, 0, 0);
  c.up.set(0, 1, 0);
  c.lookAt(V);
  c.updateMatrixWorld();
  const e = c.matrixWorld.elements,
    ty = Math.tan((c.fov * DEG) / 2);
  u.r.value.set(e[0], e[1], e[2]);
  u.up.value.set(e[4], e[5], e[6]);
  u.f.value.set(-e[8], -e[9], -e[10]);
  u.tan.value.set(ty * c.aspect, ty);
  u.planet.value.set(70, -22, -(S.s + 165));
  u.moon.value.set(-8.2, 1.5, -(S.s - 889));
  u.time.value = clock;
  X.st.visible = dock;
  if (dock) {
    const q = S.port.p;
    X.st.position.set(q[0], q[1], -q[2] - 0.9);
    X.ring.rotation.z = clock * 0.05;
    X.leadM.visible = clock % 1 < 0.7;
    X.hatch.material.color.setHex(S.mode === 'paid' && S.time - S.at > 2 ? 0xffc070 : 0x1a0e05);
  }
  const I = X.lines;
  I.start();
  if (!dock) {
    // the others are only ever a light. One that moves, if you know where to look
    for (const s of S.ships) {
      if (s.known < 1 || s.kind === 'station') continue;
      const d = dirOf(bearing(S, s)),
        k = s.kind === 'patrol' ? 0.9 : 0.5;
      I.add(
        d.map((x) => x * 900),
        d.map((x, i) => x * 900 + (i === 1 ? 1.3 * k : 0)),
        [1, 0.9, 0.8],
        k,
        1.6,
      );
    }
    if (S.s < 60)
      I.add(
        [0, 0, -900],
        [0, clamp(40 / Math.max(1, Math.abs(S.s)), 1, 14), -900],
        [0.8, 1, 0.85],
        1,
        clamp(40 / Math.max(1, Math.abs(S.s)), 1.4, 14),
      );
    // grit going by, and only when you are moving
  }
  for (const t of S.torps) {
    const d = torpDir(t),
      z = clamp(34 / Math.max(0.4, t.eta), 1.2, 85),
      p = d.map((x) => x * 900);
    I.add([p[0], p[1] - z / 2, p[2]], [p[0], p[1] + z / 2, p[2]], [1, 0.97, 0.9], 1, z);
    I.add([p[0] - z * 2.2, p[1], p[2]], [p[0] + z * 2.2, p[1], p[2]], [1, 0.7, 0.4], 0.5, z * 0.16);
    if (S.firing) {
      // two turrets, hosing
      for (let i = 0; i < 64; i++) {
        const a = ((clock * 3.1 + i / 64) % 1) ** 1.6,
          m = i % 2 ? 1 : -1,
          w = Math.sin(clock * 9 + i * 0.25) * 22 * (1.2 - S.track) + Math.sin(i * 2.4) * 9,
          f = [e[0] * m * 26 - e[4] * 15, e[1] * m * 26 - e[5] * 15, e[2] * m * 26 - e[6] * 15],
          at = (q) =>
            [0, 1, 2].map((j) => f[j] * (1 - q) + p[j] * q + (j === 1 ? w * q : w * q * 0.7 * (j ? 0 : 1)) + (j === 2 ? -0 : 0));
        I.add(at(a), at(Math.min(1, a + 0.007 + 0.02 * a)), [1, 0.68, 0.28], 1, 0.75 * (1.15 - a));
      }
    }
  }
  if (S.slug || clock - (film.whip ?? -9) < 0.12)
    I.add([-900, 40, -500], [900, -60, -420], [0.8, 0.9, 1], clock - (film.whip ?? -9) < 0.12 ? 1 : 0, 2.4);
  if (S.time - S.flareAt < 14 && S.flareCold) {
    const q = S.time - S.flareAt;
    I.add(
      [60 + q * 9, -30 - q * 5, -500],
      [60 + q * 9, -26 - q * 5 + Math.random() * 4, -500],
      [1, 0.95, 0.8],
      1,
      6 + Math.random() * 4,
    );
  }
  I.end();
  const ba = clock - bangAt;
  X.bang.visible = ba < 1.6;
  if (X.bang.visible) {
    X.bang.position.set(...bangP.map((x) => x * 800));
    X.bang.scale.setScalar(20 + ba * 130);
    X.bang.material.opacity = Math.exp(-ba * 3.2);
  }
  const xr = ren.xr.enabled;
  ren.xr.enabled = false;
  ren.setRenderTarget(X.shot);
  ren.clear();
  ren.render(X.scene, c);
  ren.setRenderTarget(null);
  ren.xr.enabled = xr;
}
function seenAt(d) {
  PV.set(...d).applyMatrix4(X.cam.matrixWorldInverse);
  if (PV.z > -0.1) return null;
  PV.applyMatrix4(X.cam.projectionMatrix);
  return [(PV.x * MAIN.w) / 2, (PV.y * MAIN.h) / 2];
}
function drawMain(cur) {
  const { P, w, h } = MAIN,
    l = -w / 2 + 0.018,
    t = h / 2 - 0.016;
  // what was just said, so you never have to have caught it
  if (cur && (cur.kind !== 'far' || S.ear)) {
    const who = snd.who(cur.k),
      rows = wrapText(snd.text(cur.k), 58),
      col = cur.kind === 'ship' ? HOT : cur.kind === 'far' ? RED : GREEN;
    if (who)
      text.write(
        P,
        who + (cur.kind === 'far' ? ', OVERHEARD' : ''),
        0,
        -h / 2 + 0.032 + rows.length * 0.0235,
        0.0145,
        col,
        0.8,
        0.5,
      );
    rows.forEach((r, i) => text.write(P, r, 0, -h / 2 + 0.013 + (rows.length - i) * 0.0235, 0.0195, col, 1, 0.5));
  }
  if (!power()) {
    if (S.mode === 'dead') text.write(P, 'NO SIGNAL', 0, 0.02, 0.04, RED, 0.35 + 0.3 * beat(1.3), 0.5);
    return;
  }
  const dock = S.mode === 'dock';
  if (S.mode === 'paid') return;
  text.write(P, 'CAMERA ' + three(eyeB), l, t, 0.016, INK, 0.8);
  const f = S.torps[0];
  if (f) {
    const q = seenAt(torpDir(f)),
      on = S.track > 0.55;
    if (q && Math.abs(q[0]) < w / 2 - 0.05 && Math.abs(q[1]) < h / 2 - 0.05) {
      const z = 0.052 - 0.028 * S.track;
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          line(P, q[0] + a * z, q[1] + b * z, q[0] + a * z * 0.55, q[1] + b * z, on ? GREEN : RED, 1, 0.002);
          line(P, q[0] + a * z, q[1] + b * z, q[0] + a * z, q[1] + b * z * 0.55, on ? GREEN : RED, 1, 0.002);
        }
      text.write(P, f.eta > 60 ? mins(f.eta) : f.eta.toFixed(1), q[0], q[1] - z - 0.008, f.eta < 12 ? 0.04 : 0.024, RED, 1, 0.5);
    }
    text.write(P, 'TORPEDO', w / 2 - 0.018, t, 0.026, RED, beat(7), 1);
  }
  if (dock) {
    const q = S.port,
      far = q.p[2],
      p = seenAt([q.p[0], q.p[1], -Math.max(1, far)]),
      ok = q.off < 1.6,
      slow = q.v[2] < 2;
    for (const [a, b] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ])
      line(P, a * 0.012, b * 0.012, a * 0.05, b * 0.05, HOT, 1, 0.0018);
    if (p)
      for (const [a, b] of [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ])
        glassLine(MAIN, [p[0] + a * 0.012, p[1] + b * 0.012], [p[0] + a * 0.04, p[1] + b * 0.04], ok ? GREEN : INK, 1, 0.002);
    text.write(P, far.toFixed(far < 20 ? 1 : 0) + ' M', l, -h / 2 + 0.05, 0.03, HOT, 1);
    text.write(P, q.v[2].toFixed(1) + ' M/S', w / 2 - 0.018, -h / 2 + 0.05, 0.03, slow ? GREEN : far < 60 ? RED : HOT, 1, 1);
    text.write(P, ok ? 'LINED UP' : q.off.toFixed(1) + ' M OFF', l, -h / 2 + 0.078, 0.018, ok ? GREEN : INK, 1);
  }
}
// ---------- loose things. With the engine off they float. With it on they remember which way down is
const things = [];
{
  const lam = () => new T.MeshLambertMaterial({ vertexColors: true }),
    mk = (build, r, at) => {
      const g = new T.Group(),
        w = Weld();
      build(w);
      w.done(g, lam());
      g.position.set(...at);
      g.quaternion.random();
      room.add(g);
      things.push({
        g,
        r,
        v: new T.Vector3((Math.random() - 0.5) * 0.05, (Math.random() - 0.5) * 0.05, (Math.random() - 0.5) * 0.04),
        w: new T.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.7),
      });
    };
  mk(
    (w) => {
      w.tube(null, 0, 0, 0, 0.034, 0.075, [0.75, 0.72, 0.62], 18);
      w.tube(null, 0, 0, 0.035, 0.029, 0.01, [0.12, 0.06, 0.03], 18);
      w.put(
        new T.TorusGeometry(0.022, 0.005, 6, 12),
        [0.75, 0.72, 0.62],
        new T.Matrix4().makeTranslation(0.04, 0, 0).multiply(new T.Matrix4().makeRotationX(Math.PI / 2)),
      );
    },
    0.04,
    [-0.34, 0.02, -0.3],
  );
  mk(
    (w) => {
      w.box(null, 0, 0, 0, 0.014, 0.15, 0.006, STEEL);
      w.put(new T.TorusGeometry(0.014, 0.005, 6, 12), STEEL, new T.Matrix4().makeTranslation(0, 0.085, 0));
      w.put(new T.TorusGeometry(0.014, 0.005, 6, 9, 4.4), STEEL, new T.Matrix4().makeTranslation(0, -0.085, 0));
    },
    0.05,
    [0.42, 0.2, -0.36],
  );
  mk(
    (w) => (
      w.tube(null, 0, 0, 0, 0.0045, 0.12, [0.7, 0.35, 0.05], 8),
      w.tube(null, 0, 0, 0.064, 0.001, 0.01, [0.1, 0.1, 0.1], 8, 0.0045)
    ),
    0.02,
    [0.2, -0.02, -0.28],
  );
  mk(
    (w) => (
      w.tube(null, 0, 0, 0, 0.036, 0.03, [0.42, 0.42, 0.44], 22),
      w.tube(null, 0, 0, 0, 0.02, 0.032, [0.08, 0.07, 0.06], 18)
    ),
    0.035,
    [-0.5, 0.36, -0.2],
  );
  // a photograph, and a little plastic animal somebody gave you
  mk(
    (w) => (
      w.box(null, 0, 0, 0, 0.09, 0.07, 0.0012, [0.8, 0.78, 0.7]),
      w.box(null, 0, 0.004, 0.0008, 0.078, 0.05, 0.0006, [0.2, 0.32, 0.42]),
      w.box(null, 0, -0.01, 0.0014, 0.078, 0.02, 0.0004, [0.5, 0.42, 0.25])
    ),
    0.03,
    [0.5, 0.06, -0.14],
  );
  mk(
    (w) => {
      const c = [0.16, 0.42, 0.2];
      w.box(null, 0, 0, 0, 0.05, 0.026, 0.022, c);
      w.box(null, 0.032, 0.02, 0, 0.03, 0.016, 0.015, c, 0, 0.4);
      w.box(null, -0.038, 0.003, 0, 0.04, 0.009, 0.009, c, 0, -0.2);
      for (const a of [-0.014, 0.014]) for (const b of [-0.007, 0.007]) w.box(null, a, -0.02, b, 0.009, 0.02, 0.007, c);
    },
    0.03,
    [0.08, 0.2, -0.46],
  );
  for (let i = 0; i < 6; i++)
    mk((w) => (w.tube(null, 0, 0, 0.008, 0.006, 0.004, STEEL, 6), w.tube(null, 0, 0, 0, 0.003, 0.016, STEEL, 8)), 0.01, [
      (Math.random() - 0.5) * 1.2,
      Math.random() * 0.5,
      -0.5 + Math.random() * 0.4,
    ]);
}
D.props = {
  take(o) {
    if (!o.p || o.i === 2) return;
    let best = null;
    for (const t of things) {
      V.copy(t.g.position);
      const d = V.x - o.p[0],
        e = V.y - o.p[1],
        f = V.z - o.p[2],
        a = d * o.d[0] + e * o.d[1] + f * o.d[2],
        m = Math.hypot(d - o.d[0] * a, e - o.d[1] * a, f - o.d[2] * a);
      if (a > -0.05 && a < 0.9 && m < t.r + 0.035 && (!best || a < best.a)) best = { t, a };
    }
    if (best) ((o.thing = best.t), (best.t.by = o), D.buzz(o, 0.4, 20));
  },
  drop(o) {
    if (o.thing) o.thing.by = null;
    o.thing = null;
  },
};
const DV = new T.Vector3(),
  DQ = new T.Quaternion();
function float(dt) {
  const pull = Math.min(9, S.g * 2.2),
    sh = S.shoveAt && S.time - S.shoveAt < 0.35 ? S.shove : null,
    j = S.jolt && S.time - S.jolt.at < dt * 1.5 ? S.jolt.n : 0;
  for (const t of things) {
    const p = t.g.position,
      v = t.v;
    if (t.by?.p) {
      DV.set(...t.by.p)
        .add(V.set(...t.by.d).multiplyScalar(0.1))
        .sub(p);
      v.copy(DV).multiplyScalar(Math.min(14, 1 / Math.max(dt, 0.005)));
      v.clampLength(0, 4);
    } else {
      v.z += pull * dt;
      if (sh) ((v.x -= sh[0] * 3.2 * dt), (v.y -= sh[1] * 3.2 * dt));
      if (j) v.add(DV.randomDirection().multiplyScalar(j * 1.1));
      // everything not bolted down heads for the hole
      for (const h of S.holes) {
        const q = HOLES[h.i].p;
        DV.set(q[0] - p.x, q[1] - p.y, q[2] - p.z);
        const D2 = Math.max(0.05, DV.lengthSq());
        v.addScaledVector(DV, (dt * 0.22) / (D2 * Math.sqrt(D2)));
      }
      v.multiplyScalar(Math.exp(-dt * 0.06));
      v.clampLength(0, 3.4);
    }
    p.addScaledVector(v, dt);
    // walls, and your face
    const hit = (a, n) => {
      if (Math.abs(v[a]) > 0.35 && clock > (t.tick ?? 0)) {
        t.tick = clock + 0.12;
        snd.thud(1200 + Math.random() * 2500, 0.05, Math.min(0.7, Math.abs(v[a]) * 0.3), 'bandpass', 5);
      }
      v[a] *= -0.42;
      p[a] = n;
      t.w.multiplyScalar(0.8).add(DV.randomDirection().multiplyScalar(0.5));
    };
    if (p.z > 1.6) hit('z', 1.6);
    if (p.z < -0.82) hit('z', -0.82);
    if (p.y < -0.9) hit('y', -0.9);
    const R2 = Math.hypot(p.x / 0.92, (p.y - 0.05) / 0.88);
    if (R2 > 1) {
      const nx = p.x / 0.92 / R2,
        ny = (p.y - 0.05) / 0.88 / R2,
        d = v.x * nx + v.y * ny;
      if (d > 0.35 && clock > (t.tick ?? 0))
        ((t.tick = clock + 0.12), snd.thud(1500 + Math.random() * 2500, 0.05, Math.min(0.7, d * 0.3), 'bandpass', 5));
      if (d > 0) ((v.x -= nx * d * 1.4), (v.y -= ny * d * 1.4));
      p.x /= R2;
      p.y = 0.05 + (p.y - 0.05) / R2;
    }
    const d = p.length();
    if (d < 0.24 && !t.by) {
      DV.copy(p).multiplyScalar(1 / (d || 1));
      p.copy(DV).multiplyScalar(0.24);
      const c = v.dot(DV);
      if (c < 0) v.addScaledVector(DV, -c * 1.3);
    }
    const a = t.w.length();
    if (a > 0.01 && !t.by) t.g.quaternion.premultiply(DQ.setFromAxisAngle(DV.copy(t.w).multiplyScalar(1 / a), a * dt));
  }
}
// ---------- frost, breath, grit from a hit
const frost = [MAIN, WATER, WORDS, ROUTE, VITAL, GAUGE].map((s, i) => {
  const m = new T.Mesh(
    new T.PlaneGeometry(s.w, s.h),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { k: { value: 0 }, a: { value: s.w / s.h }, o: { value: i * 3.7 } },
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'uniform float k,a,o;varying vec2 v;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+o)*43758.5453);}float n(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}void main(){vec2 p=(v-.5)*vec2(a,1.);vec2 e=.5*vec2(a,1.)-abs(p);float d=min(e.x,e.y)*2.,c=n(p*9.)*.5+n(p*27.)*.3+n(p*80.)*.2,fe=min(abs(n(p*70.+n(p*21.)*9.)-.5),abs(n(p*140.-n(p*33.)*7.)-.5)*1.3)*2.;float g=smoothstep(0.,.35,k*1.15-d*.95-c*.35);gl_FragColor=vec4(vec3(.72,.82,.92)*(.35+.65*pow(1.-fe,3.)),g*(.22+.4*pow(1.-fe,3.)));}',
    }),
  );
  m.position.set(...s.P.at(s.x, s.y, 0.006));
  m.quaternion.copy(s.P.q);
  m.renderOrder = 6;
  room.add(m);
  return m;
});
const puffG = new T.BufferGeometry(),
  NP = 260,
  pp = new Float32Array(NP * 3),
  pc = new Float32Array(NP * 4),
  puffs = Array.from({ length: NP }, () => ({ p: [0, 0, 0], v: [0, 0, 0], t: 1e9, life: 1, s: 0.01, c: [1, 1, 1], a: 0 }));
puffG.setAttribute('position', new T.BufferAttribute(pp, 3).setUsage(T.DynamicDrawUsage));
puffG.setAttribute('c', new T.BufferAttribute(pc, 4).setUsage(T.DynamicDrawUsage));
const cloud = new T.Points(
  puffG,
  new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader:
      'attribute vec4 c;varying vec4 k;void main(){k=c;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=min(160.,fract(c.a)*900./-p.z);gl_Position=projectionMatrix*p;}',
    fragmentShader:
      'varying vec4 k;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(k.rgb*pow(max(0.,1.-d),1.6),1.);}',
  }),
);
cloud.frustumCulled = false;
cloud.renderOrder = 7;
room.add(cloud);
let np = 0;
const emit = (p, v, life, s, c) => Object.assign(puffs[(np = (np + 1) % NP)], { p: [...p], v: [...v], t: 0, life, s, c });
function dust(dt) {
  if (S.temp < 6 && S.mode !== 'dead') {
    const r = 0.22 + 0.5 * fear(),
      ph = (clock * r) % 1;
    if (ph > 0.5 && ph < 0.72 && Math.random() < dt * 34) {
      const k = clamp((6 - S.temp) / 14, 0, 1) * 0.05;
      emit(
        [(Math.random() - 0.5) * 0.02, -0.09, -0.1],
        [(Math.random() - 0.5) * 0.05, -0.02 + Math.random() * 0.03, -0.17 - Math.random() * 0.1],
        1.7,
        0.05,
        [k, k, k * 1.08],
      );
    }
  }
  for (const h of S.holes) {
    const q = HOLES[h.i];
    // cabin air, going out
    if (Math.random() < dt * 22) {
      const a = [
        q.p[0] + q.n.x * 0.35 + (Math.random() - 0.5) * 0.3,
        q.p[1] + q.n.y * 0.35 + (Math.random() - 0.5) * 0.3,
        q.p[2] + (Math.random() - 0.5) * 0.3,
      ];
      emit(a, [(q.p[0] - a[0]) * 2.4, (q.p[1] - a[1]) * 2.4, (q.p[2] - a[2]) * 2.4], 0.4, 0.006, [0.35, 0.35, 0.38]);
    }
  }
  puffs.forEach((q, i) => {
    q.t += dt;
    const f = q.t / q.life,
      on = f < 1 ? Math.sin(Math.PI * Math.min(1, f * 1.0)) : 0;
    for (let k = 0; k < 3; k++) {
      q.v[k] *= Math.exp(-dt * 0.9);
      q.p[k] += q.v[k] * dt + (k === 2 ? S.g * 0.3 * dt * f : 0);
      pp[i * 3 + k] = on ? q.p[k] : 99;
      pc[i * 4 + k] = q.c[k] * on;
    }
    pc[i * 4 + 3] = Math.min(0.98, q.s * (1 + f * 1.5));
  });
  puffG.attributes.position.needsUpdate = puffG.attributes.c.needsUpdate = true;
}
const fear = () =>
  S.mode === 'dead'
    ? 0
    : clamp(
        (S.torps[0] ? (S.torps[0].eta < 15 ? 0.7 : 0.35) : 0) +
          (S.holes.length ? 0.35 : 0) +
          S.strain * 0.7 +
          (S.juiced > 60 ? 0.3 : 0) +
          (S.g > 3 ? 0.3 : 0) +
          (S.temp < 0 ? -S.temp / 40 : 0) +
          (S.worst || 0) * 0.15,
        0,
        1,
      );
const strips = [-1, 1].map((m) => {
  const l = new T.PointLight(0xff8a30, 0, 1.7, 1.5),
    t = new T.Mesh(new T.BoxGeometry(0.016, 0.42, 0.012), new T.MeshBasicMaterial({ color: 0 }));
  l.position.set(...M.at(m * 0.74, 0, 0.16));
  t.position.set(...M.at(m * 0.71, 0, 0.011));
  t.quaternion.copy(M.q);
  room.add(l, t);
  return { l, t, v: 0, c: new T.Color(1, 0.5, 0.18) };
});
// ---------- one frame
let prev = performance.now(),
  shake = 0,
  flick = 1,
  patched = new Set();
function frame(now) {
  const dt = Math.min(0.05, (now - prev) / 1000 || 0);
  prev = now;
  clock += dt;
  D.clock = clock;
  if (ren.xr.isPresenting && !placed && ren.xr.getCamera().cameras.length && clock - enterAt > 0.3) {
    recentre();
    placed = true;
  }
  if (started) tick(S, dt);
  for (const x of S.ev.splice(0)) {
    if (x.startsWith('v:')) {
      if (x === 'v:h1' || x === 'v:h5') snd.quiet();
      snd.say(x.slice(2));
      continue;
    }
    snd.play(x);
    const k = { slug: 1.6, hit: 2.4, frag: 0.8, bump: 1.4, clamps: 1, puff: 0.35, cut: 0.3, trip: 0.3, wreck: 3 }[x];
    if (k) ((shake = Math.max(shake, k)), D.buzzAll(Math.min(1, k * 0.7), 60 + k * 150));
    if (x === 'kill' || x === 'burst' || x === 'hit') ((bangAt = clock), (bangP = dirOf(S.lastB ?? eyeB)));
    if (x === 'whip') film.whip = clock;
    if (x === 'patch') for (const h of HOLES) if (h.g.visible && !S.holes.some((q) => q.i === h.i)) patched.add(h.i);
    if (x === 'newrun' || x === 'restart') (patched.clear(), (lobes.length = 0), snd.quiet());
    if (x === 'slug' || x === 'hit' || x === 'frag')
      for (const h of S.holes)
        if (S.time - h.at < 0.1)
          for (let i = 0; i < 26; i++) {
            const q = HOLES[h.i];
            emit(
              q.p,
              [
                q.n.x * (0.6 + Math.random() * 2.4) + (Math.random() - 0.5),
                q.n.y * (0.6 + Math.random() * 2.4) + (Math.random() - 0.5),
                (Math.random() - 0.5) * 1.4,
              ],
              0.5 + Math.random(),
              0.008,
              [1, 0.55 + Math.random() * 0.3, 0.2],
            );
          }
  }
  if (S.torps[0]) S.lastB = S.torps[0].b;
  const cur = snd.talk(
    clock,
    S.ear && S.ear.c.kind !== 'torpedo' ? clamp(1.15 - S.ear.off / 9, 0, 1) * clamp(0.35 + S.ear.n, 0.3, 1) : 0,
  );
  ink.start();
  text.start();
  for (const c of Object.values(ctl)) c.pose?.(c, dt);
  D.hands(recentre);
  for (const h of HOLES) {
    const o = S.holes.find((q) => q.i === h.i),
      c = ctl['hole' + h.i],
      b = beams[h.i];
    h.g.visible = b.visible = !!o;
    h.pg.visible = patched.has(h.i) && !o;
    if (!o) {
      c.held = false;
      continue;
    }
    if (c.held) {
      act(S, 'patch', { i: h.i, dt });
      disc(h.P, 0, 0, 0.06, GREEN, 1, 0.005, Math.max(3, Math.round(28 * o.done)), 0.02);
      D.buzzAll(0.15, 10);
    }
    if (S.mode !== 'dead') D.halo(c, GREEN, beat(7), 0.004);
    // straight through, for a slug. Otherwise the sun picks its own way
    const to =
      o.why === 'slug' && S.holes.some((q) => q.i === (h.i + 5) % 10)
        ? HOLES[(h.i + 5) % 10].p
        : [-h.p[0] * 0.8, h.p[1] - 0.75, h.p[2] + 0.35];
    b.position.set(...h.p);
    V.set(h.p[0] - to[0], h.p[1] - to[1], h.p[2] - to[2]);
    b.scale.set(1, V.length(), 1);
    b.quaternion.setFromUnitVectors(DV.set(0, 1, 0), V.normalize());
    b.material.uniforms.k.value = 0.8 + 0.2 * Math.sin(clock * 3 + h.i);
  }
  const a = advice();
  if (power()) {
    drawWater();
    drawRoute();
  }
  drawWords(a);
  drawVital();
  drawGauge();
  drawPlot();
  drawMain(cur);
  if (a[2] && ctl[a[2]] && started) {
    const c = ctl[a[2]];
    D.halo(c, GREEN, 0.4 + 0.6 * beat(5));
    if (c.lid && !c.open) D.halo(c, GREEN, beat(5), 0.012);
  }
  for (const k in S.trip) if (S.trip[k]) D.halo(ctl['b_' + k], RED, beat(9), 0.002);
  ink.end();
  text.end();
  float(dt);
  dust(dt);
  const f = clamp((1 - S.temp) / 17, 0, 1);
  frost.forEach((m, i) => {
    m.visible = f > 0.01;
    m.material.uniforms.k.value = f * (i ? 1 : 0.75);
  });
  // ---------- light. A cold ship is lit by its screens and nothing else
  const p = power() ? 1 : 0,
    lampOn = p * (S.reactor ? 1 : 0.05),
    bad =
      p &&
      (S.torps[0]
        ? S.torps[0].eta < 12
          ? 3
          : 2
        : S.holes.length
          ? 2
          : S.sol > 0.5
            ? 2
            : S.ships.some((c) => c.state === 'hostile') && S.mode === 'run'
              ? 1
              : 0);
  flick += ((shake > 0.4 && Math.random() < 0.5 ? 0.15 : 1) - flick) * Math.min(1, dt * 30);
  shake *= Math.exp(-dt * 3);
  bulb.intensity += (lampOn * 1.6 * flick - bulb.intensity) * Math.min(1, dt * 6);
  sky.intensity += ((0.14 + 0.5 * lampOn) * (0.4 + 0.6 * flick) - sky.intensity) * Math.min(1, dt * 6);
  screenL.intensity = p * 0.75 * flick;
  for (const s of strips) {
    const pulse = bad > 1 ? 0.5 + 0.5 * Math.sin(clock * (bad > 2 ? 12 : 5)) : 1,
      k = 1 - Math.exp(-dt * 8);
    s.v += ((bad ? 1.5 * pulse : lampOn * 0.6) - s.v) * k;
    const [x, y, z] = bad ? [1, 0.07, 0.05] : [1, 0.52, 0.17];
    s.c.r += (x - s.c.r) * k;
    s.c.g += (y - s.c.g) * k;
    s.c.b += (z - s.c.b) * k;
    s.l.color.copy(s.c);
    s.l.intensity = s.v * 1.3 * flick;
    s.t.material.color.copy(s.c).multiplyScalar(0.02 + Math.min(1, s.v * 1.3) * flick);
  }
  const j = (shake * 0.004 + S.g * 0.00035) * (ren.xr.isPresenting ? 0.7 : 1);
  scene.position.set((Math.random() - 0.5) * j, (Math.random() - 0.5) * j, 0);
  const e = S.ear,
    F0 = fear();
  snd.steady(
    {
      hum: {
        spool: S.mode === 'dead' ? 0 : S.heat,
        silent: !S.reactor,
        pumps: S.reactor && S.mode !== 'dead',
        push: Math.min(1, S.g / 5),
        gun: S.firing > 0,
        ear:
          power() && works(S, 'dish')
            ? {
                hiss: 0.18 + 0.5 * Math.min(1, S.g * 0.4),
                drive: e?.c.kind === 'patrol' ? e.n * 0.35 : 0,
                screw: e?.c.kind === 'torpedo' ? e.n : 0,
              }
            : null,
        torpedo: S.torps[0] && S.mode !== 'dead' && S.torps[0].eta < 90 ? Math.min(12, S.torps[0].eta) : null,
      },
      leak: S.mode === 'dead' ? 0 : S.holes.length,
      dead: S.mode === 'dead',
      fans: S.reactor ? 1 : 0,
      fear: F0,
      time: clock,
      dread: S.mode === 'run' ? clamp((S.worst || 0) * 0.8 + (S.torps.length ? 0.4 : 0), 0, 1) : S.torps.length ? 0.6 : 0.05,
      pulse: F0 > 0.3 ? F0 : 0,
      creak: Math.abs((S.reactor ? 21 : -20) - S.temp) > 12,
    },
    dt,
  );
  film(dt);
  ren.render(scene, cam);
}
let placed = false,
  enterAt = 0,
  started = false;
function recentre() {
  const p = new T.Vector3(),
    d = new T.Vector3();
  cam.getWorldPosition(p);
  cam.getWorldDirection(d);
  room.position.copy(p);
  room.rotation.set(0, Math.atan2(-d.x, -d.z), 0);
  room.updateMatrixWorld(true);
}
// ---------- a flat screen: the mouse is your hand, and dragging empty space turns your head
let look = null,
  yaw = 0,
  pitch = -0.2;
const mouse = D.mouse,
  spot = (e) => {
    mouse.x = (e.clientX / innerWidth) * 2 - 1;
    mouse.y = 1 - (e.clientY / innerHeight) * 2;
  };
el.addEventListener('pointerdown', (e) => {
  if (ren.xr.isPresenting) return;
  snd.start();
  started = true;
  el.setPointerCapture(e.pointerId);
  spot(e);
  ink.start();
  D.hands(recentre);
  if (e.button === 0 && mouse.hot) D.press(mouse);
  else look = [e.clientX, e.clientY];
});
el.addEventListener('pointermove', (e) => {
  if (look) {
    yaw = clamp(yaw + (e.clientX - look[0]) * 0.003, -1.6, 1.6);
    pitch = clamp(pitch + (e.clientY - look[1]) * 0.003, -1.1, 0.9);
    look = [e.clientX, e.clientY];
    cam.rotation.set(pitch, yaw, 0, 'YXZ');
    cam.updateMatrixWorld();
  }
  spot(e);
});
const up = () => {
  look = null;
  D.release(mouse);
};
el.addEventListener('pointerup', up);
el.addEventListener('pointercancel', up);
el.addEventListener('contextmenu', (e) => e.preventDefault());
function size() {
  if (ren.xr.isPresenting) return;
  const a = innerWidth / innerHeight;
  ren.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  ren.setSize(innerWidth, innerHeight);
  cam.aspect = a;
  cam.fov = a > 1.2 ? 76 : 94;
  cam.position.set(0, 0, 0);
  cam.rotation.set(pitch, yaw, 0, 'YXZ');
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
}
addEventListener('resize', size);
size();
const btn = document.getElementById('vr'),
  note = document.getElementById('note');
(async () => {
  const ok = await navigator.xr?.isSessionSupported('immersive-vr').catch(() => false);
  btn.hidden = !ok;
  note.textContent = ok ? '' : 'Made for a headset. Here, click to work things and drag to look round. Sound on.';
  note.hidden = ok;
})();
btn.onclick = async () => {
  snd.start();
  try {
    const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'hand-tracking'] });
    enterAt = clock;
    placed = false;
    started = true;
    s.addEventListener('end', () => {
      document.body.classList.remove('xr');
      room.position.set(0, 0, 0);
      room.rotation.set(0, 0, 0);
      started = false;
      setTimeout(size, 50);
    });
    s.addEventListener('visibilitychange', () => (started = s.visibilityState !== 'hidden'));
    document.body.classList.add('xr');
    await ren.xr.setSession(s);
  } catch (e) {
    note.hidden = false;
    note.textContent = 'VR did not start: ' + e.message;
  }
};
function letters() {
  const t = text.m.material.uniforms.t.value,
    g = t.image.getContext('2d');
  g.clearRect(0, 0, t.image.width, t.image.height);
  g.font = '64px ' + FONT;
  g.fillStyle = '#fff';
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  for (let i = 0; i < 96; i++)
    g.fillText(i === 95 ? '°' : String.fromCharCode(32 + i), (i % 16) * 40 + 20, ((i / 16) | 0) * 72 + 38);
  t.needsUpdate = true;
}
(async () => {
  try {
    await document.fonts.load('44px "Share Tech Mono"');
  } catch {}
  letters();
  plain.start();
  for (const [P, t, x, y, h, c, al] of D.tags) plain.write(P, t, x, y, h, c, 0.92, al, 0.001);
  plain.end();
  ren.setAnimationLoop(frame);
})();
if (location.hash === '#test')
  window.G_ = {
    get S() {
      return S;
    },
    ctl,
    D,
    ptrs: D.ptrs,
    room,
    things,
    act: (n, v) => act(S, n, v),
    tick: (t) => {
      for (let i = 0; i < t * 30; i++) tick(S, 1 / 30);
    },
    go: (v = true) => (started = v),
    advice,
    get pit() {
      return room.position.toArray();
    },
    info: () => ren.info.render,
    look(y, p) {
      yaw = y;
      pitch = p;
      size();
    },
  };
