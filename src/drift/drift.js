// DRIFT: the cabin. No window, no camera. Everything you know comes through the dish and the screens.
import { T, FONT, Lines, Glyphs, Panel, Weld } from '../can/kit.js';
import { worn, hose } from '../can/dress.js';
import { cabin } from './module.js';
import { Deck, TAU, DEG, clamp, STEEL, KNOB, REDP, BONE, INK, GREEN } from '../run/deck.js';
import * as snd from './voice.js';
import {
  BINS,
  noise,
  create,
  act,
  tick,
  save,
  shine,
  me,
  range,
  bearing,
  works,
  bodies,
  list,
  turnTo,
  wrap,
  sub,
  len,
  bear,
  R,
  DAY,
  AU,
} from './world.js';
// the screens have three colours and nothing else
const WHITE = [1, 0.97, 0.92],
  TEAL = [0.45, 1, 0.9],
  RED = [1, 0.18, 0.22],
  DIM = [0.14, 0.32, 0.29],
  HULL = [0.07, 0.073, 0.08],
  PLATE = [0.105, 0.12, 0.145];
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
const KEEP = 'drift-1';
let kept = null;
try {
  kept = JSON.parse(localStorage.getItem(KEEP));
} catch {}
const keep = (v) => {
  try {
    v ? localStorage.setItem(KEEP, JSON.stringify(v)) : localStorage.removeItem(KEEP);
  } catch {}
};
let S = create(kept),
  clock = 0;
S.kept = kept;
const sky = new T.HemisphereLight(0xa8c0e0, 0x1a0f08, 0.3),
  bulb = new T.PointLight(0xfff0dc, 0, 4, 1.4),
  screenL = new T.PointLight(0xb8d8e0, 0, 2.2, 1.5),
  aft = new T.PointLight(0xfff0dc, 0, 3, 1.4);
aft.position.set(0.5, 0.75, 1.0);
bulb.position.set(-0.5, 0.75, -0.2);
screenL.position.set(0, 0.05, -0.45);
room.add(sky, bulb, screenL, aft);
// ---------- surfaces. Three tall displays across the front, a warning strip above them, a pedestal of buttons below, a console either side
const PL = Panel([-0.47, 0.04, -0.6], 0.08, 0.55),
  PC = Panel([0, 0.06, -0.76], 0.08, 0),
  PR = Panel([0.47, 0.04, -0.6], 0.08, -0.55),
  G = Panel([0, 0.4, -0.7], 0.55, 0), // the glareshield, with the warning lights
  PP = Panel([0, -0.37, -0.47], -0.95, 0), // the pedestal
  SL = Panel([-0.46, -0.33, -0.17], -1.0, 0.25), // left console: power and the drive
  SR = Panel([0.46, -0.33, -0.17], -1.0, -0.25), // right console: the thrusters
  B = Panel([0, 0.2, 1.55], 0, Math.PI); // behind you, facing forward
// ---------- every screen is drawn flat into one picture, then shown on the glass a dot at a time
const AW = 3,
  AH = 1.5,
  PX = AW / 2048;
const atlas = new T.Scene(),
  ocam = new T.OrthographicCamera(-AW / 2, AW / 2, AH / 2, -AH / 2, 0.1, 10),
  rt = new T.WebGLRenderTarget(2048, 1024, {
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
    magFilter: T.LinearFilter,
  });
ocam.position.z = 1;
function screen(name, P, x, y, w, h, tx, ty) {
  const nw = Math.round(w / PX),
    nh = Math.round(h / PX);
  w = nw * PX;
  h = nh * PX;
  const ax = -AW / 2 + tx * PX + w / 2,
    ay = -AH / 2 + ty * PX + h / 2;
  return {
    name,
    P,
    x,
    y,
    w,
    h,
    nw,
    nh,
    A: Panel([ax, ay, 0], 0, 0),
    r: [(tx * PX) / AW, (ty * PX) / AH, ((tx + nw) * PX) / AW, ((ty + nh) * PX) / AH],
  };
}
// the three displays, and the log behind you. Each display screen sits to one side of its housing, the button stack on the other
const MW = 0.3,
  MH = 0.38,
  SCL = screen('mfdl', PL, 0.04, 0.02, MW, MH, 0, 0),
  SCC = screen('mfdc', PC, -0.04, 0.02, MW, MH, 230, 0),
  SCR = screen('mfdr', PR, -0.04, 0.02, MW, MH, 460, 0),
  LOG = screen('log', B, 0, 0, 0.62, 0.42, 1230, 0),
  SCREENS = [SCL, SCC, SCR, LOG];
for (const s of [SCL, SCR, LOG]) s.bg = [0.012, 0.04, 0.06];
SCC.bg = [0.004, 0.014, 0.02];
const LCD = {
  vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  // one sample per dot, split into red, green and blue stripes with dark gaps. Far off, the stripes blur into an even glow rather than shimmer
  fragmentShader: `uniform sampler2D map;uniform vec4 r;uniform vec2 n;uniform float on;uniform vec3 bg;varying vec2 v;
void main(){vec2 px=v*n,f=fract(px),c=floor(px)+.5;vec2 uv=r.xy+(r.zw-r.xy)*c/n,u2=r.xy+(r.zw-r.xy)*v;
vec3 k=textureLod(map,u2,0.).rgb;
vec2 o=vec2(.0012,0.);
vec3 g=vec3(textureLod(map,u2+o,2.5).r,textureLod(map,u2,2.5).g,textureLod(map,u2-o,2.5).b)*.5+textureLod(map,u2,4.6).rgb*.55;
float s=f.x*3.;
vec3 m=vec3(smoothstep(0.,.18,s)*smoothstep(1.,.82,s),smoothstep(1.,1.18,s)*smoothstep(2.,1.82,s),smoothstep(2.,2.18,s)*smoothstep(3.,2.82,s));
m*=smoothstep(.05,.18,f.y)*smoothstep(.95,.82,f.y);
float w=max(fwidth(px.x),fwidth(px.y));m=mix(m,vec3(.33),clamp((w-.3)/.45,0.,1.));m=mix(vec3(1.),m*3.,.3);
vec3 off=vec3(.006,.011,.013)*(m.r+m.g+m.b)+vec3(.006,.009,.01)*(1.-v.y);
gl_FragColor=vec4((k*m*1.25+g*.3+off+bg*(.8+.2*v.y))*on,1.);}`,
};
const glassOf = new Map();
for (const s of SCREENS) s.z = s.P === B ? 0.0025 : 0.0248;
for (const s of SCREENS) {
  const m = new T.Mesh(
    new T.PlaneGeometry(s.w, s.h),
    new T.ShaderMaterial({
      ...LCD,
      uniforms: {
        bg: { value: new T.Vector3(...(s.bg ?? [0, 0, 0])) },
        map: { value: rt.texture },
        r: { value: new T.Vector4(...s.r) },
        n: { value: new T.Vector2(s.nw, s.nh) },
        on: { value: 1 },
      },
    }),
  );
  m.position.set(...s.P.at(s.x, s.y, s.z));
  m.quaternion.copy(s.P.q);
  room.add(m);
  glassOf.set(s, m);
}
// what goes on them
const ink = Lines(14000, atlas),
  text = Glyphs(3200, atlas, true),
  dark = Glyphs(300, atlas, false); // black letters, on a lit box
dark.m.renderOrder = 6;
const ln = (s, x1, y1, x2, y2, c, al = 1, w = 0.0015) => ink.add(s.A.at(x1, y1), s.A.at(x2, y2), c, al, w),
  tx = (s, t, x, y, h, c, al = 1, a = 0) => text.write(s.A, t, x, y, h, c, al, a, 0),
  fill = (s, x, y, w, h, c, al = 1) => ink.add(s.A.at(x - w / 2, y), s.A.at(x + w / 2, y), c, al, h),
  rect = (s, x, y, w, h, c, al = 1, wd = 0.0015) => {
    ln(s, x - w / 2, y - h / 2, x + w / 2, y - h / 2, c, al, wd);
    ln(s, x + w / 2, y - h / 2, x + w / 2, y + h / 2, c, al, wd);
    ln(s, x + w / 2, y + h / 2, x - w / 2, y + h / 2, c, al, wd);
    ln(s, x - w / 2, y + h / 2, x - w / 2, y - h / 2, c, al, wd);
  },
  // a word in a lit box, the way these screens say anything that matters
  badge = (s, t, x, y, h, c, a = 0) => {
    const w = t.length * h * 0.556 + h * 0.8,
      cx = x - w * a + w / 2;
    fill(s, cx, y - h / 2, w, h * 1.35, c);
    dark.write(s.A, t, cx - (w - h * 0.8) / 2, y, h, [0, 0, 0], 1, 0, 0.001);
    return w;
  },
  corners = (s, x, y, w, h, c, al = 1, k = 0.25, wd = 0.0015) => {
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        const X = x + (a * w) / 2,
          Y = y + (b * h) / 2;
        ln(s, X, Y, X - a * w * k, Y, c, al, wd);
        ln(s, X, Y, X, Y - b * h * k, c, al, wd);
      }
  },
  diamond = (s, x, y, r, c, al = 1, solid = false) => {
    if (solid)
      for (let i = -3; i <= 3; i++)
        ln(
          s,
          x - r * (1 - Math.abs(i) / 3.5),
          y + (i * r) / 3.5,
          x + r * (1 - Math.abs(i) / 3.5),
          y + (i * r) / 3.5,
          c,
          al,
          (r / 3.5) * 1.3,
        );
    const p = [
      [x, y + r],
      [x + r, y],
      [x, y - r],
      [x - r, y],
    ];
    for (let i = 0; i < 4; i++) ln(s, ...p[i], ...p[(i + 1) % 4], c, al);
  },
  chevron = (s, x, y, r, c, al = 1, down = true) => {
    const m = down ? 1 : -1;
    ln(s, x - r, y + m * r * 0.6, x, y - m * r * 0.4, c, al, 0.003);
    ln(s, x, y - m * r * 0.4, x + r, y + m * r * 0.6, c, al, 0.003);
  },
  ring = (s, x, y, r, c, al = 1, n = 32, dash = false) => {
    for (let i = 0; i < n; i++) {
      if (dash && i % 2) continue;
      const a = (i / n) * TAU,
        b = ((i + 1) / n) * TAU;
      ln(s, x + Math.cos(a) * r, y + Math.sin(a) * r, x + Math.cos(b) * r, y + Math.sin(b) * r, c, al);
    }
  },
  bar = (s, x, y, w, h, k, c, n = 12) => {
    const cw = w / n;
    for (let i = 0; i < n; i++) {
      const lit = i < Math.round(k * n);
      fill(s, x + cw * (i + 0.5), y, cw * 0.72, h, lit ? c : DIM, lit ? 1 : 0.5);
    }
  };
// lines that stop at the edge of the glass
function clip(s, a, b, c, al = 1, w = 0.0015, mx = 0.006) {
  let t0 = 0,
    t1 = 1;
  for (const i of [0, 1])
    for (const m of [-1, 1]) {
      const p = m * (b[i] - a[i]),
        q = (i ? s.h : s.w) / 2 - mx - m * a[i];
      if (Math.abs(p) < 1e-12) {
        if (q < 0) return;
      } else if (p > 0) t1 = Math.min(t1, q / p);
      else t0 = Math.max(t0, q / p);
    }
  if (t0 < t1)
    ln(s, a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0, a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1, c, al, w);
}
// the waterfall: every row the dish has heard, newest at the top
const wf = new Uint8Array(BINS * 96),
  wtex = new T.DataTexture(wf, BINS, 96, T.RedFormat, T.UnsignedByteType);
wtex.wrapS = T.RepeatWrapping;
wtex.magFilter = wtex.minFilter = T.LinearFilter;
wtex.needsUpdate = true;
function fall(s, x, y, w, h) {
  const m = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.ShaderMaterial({
      uniforms: { t: { value: wtex }, c: { value: 0 }, span: { value: 40 }, k: { value: 1 } },
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'uniform sampler2D t;uniform float c,span,k;varying vec2 v;void main(){float b=c+(v.x-.5)*span;float x=texture2D(t,vec2(b/360.+.5/360.,(1.-v.y)*.995)).r*1.2;vec3 col=vec3(.45,1.,.9)*smoothstep(.03,.55,x)*.75+vec3(1.,.97,.92)*smoothstep(.55,1.1,x)*.9;gl_FragColor=vec4(col*k,1.);}',
    }),
  );
  m.position.set(...s.A.at(x, y, -0.01));
  atlas.add(m);
  return m;
}
// the scope's two falls: the band round the dish, and the whole sky underneath
const ZB = { x: 0.012, y: 0.0, w: 0.262, h: 0.2 },
  WB = { x: 0.012, y: -0.118, w: 0.262, h: 0.032 },
  zoomFall = fall(SCC, ZB.x, ZB.y, ZB.w, ZB.h),
  allFall = fall(SCC, WB.x, WB.y, WB.w, WB.h);
allFall.material.uniforms.c.value = 180;
allFall.material.uniforms.span.value = 360;
let span = 40;
let wAt = -1;
function water() {
  if (S.waterAt === wAt) return;
  wAt = S.waterAt;
  wf.fill(0);
  S.water.forEach((row, j) => {
    if (row) for (let i = 0; i < BINS; i++) wf[j * BINS + i] = Math.min(255, (row[i] * 255) / 1.2);
  });
  wtex.needsUpdate = true;
}
// ---------- the plates the screens sit in
const weld = Weld(),
  ebony = new T.MeshBasicMaterial({ color: 0x040403 });
function black(P, x, y, z, w, h) {
  const m = new T.Mesh(new T.PlaneGeometry(w, h), ebony);
  m.position.set(...P.at(x, y, z));
  m.quaternion.copy(P.q);
  room.add(m);
}
const hole = (s) => [s.x, s.y, s.w, s.h];
// the glareshield, the pedestal, the side consoles and the log, each a plate. The displays build their own housings
for (const [P, w, h, s] of [
  [G, 1.3, 0.11, []],
  [PP, 0.56, 0.52, []],
  [SL, 0.4, 0.46, []],
  [SR, 0.4, 0.46, []],
  [B, 0.76, 0.56, [LOG]],
]) {
  weld.plate(P, w, h, 0.02, PLATE, s.map(hole));
  for (const q of s) {
    black(P, q.x, q.y, -0.0005, q.w + 0.004, q.h + 0.004);
    weld.plate(P, q.w + 0.018, q.h + 0.018, 0.007, KNOB, [[0, 0, q.w - 0.002, q.h - 0.002]], 0.01, q.x, q.y, 0.009);
  }
  for (const x of [-1, 1])
    for (const y of [-1, 1]) weld.tube(P, x * (w / 2 - 0.014), y * (h / 2 - 0.012), 0.004, 0.0048, 0.004, STEEL, 6);
}
// ---------- the module round you
const { LED } = cabin(room, weld);
// the consoles stand off the racks on struts
for (const m of [-1, 1]) {
  weld.box(null, m * 0.62, 0.05, -1.0, 0.05, 0.05, 0.55, STEEL);
  weld.box(null, m * 0.75, -0.35, -0.2, 0.25, 0.05, 0.05, STEEL);
  weld.box(null, m * 0.12, -0.72, -0.45, 0.05, 0.42, 0.05, STEEL);
}
weld.box(null, 0, 0.5, -0.95, 1.2, 0.05, 0.5, [0.08, 0.09, 0.11]);
// ---------- the controls
const D = Deck({ ren, scene, cam, room, weld, snd }),
  { ctl, tag } = D,
  sw = (k) => (v) => act(S, k, v),
  go = (k) => (v) => v && act(S, k),
  beat = (f = 5) => 0.5 + 0.5 * Math.sin(clock * f);
// ---------- caption buttons: square, backlit, the legend on the cap
const CAPS = [],
  LIT = [1, 0.9, 0.72],
  UNLIT = [0.8, 0.8, 0.78];
function cap(name, P, x, y, w, h, word, o = {}) {
  const z0 = o.z ?? 0;
  weld.box(P, x, y, 0.002 + z0, w + 0.008, h + 0.008, 0.006, [0.035, 0.037, 0.042]);
  const b = D.part(P, x, y, z0, (q) => q.box(null, 0, 0, 0.009, w, h, 0.014, [0.13, 0.13, 0.14]));
  let lid = null;
  if (o.guard) {
    const gw = w + 0.016,
      gh = h + 0.016;
    lid = D.part(P, x, y + gh / 2, 0.004, (q) => {
      for (const m of [-1, 1]) q.box(null, (m * gw) / 2, -gh / 2, 0.012, 0.003, gh, 0.024, REDP);
      for (const m of [0, 1]) q.box(null, 0, -m * gh, 0.012, gw + 0.003, 0.003, 0.024, REDP);
      for (const m of [-1, 0, 1]) q.box(null, (m * gw) / 3.2, -gh / 2, 0.023, 0.0035, gh, 0.003, REDP);
    });
  }
  const c = D.add(name, P, x, y, Math.max(w, h) / 2 + 0.006, {
    ...b,
    kind: 'button',
    lid,
    open: !o.guard,
    word,
    w,
    h,
    col: o.col ?? LIT,
    z0,
    ...o,
    down(c) {
      if (!c.open) {
        c.open = true;
        c.shut = D.clock + 7;
        return 'cover';
      }
      c.held = true;
      c.shut = D.clock + 4;
      c.press?.(true);
    },
    up(c) {
      if (c.held) c.press?.(false);
      c.held = false;
    },
    pose(c, dt) {
      c.z = (c.z ?? 0) + ((c.held ? -0.006 : 0) - (c.z ?? 0)) * (1 - Math.exp(-dt * 40));
      c.g.position.set(...P.at(x, y, c.z + z0));
      c.v = power() ? (c.lit?.() ?? 0) : 0;
      c.m.material.emissive.setRGB(...c.col).multiplyScalar(0.22 * c.v);
      if (c.lid) {
        if (c.open && c.shut < D.clock && !c.held) ((c.open = false), snd.play('cover'));
        c.la = (c.la ?? 0) + ((c.open ? -2 : 0) - (c.la ?? 0)) * (1 - Math.exp(-dt * 16));
        D.turn(c.lid, [1, 0, 0], c.la);
      }
    },
  });
  CAPS.push(c);
  return c;
}
// a light with a legend that is not a button: the warning panel
const LAMPS = [];
function lamp(P, x, y, w, h, word, state) {
  weld.box(P, x, y, 0.002, w + 0.006, h + 0.006, 0.006, [0.035, 0.037, 0.042]);
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: 0x0a0a0b }));
  m.position.set(...P.at(x, y, 0.0062));
  m.quaternion.copy(P.q);
  room.add(m);
  LAMPS.push({ P, x, y, w, h, word, state, m });
}
const capText = Glyphs(1400, room, true);
const fitH = (ls, w, h, k) => Math.min(h * k, w / (Math.max(...ls.map((l) => l.length)) * 0.6));
function legends() {
  capText.start();
  for (const c of CAPS) {
    if (!c.word) continue;
    const ls = c.word.split('\n'),
      h = fitH(ls, c.w * 0.92, c.h, ls.length > 1 ? 0.34 : 0.42),
      v = c.v ?? 0,
      col = UNLIT.map((u, i) => u + (c.col[i] - u) * v);
    ls.forEach((l, i) =>
      capText.write(
        c.P,
        l,
        c.x,
        c.y + (ls.length * h * 1.25) / 2 - i * h * 1.25 - h * 0.12,
        h,
        col,
        0.8 + 0.2 * v,
        0.5,
        (c.z ?? 0) + 0.0165 + (c.z0 ?? 0),
      ),
    );
  }
  for (const l of LAMPS) {
    const st = power() ? l.state() : 0,
      col = [null, [1, 0.62, 0.1], [1, 0.16, 0.12], [0.3, 1, 0.5]][st],
      on = st ? (st === 2 ? 0.55 + 0.45 * beat(7) : 1) : 0;
    l.m.material.color.setRGB(...(col ?? [0.04, 0.04, 0.045])).multiplyScalar(col ? 0.35 * on : 1);
    const ls = l.word.split('\n'),
      h = fitH(ls, l.w, l.h, ls.length > 1 ? 0.3 : 0.4);
    ls.forEach((q, i) =>
      capText.write(
        l.P,
        q,
        l.x,
        l.y + (ls.length * h * 1.25) / 2 - i * h * 1.25 - h * 0.12,
        h,
        col ?? [0.42, 0.42, 0.42],
        col ? on : 0.75,
        0.5,
        0.008,
      ),
    );
  }
  capText.end();
}
// a grab handle, standing off a panel
const handle = (P, x0, y0, x1, y1, out = 0.045) =>
  hose(
    weld,
    [
      P.at(x0, y0, 0),
      P.at(x0 + (x1 - x0) * 0.04, y0 + (y1 - y0) * 0.04, out),
      P.at(x1 - (x1 - x0) * 0.04, y1 - (y1 - y0) * 0.04, out),
      P.at(x1, y1, 0),
    ],
    0.0085,
    [0.6, 0.61, 0.63],
    0,
    0,
  );
// grab handles: in front of the displays, on the pedestal, along the consoles. Anything near one can be taken hold of
const rail = (pts) => hose(weld, pts, 0.0095, [0.62, 0.63, 0.66], 0, 0);
for (const m of [-1, 1]) {
  rail([
    [m * 0.245, -0.2, -0.74],
    [m * 0.25, -0.17, -0.66],
    [m * 0.25, 0.3, -0.66],
    [m * 0.245, 0.33, -0.74],
  ]);
  rail([
    [m * 0.3, -0.18, -0.58],
    [m * 0.3, -0.12, -0.5],
    [m * 0.3, -0.3, -0.36],
    [m * 0.3, -0.42, -0.38],
  ]);
}
rail([SL.at(-0.18, -0.2, 0), SL.at(-0.18, -0.2, 0.05), SL.at(-0.18, 0.2, 0.05), SL.at(-0.18, 0.2, 0)]);
rail([SR.at(0.18, -0.2, 0), SR.at(0.18, -0.2, 0.05), SR.at(0.18, 0.2, 0.05), SR.at(0.18, 0.2, 0)]);
// ---------- left console: power, breakers, the drive
D.toggle('reactor', SL, -0.07, 0.15, 'REACTOR', () => S.reactor && S.mode !== 'dead', sw('reactor'), { big: 1.5 });
[
  ['drive', -0.12, 'DRIVE'],
  ['gyro', -0.04, 'GYRO'],
  ['dish', 0.04, 'DISH'],
].forEach(([k, x, t]) =>
  D.toggle(
    'b_' + k,
    SL,
    x,
    -0.03,
    t,
    () => !S.trip[k],
    () => act(S, 'reset', k),
    { trip: k },
  ),
);
D.toggle(
  'b_guns',
  SL,
  -0.12,
  -0.15,
  'GUNS',
  () => !S.trip.guns,
  () => act(S, 'reset', 'guns'),
  { trip: 'guns' },
);
tag(SL, 'BREAKERS', -0.155, 0.035, 0.013, BONE, 0);
D.lever('drive', SL, 0.12, -0.19, 0.16, () => S.thr, sw('drive'));
for (const [v, t, c] of [
  [0, 'OFF', BONE],
  [0.25, '1 G', BONE],
  [0.5, '2 G', INK],
  [1, '4 G', [1, 0.35, 0.25]],
])
  tag(SL, t, 0.165, -0.19 + v * 0.35 + 0.008, 0.014, c, 0);
tag(SL, 'DRIVE', 0.12, 0.215, 0.016);
// ---------- right console: the thrusters, and the guide
D.stick('push', SR, -0.04, 0.03, 'THRUSTERS', sw('push'), () => S.push);
D.toggle(
  'guide',
  SR,
  0.1,
  -0.16,
  'GUIDE',
  () => guide.on,
  (v) => {
    guide.on = v;
    if (v && guide.i >= STEPS.length) guide.i = 0;
    guide.said = -1;
    keepGuide();
  },
);
// ---------- the pedestal: flying, the dish, and the weapons
const want = (k) => () => (S.want === k && S.mode === 'fly' ? 1 : 0),
  CW_ = 0.076,
  CH_ = 0.05;
cap('go', PP, -0.135, 0.2, CW_, CH_, 'GO\nTHERE', { press: go('go'), lit: want('go') });
cap('stop', PP, -0.045, 0.2, CW_, CH_, 'STOP', { press: go('stop'), lit: want('stop') });
cap('face', PP, 0.045, 0.2, CW_, CH_, 'FACE\nIT', { press: go('face'), lit: want('face') });
cap('time', PP, 0.135, 0.2, CW_, CH_, 'TIME', { press: go('time'), lit: () => [0.15, 0.5, 1][S.rate] });
cap('clamps', PP, -0.135, 0.135, CW_, CH_, 'CLAMPS', {
  press: (v) => v && act(S, 'clamps'),
  lit: () => (S.mode === 'port' ? 1 : 0),
  col: [0.45, 1, 0.55],
});
cap('guns', PP, -0.045, 0.135, CW_, CH_, 'GUNS\nARM', {
  press: (v) => v && act(S, 'guns', !S.guns),
  lit: () => (S.guns ? 1 : 0),
  col: [1, 0.7, 0.25],
});
cap('ping', PP, 0.045, 0.135, CW_, CH_, 'RADAR', {
  press: go('ping'),
  lit: () => (S.time - (S.pingAt ?? -99) < 1 ? 1 : 0),
  col: [0.5, 1, 0.9],
});
cap('flare', PP, 0.135, 0.135, CW_, CH_, 'FLARE', { press: go('flare'), lit: () => (S.flares ? 0.2 : 0), col: [1, 0.65, 0.2] });
// the dial. Most of the game is this: turn it slowly, and watch the scope
D.knob('dial', PP, -0.09, -0.04, 0.065, 'DISH', () => S.dish, sw('dish'), 0.32);
D.knob('course', PP, 0.1, -0.01, 0.03, 'COURSE', () => (S.want === 'hold' ? S.head : S.nose), sw('course'), 0.5);
cap('torpedo', PP, 0.12, -0.15, 0.09, 0.06, 'TORP\nFIRE', {
  guard: true,
  press: go('torpedo'),
  lit: () => (S.tubes ? (S.lock?.on && S.lock.c === S.h ? beat(6) : 0.3) : 0),
  col: [1, 0.25, 0.18],
});
// ---------- the warning strip on the glareshield
let zoom = 0;
const ZOOMS = ['SYSTEM', 'LOCAL', 'NEAR'];
[
  [
    'MASTER\nCAUTION',
    () => (S.holes.length || S.torps.length || S.hull < 0.4 || S.air < 0.5 || Object.values(S.trip).some(Boolean) ? 2 : 0),
  ],
  ['HULL', () => (S.hull < 0.4 ? 2 : S.hull < 0.8 ? 1 : 0)],
  ['AIR', () => (S.holes.length ? 2 : S.air < 0.7 ? 1 : 0)],
  ['COLD', () => (S.temp < -5 ? 2 : S.temp < 5 ? 1 : 0)],
  ['CELL', () => (S.cell < 0.15 ? 2 : S.cell < 0.4 ? 1 : 0)],
  ['BRKR', () => (Object.values(S.trip).some(Boolean) ? 1 : 0)],
  ['TORP', () => (S.torps.length ? 2 : 0)],
  ['RAIL', () => (S.sol > 0.25 ? 2 : 0)],
  ['DRIVE\nLIT', () => (S.g > 0.05 ? 1 : 0)],
  ['LOCK', () => (S.lock?.on ? 3 : 0)],
  ['SAFE\nZONE', () => (S.safe ? 3 : 0)],
].forEach(([t, f], i) => lamp(G, -0.55 + i * 0.11, 0, 0.096, 0.05, t, f));
// ---------- ten places the hull can be opened, and what comes in
const HOLES = [
  [-0.975, 0.42, -0.42],
  [-0.975, 0.15, 0.08],
  [-0.45, 0.985, -0.5],
  [0.15, 0.985, -0.2],
  [-0.975, -0.3, -0.65],
  [0.975, 0.3, -0.6],
  [0.975, 0.1, -0.12],
  [0.45, 0.985, -0.3],
  [0.975, 0.55, -0.05],
  [0.975, -0.25, -0.42],
].map((p, i) => {
  const n = Math.abs(p[0]) > 0.9 ? new T.Vector3(-Math.sign(p[0]), 0, 0) : new T.Vector3(0, -1, 0),
    P = Panel(p, 0, 0);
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
const beams = HOLES.map(() => {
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
weld.done(room, worn(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })));
// ---------- in the room: pointers and halos only
const rink = Lines(3000, room),
  plain = Glyphs(600, room, false);
D.ink = rink;
// ---------- numbers, said the way a survey ship says them
const three = (n) => String(Math.round(wrap(n)) % 360).padStart(3, '0'),
  far = (mm) =>
    mm >= AU * 0.1
      ? (mm / AU).toFixed(2) + ' AU'
      : mm >= 1
        ? Math.round(mm).toLocaleString('en-GB') + ',000 KM'
        : Math.round(mm * 1000) + ' KM',
  when = (s) =>
    s >= 2 * DAY
      ? (s / DAY).toFixed(1) + ' D'
      : s >= 3600
        ? Math.floor(s / 3600) + 'H ' + String(Math.floor((s % 3600) / 60)).padStart(2, '0') + 'M'
        : Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'),
  power = () => S.mode !== 'dead' && S.cell > 0;
function wrapText(t, n) {
  const out = [];
  let l = '';
  for (const w of String(t).split(' ')) {
    if ((l + ' ' + w).trim().length > n) (out.push(l.trim()), (l = w));
    else l += ' ' + w;
  }
  if (l.trim()) out.push(l.trim());
  return out;
}
const CLASS = { hunter: 'DRIVE', station: 'STATION', torpedo: 'TORPEDO', find: 'SIGNAL', body: 'BODY' };
const nameOf = (h) => (h.kind === 'hunter' ? 'UNKNOWN' : h.kind === 'torpedo' ? 'TORPEDO' : (h.c.station ?? h.c.name));
// ---------- the scope, on the middle display
function drawScope(st) {
  const s = SCC,
    on = S.mode === 'fly' || S.mode === 'orbit',
    hw = s.w / 2,
    hh = s.h / 2;
  zoomFall.visible = allFall.visible = on && works(S, 'dish');
  // the next thing to do, along the bottom, while the guide is on
  if (st)
    wrapText(st.t, 30)
      .slice(0, 3)
      .forEach((l, i) => tx(s, l, 0, -hh + 0.042 - i * 0.016, 0.0135, TEAL, 0.65 + 0.35 * beat(3), 0.5));
  if (S.mode === 'dead') {
    tx(s, 'SIGNAL LOST', 0, 0.12, 0.03, RED, 1, 0.5);
    wrapText(S.cause ?? '', 20).forEach((l, i) => tx(s, l.toUpperCase(), 0, 0.06 - i * 0.024, 0.017, WHITE, 0.9, 0.5));
    if (S.time - S.at > 3) tx(s, 'REACTOR TO RESTART', 0, -0.06, 0.016, TEAL, 0.5 + 0.5 * beat(3), 0.5);
    return;
  }
  if (S.mode === 'port') {
    const p = S.port;
    corners(s, 0, 0.03, s.w - 0.02, 0.26, WHITE, 0.6, 0.08);
    wrapText(p.station ?? p.name, 12).forEach((l, i) => tx(s, l, 0, 0.13 - i * 0.034, 0.028, WHITE, 1, 0.5));
    badge(s, 'CLAMPED', -0.045, 0.045, 0.018, TEAL);
    if (S.job) {
      tx(s, 'JOB', 0, 0.0, 0.015, TEAL, 1, 0.5);
      wrapText(S.job.crates + ' crates ' + S.job.what + ' to ' + (S.job.to.station ?? S.job.to.name), 22).forEach((l, i) =>
        tx(s, l.toUpperCase(), 0, -0.022 - i * 0.022, 0.016, WHITE, 0.9, 0.5),
      );
    }
    return;
  }
  if (S.mode === 'dock') return drawBerth(s);
  if (!works(S, 'dish')) {
    tx(s, 'DISH', 0, 0.05, 0.04, RED, beat(4), 0.5);
    tx(s, 'BREAKER OPEN', 0, -0.01, 0.018, RED, 0.8, 0.5);
    return;
  }
  const Z = ZB,
    W = WB,
    c = S.dish,
    xOf = (b) => Z.x + (turnTo(c, b) / span) * Z.w,
    Lk = S.lock;
  zoomFall.material.uniforms.c.value = c;
  zoomFall.material.uniforms.span.value = span;
  // top: where the dish points, and how sure it is
  tx(s, 'BRG', -hw + 0.008, hh - 0.008, 0.013, WHITE, 0.6);
  tx(s, three(c), -hw + 0.008, hh - 0.024, 0.036, WHITE, 1);
  const snr = Lk ? (Lk.on ? (S.heard.find((h) => h.c === Lk.c)?.n ?? 0) / noise(S, Lk.b) : (Lk.snr ?? 0)) : 0;
  tx(s, 'SNR', hw - 0.008, hh - 0.008, 0.013, WHITE, 0.6, 1);
  tx(s, snr.toFixed(2), hw - 0.008, hh - 0.024, 0.024, snr > 0.7 ? TEAL : WHITE, 1, 1);
  const lockCol = Lk && (Lk.kind === 'torpedo' || Lk.kind === 'hunter') ? RED : TEAL;
  if (Lk?.on) {
    badge(s, 'LOCKED', hw - 0.008, hh - 0.068, 0.017, lockCol, 1);
    tx(
      s,
      CLASS[Lk.kind] +
        (Lk.kind !== 'hunter' && Lk.kind !== 'torpedo'
          ? '  ' + nameOf(S.heard.find((h) => h.c === Lk.c) ?? { kind: Lk.kind, c: Lk.c })
          : ''),
      -hw + 0.008,
      hh - 0.07,
      0.014,
      WHITE,
      1,
    );
  } else if (Lk && Lk.k > 0.02) {
    tx(s, 'ACQUIRING', -hw + 0.008, hh - 0.07, 0.014, WHITE, 0.8);
    bar(s, 0.02, hh - 0.077, hw - 0.03, 0.01, Lk.k, WHITE, 10);
  } else tx(s, 'NO LOCK', -hw + 0.008, hh - 0.07, 0.014, DIM, 1);
  // the band: a tick every five degrees, a number every ten
  corners(s, Z.x, Z.y, Z.w, Z.h, WHITE, 0.7, 0.08);
  const step = span > 60 ? 15 : span > 30 ? 5 : 2;
  for (let d = Math.ceil((c - span / 2) / step) * step; d <= c + span / 2; d += step) {
    const x = xOf(d),
      big = d % (step * 2) === 0;
    ln(s, x, Z.y + Z.h / 2, x, Z.y + Z.h / 2 + (big ? 0.01 : 0.005), WHITE, 0.6);
    if (big) tx(s, three(d), x, Z.y + Z.h / 2 + 0.022, 0.011, WHITE, 0.6, 0.5);
  }
  chevron(s, Z.x, Z.y + Z.h / 2 + 0.03, 0.009, RED, 1);
  for (let y = -Z.h / 2; y < Z.h / 2; y += 0.012) ln(s, Z.x, Z.y + y, Z.x, Z.y + y + 0.004, RED, 0.35);
  // known things wear their names. Nothing else does
  let row = 0;
  for (const h of S.heard) {
    if (Math.abs(turnTo(c, h.b)) > span / 2 - 1) continue;
    const x = xOf(h.b);
    if (h.kind === 'torpedo') diamond(s, x, Z.y - Z.h / 2 + 0.01, 0.007, RED, beat(9), true);
    else if (h.kind !== 'hunter' && (h.c.known ?? 1) >= 1) {
      const y = Z.y - Z.h / 2 - 0.012 - (row++ % 2) * 0.014;
      ln(s, x, Z.y - Z.h / 2, x, y + 0.002, TEAL, 0.6);
      tx(s, nameOf(h), Math.max(-hw + 0.04, Math.min(hw - 0.04, x)), y, 0.0105, TEAL, 0.8, 0.5);
    }
  }
  if (Lk && Math.abs(turnTo(c, Lk.b)) < span / 2) {
    const x = xOf(Lk.b);
    if (Lk.on) {
      corners(s, x, Z.y, 0.04, Z.h - 0.02, lockCol, 1, 0.3, 0.003);
      diamond(s, x, Z.y + Z.h / 2 - 0.016, 0.008, lockCol, 1, true);
    } else corners(s, x, Z.y, 0.1 - 0.06 * Lk.k, Z.h - 0.02 - (1 - Lk.k) * 0.04, WHITE, 0.4 + 0.6 * Lk.k, 0.25, 0.002);
  }
  // the noise floor, on the left edge of the band
  for (let i = 0; i < 12; i++) {
    const lit = i < Math.round((S.floor / 0.9) * 12);
    fill(s, -hw + 0.008, Z.y - Z.h / 2 + 0.008 + i * 0.016, 0.008, 0.01, lit ? (i > 7 ? RED : TEAL) : DIM, lit ? 1 : 0.5);
  }
  // the whole sky, small, underneath
  const xW = (b) => W.x + (wrap(b) / 360 - 0.5) * W.w;
  corners(s, W.x, W.y, W.w, W.h, WHITE, 0.5, 0.1);
  for (const d of [0, 90, 180, 270]) ln(s, xW(d), W.y - W.h / 2, xW(d), W.y - W.h / 2 - 0.004, WHITE, 0.55);
  const a = xW(c - span / 2),
    b = xW(c + span / 2);
  if (span >= 359) rect(s, W.x, W.y, W.w, W.h + 0.006, WHITE, 0.9);
  else if (a < b) rect(s, (a + b) / 2, W.y, b - a, W.h + 0.006, WHITE, 0.9);
  else {
    const l = W.x - W.w / 2,
      r = W.x + W.w / 2;
    rect(s, (a + r) / 2, W.y, r - a, W.h + 0.006, WHITE, 0.9);
    rect(s, (l + b) / 2, W.y, b - l, W.h + 0.006, WHITE, 0.9);
  }
  const sun = bear(sub([0, 0], S.p));
  tx(s, 'SUN', xW(sun), W.y + W.h / 2 + 0.014, 0.01, WHITE, 0.55, 0.5);
  chevron(s, xW(S.nose), W.y - W.h / 2 - 0.012, 0.005, TEAL, 1, false);
  for (const t of S.torps) diamond(s, xW(t.b), W.y, 0.006, RED, beat(9), true);
  // what wants your attention, under the band
  const t0 = S.torps[0];
  if (t0) badge(s, 'TORPEDO ' + when(t0.eta), -hw + 0.02, Z.y - Z.h / 2 - 0.042, 0.015, RED, 0);
  else if (S.sol > 0.25) badge(s, 'RAIL', -hw + 0.02, Z.y - Z.h / 2 - 0.042, 0.015, RED, 0);
  else if (S.crash && S.crash.t < 6 * 3600)
    badge(s, 'COLLISION ' + when(S.crash.t), -hw + 0.02, Z.y - Z.h / 2 - 0.042, 0.015, RED, 0);
  if (!st)
    tx(s, 'NOSE ' + three(S.nose) + '  SPAN ' + span + '°  X' + Math.round(S.warp), 0, -hh + 0.03, 0.013, WHITE, 0.75, 0.5);
}
// the last few hundred metres, by hand: the door, and the corridor of lights in front of it
function drawBerth(s) {
  const q = S.berth,
    f = 0.95,
    rr = Math.max(1, q.p[2]),
    hw = s.w / 2,
    hh = s.h / 2,
    at = (x, y, z) => [(x * f) / Math.max(1, z), (y * f) / Math.max(1, z) - 0.01];
  const sq = (z, h, c, al, w) => {
    const a = at(q.p[0] - h, q.p[1] - h, z),
      b = at(q.p[0] + h, q.p[1] + h, z);
    clip(s, [a[0], a[1]], [b[0], a[1]], c, al, w);
    clip(s, [b[0], a[1]], [b[0], b[1]], c, al, w);
    clip(s, [b[0], b[1]], [a[0], b[1]], c, al, w);
    clip(s, [a[0], b[1]], [a[0], a[1]], c, al, w);
  };
  for (let i = 0; i < 8; i++) {
    const z = rr - i * 40 - ((clock * 18) % 40);
    if (z > 2) sq(z, 7, TEAL, 0.25 + 0.5 * (1 - z / (rr + 1)));
  }
  sq(rr, 6, WHITE, 1, 0.003);
  ln(s, -0.025, -0.01, -0.008, -0.01, RED, 1, 0.0025);
  ln(s, 0.008, -0.01, 0.025, -0.01, RED, 1, 0.0025);
  ln(s, 0, 0.015, 0, 0.002, RED, 1, 0.0025);
  ln(s, 0, -0.022, 0, -0.035, RED, 1, 0.0025);
  const fast = q.v[2] > 2.1,
    off = q.off > 1.8;
  tx(s, 'RANGE', -hw + 0.008, hh - 0.008, 0.013, WHITE, 0.6);
  tx(s, Math.round(q.p[2]) + ' M', -hw + 0.008, hh - 0.024, 0.026, WHITE, 1);
  tx(s, 'CLOSING', hw - 0.008, hh - 0.008, 0.013, WHITE, 0.6, 1);
  tx(s, q.v[2].toFixed(1), hw - 0.008, hh - 0.024, 0.026, fast ? RED : TEAL, 1, 1);
  tx(s, 'OFFSET ' + q.off.toFixed(1) + ' M', -hw + 0.008, -hh + 0.075, 0.015, off ? RED : TEAL, 1);
  tx(s, 'UNDER 2.1 M/S  INSIDE 1.8 M', -hw + 0.008, -hh + 0.095, 0.0115, WHITE, 0.6);
  badge(s, (q.o.station ?? q.o.name) + ' BERTH', -hw + 0.008, hh - 0.07, 0.014, TEAL, 0);
}
// ---------- the map
let pickList = [];
let MV = { w: 0.28, h: 0.33 };
const view = () => (zoom === 0 ? null : { c: S.p, k: MV.h / 2 / (zoom === 1 ? 900000 : 30000) });
function proj(p, par) {
  const v = view();
  if (v) return [(p[0] - v.c[0]) * v.k, (p[1] - v.c[1]) * v.k];
  // the whole system on one table: distance from the sun squashed, direction kept
  const r = len(p),
    k = ((Math.min(MV.w, MV.h) / 2 - 0.01) * Math.log10(1 + r / 20000)) / Math.log10(1 + 6e6 / 20000);
  void par;
  return r ? [(p[0] / r) * k, (p[1] / r) * k] : [0, 0];
}
function where(b) {
  // in the whole-system view a moon sits on a little ring round its planet
  if (zoom === 0 && b.par && b.par !== 'sun') {
    const q = proj(S.B[b.par].p),
      sibs = list(S).filter((o) => o.par === b.par),
      i = sibs.indexOf(b),
      a = Math.atan2(b.p[0] - S.B[b.par].p[0], b.p[1] - S.B[b.par].p[1]);
    return [q[0] + Math.sin(a) * (0.008 + i * 0.0035), q[1] + Math.cos(a) * (0.008 + i * 0.0035)];
  }
  return proj(b.p);
}
const fits = (q, m = 0.008) => Math.abs(q[0]) < MV.w / 2 - m && Math.abs(q[1]) < MV.h / 2 - m;
function pickAt(x, y) {
  let best = null;
  for (const [b, q] of pickList) {
    const d = Math.hypot(q[0] - x, q[1] - y);
    if (d < 0.03 && (!best || d < best.d)) best = { b, d };
  }
  if (best && best.b !== S.target) act(S, 'target', best.b);
}
function drawMap(s) {
  MV = s;
  pickList = [];
  corners(s, 0, 0, s.w - 0.006, s.h - 0.006, WHITE, 0.5, 0.06);
  tx(s, ZOOMS[zoom], -s.w / 2 + 0.012, s.h / 2 - 0.01, 0.017, WHITE, 0.8);
  tx(s, 'DAY ' + Math.floor(S.out / DAY), s.w / 2 - 0.012, s.h / 2 - 0.01, 0.017, WHITE, 0.6, 1);
  const v = view();
  // orbits
  for (const b of bodies(S)) {
    if (!b.par) continue;
    if (zoom === 0 && b.par !== 'sun') continue;
    const P0 = S.B[b.par],
      n = zoom === 0 ? 64 : 96;
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU,
        p = [P0.p[0] + Math.sin(a) * b.a, P0.p[1] + Math.cos(a) * b.a],
        q = proj(p);
      if (prev && (i % 2 === 0 || zoom > 0)) clip(s, prev, q, DIM, zoom === 0 ? 0.9 : 0.7);
      prev = q;
    }
    if (v && b.a * v.k < 0.004) continue;
  }
  // the things in it
  for (const b of list(S)) {
    if (b.kind === 'find' && !b.known) continue;
    const q = where(b);
    if (!fits(q)) continue;
    pickList.push([b, q]);
    const done = S.log[b.id],
      col = b.kind === 'find' ? WHITE : b.station ? TEAL : WHITE;
    if (b.id === 'sun') ring(s, ...q, 0.006, WHITE, 1, 12);
    else if (b.kind === 'find') {
      ln(s, q[0] - 0.006, q[1], q[0] + 0.006, q[1], col, 1, 0.002);
      ln(s, q[0], q[1] - 0.006, q[0], q[1] + 0.006, col, 1, 0.002);
    } else if (b.station) rect(s, q[0], q[1], 0.008, 0.008, col, 1);
    else diamond(s, q[0], q[1], b.par === 'sun' ? 0.005 : 0.0035, col, 0.9, !!done);
    if (v && b.r * v.k > 0.006) ring(s, q[0], q[1], b.r * v.k, WHITE, 0.6, 24);
    const label = b === S.target || b.station || (zoom === 0 ? b.kind === 'find' : true);
    if (label)
      tx(s, b.station ? b.station : b.name, q[0] + 0.009, q[1] + 0.005, 0.014, done ? TEAL : WHITE, b === S.target ? 1 : 0.6);
  }
  // the target, and the way to it
  if (S.target) {
    const q = where(S.target);
    if (fits(q, 0)) corners(s, q[0], q[1], 0.03, 0.03, TEAL, 1, 0.3, 0.002);
    clip(s, proj(S.p), zoom === 0 ? q : proj(S.target.p), TEAL, 0.35);
    if (S.via) {
      const w = proj(S.via);
      if (fits(w)) diamond(s, w[0], w[1], 0.004, TEAL, 0.8);
    }
  }
  // the one after you: only where it was when you last had it, and how far it could have gone since
  const h = S.h;
  if (h?.seen) {
    const q = proj(h.seen.p),
      age = S.out - h.seen.at;
    if (fits(q)) {
      diamond(s, q[0], q[1], 0.006, RED, 0.6 + 0.4 * beat(4));
      tx(s, 'DRIVE  ' + when(age) + ' AGO', q[0] + 0.01, q[1] - 0.006, 0.014, RED, 0.9);
    }
    const spread = 7.4e-6 * age * age;
    if (v && spread * v.k > 0.004 && spread * v.k < 0.6) ring(s, q[0], q[1], spread * v.k, RED, 0.5, 40, true);
  }
  // you, and how far you shine
  const me0 = proj(S.p);
  if (fits(me0, 0)) {
    const n = [Math.sin(S.nose * DEG), Math.cos(S.nose * DEG)];
    chevron(s, me0[0], me0[1], 0.007, WHITE, 1, false);
    ln(s, me0[0], me0[1], me0[0] + n[0] * 0.014, me0[1] + n[1] * 0.014, WHITE, 1, 0.002);
    if (v) {
      const sp = len(S.v);
      if (sp > 0.1) clip(s, me0, [me0[0] + ((S.v[0] * DAY) / 1000) * v.k, me0[1] + ((S.v[1] * DAY) / 1000) * v.k], WHITE, 0.4);
      const far0 = Math.max(...[0, 60, 120, 180, 240, 300].map((b) => shine(me(S), b)));
      if (far0 * v.k > 0.005) ring(s, me0[0], me0[1], Math.min(0.5, far0 * v.k), WHITE, 0.25, 48, true);
    }
  }
  tx(
    s,
    S.target ? 'TARGET ' + (S.target.station ?? S.target.name) : 'TOUCH TO CHOOSE',
    -s.w / 2 + 0.012,
    -s.h / 2 + 0.022,
    0.0155,
    S.target ? TEAL : DIM,
    1,
  );
}
// ---------- the small screens
function drawNav(s) {
  const x0 = -s.w / 2,
    T0 = S.target;
  tx(
    s,
    { go: 'GO THERE', stop: 'STOP', face: 'FACE IT', hold: 'HOLD' }[S.want] ?? '',
    s.w / 2 - 0.012,
    s.h / 2 - 0.012,
    0.017,
    TEAL,
    1,
    1,
  );
  const rows = [];
  if (T0) {
    const d = range(S, T0),
      rel = sub(S.v, T0.v),
      c = -((S.p[0] - T0.p[0]) * rel[0] + (S.p[1] - T0.p[1]) * rel[1]) / (d || 1);
    rows.push(
      ['TO', T0.station ?? T0.name],
      ['DIST', far(d)],
      ['ETA', S.mode === 'orbit' && S.held === T0 ? 'HERE' : c > 0.2 ? when((d / c) * 1000) : '--'],
    );
  } else rows.push(['TO', 'NONE']);
  rows.push(['DRIVE', S.g.toFixed(1) + ' G'], ['TIME', ['1 MIN', '1 HOUR', '1 DAY'][S.rate] + '/S']);
  rows.forEach(([k, v], i) => {
    const y = s.h / 2 - 0.035 - i * 0.03;
    tx(s, k, x0, y, 0.015, WHITE, 0.55);
    tx(s, String(v), x0 + 0.07, y, 0.018, k === 'TO' ? TEAL : WHITE, 1);
  });
}
const said = { k: null, at: 0 };
let curLine = null;
function drawWords(s) {
  const cur = curLine,
    x0 = -s.w / 2,
    line = (t, c, al = 1) => {
      for (const l of wrapText(t, 17).slice(0, 4)) (tx(s, l.toUpperCase(), x0, y, 0.018, c, al), (y -= 0.025));
    };
  let y = s.h / 2 - 0.014;
  if (cur) {
    // long lines scroll along as they are spoken
    if (said.k !== cur.k) Object.assign(said, { k: cur.k, at: clock });
    const ls = wrapText(snd.text(cur.k), 19),
      from = clamp(Math.floor((clock - said.at) / 1.6) - 3, 0, Math.max(0, ls.length - 6));
    tx(s, snd.who(cur.k) || 'SHIP', x0, y, 0.015, cur.kind === 'far' ? RED : TEAL, 1);
    y -= 0.024;
    for (const l of ls.slice(from, from + 6)) (tx(s, l.toUpperCase(), x0, y, 0.0155, WHITE, 1), (y -= 0.022));
    return;
  }
  if (S.surveying) {
    tx(s, 'SURVEY ' + (S.held.station ?? S.held.name), x0, y, 0.017, TEAL, 1);
    bar(s, x0, y - 0.03, s.w - 0.024, 0.01, S.sv[S.held.id] ?? 0, TEAL, 16);
    return;
  }
  const n = S.news;
  if (n && S.time - n.at < 40) {
    tx(s, n.name, x0, y, 0.015, TEAL, 1);
    y -= 0.024;
    return line(n.say, WHITE, 0.9);
  }
  // otherwise, the job
  const j = S.job;
  if (!j) return;
  badge(s, 'JOB', x0, y, 0.015, TEAL, 0);
  y -= 0.03;
  line(j.crates + ' crates ' + j.what, WHITE);
  line('to ' + (j.to.station ?? j.to.name), TEAL);
  line('pays ' + j.fee, WHITE, 0.6);
}
// how far away you can be seen, in every direction. The plume out of the back is the long lobe
function drawSeen(s) {
  const cx = 0.02,
    cy = -0.02,
    R0 = 0.072,
    lg = (m) => (R0 * Math.log10(1 + m / 100)) / Math.log10(1 + 1e6 / 100),
    o = me(S);
  tx(s, 'SEEN FROM', -s.w / 2, s.h / 2 - 0.004, 0.014, WHITE, 0.7);
  for (const m of [1000, 10000, 100000, 1000000]) ring(s, cx, cy, lg(m), DIM, 0.9, 40, true);
  let prev = null,
    top = 0;
  for (let b = 0; b <= 360; b += 6) {
    const m = shine(o, b),
      r = lg(m),
      q = [cx + Math.sin(b * DEG) * r, cy + Math.cos(b * DEG) * r];
    top = Math.max(top, m);
    if (prev) ln(s, ...prev, ...q, S.g > 0.05 ? RED : TEAL, 1, 0.0025);
    prev = q;
  }
  chevron(s, cx + Math.sin(S.nose * DEG) * 0.012, cy + Math.cos(S.nose * DEG) * 0.012, 0.007, WHITE, 1, false);
  const h = S.h;
  if (h?.seen) {
    const d = sub(h.seen.p, S.p),
      r = Math.min(R0 + 0.004, lg(len(d))),
      b = bear(d);
    diamond(s, cx + Math.sin(b * DEG) * r, cy + Math.cos(b * DEG) * r, 0.007, RED, 1, true);
  }
  tx(s, far(top), -s.w / 2, -s.h / 2 + 0.02, 0.015, S.g > 0.05 ? RED : WHITE, 1);
}
// the log, on the bulkhead behind you
function drawLog() {
  const s = LOG,
    x0 = -s.w / 2 + 0.016,
    all = bodies(S),
    n = Object.keys(S.log).length;
  badge(s, 'SHIP LOG', x0, s.h / 2 - 0.016, 0.02, WHITE, 0);
  tx(s, 'RUNS ' + S.runs + '   PAID ' + S.pay, s.w / 2 - 0.016, s.h / 2 - 0.016, 0.02, TEAL, 1, 1);
  tx(s, 'SURVEYED ' + n + '/' + all.length, x0, s.h / 2 - 0.056, 0.015, WHITE, 0.6);
  all.forEach((b, i) => {
    const col = Math.floor(i / 10),
      y = s.h / 2 - 0.085 - (i % 10) * 0.03,
      x = x0 + col * 0.2,
      done = S.log[b.id];
    if (done) fill(s, x + 0.006, y - 0.008, 0.011, 0.011, TEAL);
    else rect(s, x + 0.006, y - 0.008, 0.011, 0.011, WHITE, 0.5);
    tx(s, b.name, x + 0.02, y, 0.016, WHITE, done ? 1 : 0.5);
  });
  const finds = list(S).filter((f) => f.kind === 'find');
  tx(s, 'FINDS ' + Object.keys(S.found).length + '/' + finds.length, x0 + 0.41, s.h / 2 - 0.056, 0.015, WHITE, 0.6);
  finds.forEach((f, i) => {
    const y = s.h / 2 - 0.085 - i * 0.042;
    wrapText(f.known ? f.name : '- - -', 13)
      .slice(0, 2)
      .forEach((l, k) => tx(s, l, x0 + 0.41, y - k * 0.019, 0.015, S.log[f.id] ? TEAL : f.known ? WHITE : DIM, 1));
  });
}
// ---------- the three displays. Pages along the bottom; the lit buttons down the side do what their legends say, and change with the page
function mfd(name, s, side, pages) {
  const P = s.P,
    m = {
      s,
      pages,
      page: pages[0],
      side: [],
      tabs: [],
      in: { A: Panel(s.A.at(0, 0.016, 0), 0, 0), w: s.w - 0.02, h: s.h - 0.052 },
    };
  // the housing: deep, darker than the consoles, with a lip on top and vents on the side (built after the room is welded, so it is its own part)
  D.part(P, 0, 0, 0, (q) => {
    q.box(null, 0, 0.0, 0.012, 0.46, 0.5, 0.022, [0.07, 0.08, 0.1]);
    q.box(null, 0, 0.256, 0.018, 0.44, 0.014, 0.034, [0.05, 0.055, 0.07]);
    q.box(null, s.x, s.y, 0.0236, s.w + 0.016, s.h + 0.016, 0.002, [0.02, 0.022, 0.028]);
    for (let i = 0; i < 6; i++) q.box(null, -side * 0.214, -0.14 + i * 0.012, 0.0235, 0.012, 0.004, 0.002, [0.02, 0.02, 0.025]);
    for (const x of [-0.215, 0.215]) for (const y of [-0.235, 0.235]) q.tube(null, x, y, 0.0235, 0.005, 0.003, STEEL, 6);
  });
  for (let i = 0; i < 4; i++)
    m.side.push(
      cap(name + 'S' + i, P, side * 0.177, 0.15 - i * 0.075, 0.072, 0.052, '', {
        z: 0.022,
        press: (v) => {
          if (!v) return;
          const o = page(m.page).side[i];
          o ? o[1]() : snd.play('no');
        },
        lit: () => page(m.page).side[i]?.[2]?.() ?? 0,
        col: [0.5, 1, 0.9],
      }),
    );
  for (let i = 0; i < 5; i++)
    m.tabs.push(
      cap(name + 'B' + i, P, s.x + (i - 2) * 0.058, -0.205, 0.04, 0.022, '', {
        z: 0.022,
        press: (v) => v && pages[i] && (m.page = pages[i]),
        lit: () => (pages[i] && m.page === pages[i] ? 0.6 : 0),
        col: [0.5, 1, 0.9],
      }),
    );
  return m;
}
const breaker = (k, t) => ['RESET\n' + t, () => act(S, 'reset', k), () => (S.trip[k] ? beat(6) : 0)];
function page(n) {
  return (
    {
      MAP: {
        draw: drawMap,
        side: [
          ['SYSTEM', () => (zoom = 0), () => (zoom === 0 ? 1 : 0)],
          ['LOCAL', () => (zoom = 1), () => (zoom === 1 ? 1 : 0)],
          ['NEAR', () => (zoom = 2), () => (zoom === 2 ? 1 : 0)],
          ['JOB', () => S.job && act(S, 'target', S.job.to), () => (S.target && S.target === S.job?.to ? 1 : 0)],
        ],
      },
      NAV: {
        draw: drawNav,
        side: [
          ['GO\nTHERE', () => act(S, 'go'), want('go')],
          ['STOP', () => act(S, 'stop'), want('stop')],
          ['FACE\nIT', () => act(S, 'face'), want('face')],
          ['TIME', () => act(S, 'time'), () => [0.15, 0.5, 1][S.rate]],
        ],
      },
      JOB: { draw: drawWords, side: [['JOB', () => S.job && act(S, 'target', S.job.to), () => 0]] },
      SCOPE: {
        draw: () => {},
        side: [
          ['SPAN\n20°', () => (span = 20), () => (span === 20 ? 1 : 0)],
          ['SPAN\n40°', () => (span = 40), () => (span === 40 ? 1 : 0)],
          ['SPAN\n90°', () => (span = 90), () => (span === 90 ? 1 : 0)],
          ['DISH\nTO TGT', () => S.target && act(S, 'dish', bearing(S, S.target)), () => 0],
        ],
      },
      SYS: {
        draw: drawSys,
        side: [breaker('drive', 'DRIVE'), breaker('gyro', 'GYRO'), breaker('dish', 'DISH'), breaker('guns', 'GUNS')],
      },
      SEEN: { draw: drawSeen, side: [] },
      WPN: {
        draw: drawWpn,
        side: [
          ['GUNS\nARM', () => act(S, 'guns', !S.guns), () => (S.guns ? 1 : 0)],
          ['FLARE', () => act(S, 'flare'), () => 0],
          ['RADAR', () => act(S, 'ping'), () => (S.time - (S.pingAt ?? -99) < 1 ? 1 : 0)],
        ],
      },
      LOG: { draw: drawShortLog, side: [] },
    }[n] ?? { draw: () => {}, side: [] }
  );
}
function drawMfd(m) {
  const s = m.s,
    pg = page(m.page);
  m.side.forEach((c, i) => (c.word = pg.side[i]?.[0] ?? ''));
  if (m.page !== 'SCOPE') pg.draw(m.in);
  if (m.pages.length > 1)
    m.pages.forEach((t, i) => {
      const x = (i - 2) * 0.058,
        y = -s.h / 2 + 0.014;
      if (t === m.page) badge(s, t, x, y, 0.0115, TEAL, 0.5);
      else tx(s, t, x, y, 0.0115, WHITE, 0.75, 0.5);
    });
}
const MFDS = [
  mfd('ml', SCL, -1, ['MAP', 'NAV', 'JOB']),
  mfd('mc', SCC, 1, ['SCOPE']),
  mfd('mr', SCR, 1, ['SYS', 'SEEN', 'WPN', 'LOG']),
];
// touch the map to choose where to go; touch the strip under the scope to throw the dish round
D.glass('map', SCL, (x, y) => MFDS[0].page === 'MAP' && pickAt(x, y - 0.016), { drag: null });
D.glass('strip', { P: PC, x: SCC.x + WB.x, y: SCC.y + WB.y, w: WB.w, h: WB.h + 0.02 }, (x) =>
  act(S, 'dish', ((x / WB.w + 0.5) * 360) % 360),
);
function drawSys(s) {
  const x0 = -s.w / 2;
  tx(s, 'SYSTEMS', x0, s.h / 2, 0.016, TEAL, 1);
  [
    ['HULL', S.hull, S.hull < 0.4],
    ['AIR', S.air, S.air < 0.5],
    ['HEAT', clamp((S.temp + 18) / 40, 0, 1), S.temp < 0],
    ['CELL', S.cell, S.cell < 0.25],
    ['GAS', S.gas / R.gas, S.gas < 20],
  ].forEach(([k, v, bad], i) => {
    const y = s.h / 2 - 0.045 - i * 0.04;
    tx(s, k, x0, y + 0.01, 0.015, WHITE, 0.6);
    bar(s, x0 + 0.06, y, s.w - 0.06, 0.013, v, bad ? RED : TEAL, 10);
  });
  tx(
    s,
    Math.round(S.temp) + '°C  REACTOR ' + (S.reactor ? 'ON' : 'OFF'),
    x0,
    -s.h / 2 + 0.03,
    0.015,
    S.reactor ? WHITE : RED,
    0.9,
  );
  const tr = Object.keys(S.trip).filter((k) => S.trip[k]);
  if (tr.length) tx(s, 'TRIPPED: ' + tr.join(' ').toUpperCase(), x0, -s.h / 2 + 0.05, 0.014, RED, beat(5));
}
function drawWpn(s) {
  const x0 = -s.w / 2;
  tx(s, 'WEAPONS', x0, s.h / 2, 0.016, TEAL, 1);
  [
    ['TUBES', S.tubes + '/' + R.tubes],
    ['FLARES', S.flares + '/' + R.flares],
    ['ROUNDS', Math.round(S.rounds * 100) + '%'],
    ['GUNS', S.guns ? 'ARMED' : 'SAFE'],
    ['TRACK', S.lock?.on ? CLASS[S.lock.kind] : 'NONE'],
  ].forEach(([k, v], i) => {
    const y = s.h / 2 - 0.04 - i * 0.036;
    tx(s, k, x0, y, 0.015, WHITE, 0.6);
    tx(s, v, x0 + 0.09, y, 0.02, (k === 'GUNS' && S.guns) || (k === 'TRACK' && S.lock?.on) ? TEAL : WHITE, 1);
  });
}
function drawShortLog(s) {
  const x0 = -s.w / 2;
  tx(s, 'SHIP LOG', x0, s.h / 2, 0.016, TEAL, 1);
  [
    ['RUNS', S.runs],
    ['PAID', S.pay],
    ['SURVEYED', Object.keys(S.log).length + '/' + bodies(S).length],
    ['FINDS', Object.keys(S.found).length + '/7'],
    ['DAYS OUT', Math.floor(S.out / DAY)],
    ['HUNTERS STOPPED', S.kills],
  ].forEach(([k, v], i) => {
    const y = s.h / 2 - 0.04 - i * 0.034;
    tx(s, k, x0, y, 0.015, WHITE, 0.6);
    tx(s, String(v), s.w / 2, y, 0.018, WHITE, 1, 1);
  });
  tx(s, 'FULL LOG ON THE BACK WALL', x0, -s.h / 2 + 0.03, 0.012, WHITE, 0.5);
}
// ---------- the first run, talked through by the ship. The GUIDE switch turns it off
const GKEY = 'drift-guide',
  STEPS = [
    { k: 'tut0', t: 'FLIP CLAMPS: BOTTOM RIGHT OF THE FRONT PANEL', glow: ['clamps'], done: () => S.mode !== 'port' },
    {
      k: 'tut1',
      t: 'PRESS GO THERE, THEN PUSH THE DRIVE LEVER UP',
      glow: ['go', 'drive'],
      done: () => S.want === 'go' && S.thr > 0.1,
    },
    { k: 'tut2', t: 'ON THE WAY. WAIT', glow: [], done: () => S.mode === 'orbit' && S.held === S.target },
    {
      k: 'tut3',
      t: 'TURN THE DISH DIAL: PUT THE STATION UNDER THE RED MARK, HOLD TILL LOCKED',
      glow: ['dial'],
      done: () => S.mode === 'dock' || S.mode === 'port',
    },
    {
      k: 'tut4',
      t: 'LEVER FORWARD GENTLY. THRUSTERS KEEP THE SQUARE CENTRED. UNDER 2.1 M/S',
      glow: ['drive', 'push'],
      done: () => S.runs > 0,
    },
    { k: 'tut5', t: 'DELIVERED. NOW TAKE THE NEXT LOAD BACK', glow: [], done: (t) => t > 25 },
  ];
let guide = { on: true, i: 0, at: 0, said: -1 };
try {
  guide = { ...guide, ...JSON.parse(localStorage.getItem(GKEY)) };
} catch {}
if (S.runs > 0 && guide.i === 0) guide.on = false;
const keepGuide = () => {
  try {
    localStorage.setItem(GKEY, JSON.stringify({ on: guide.on, i: guide.i }));
  } catch {}
};
function steer() {
  const st = STEPS[guide.i];
  if (!guide.on || !st || !started) return null;
  if (guide.said !== guide.i) {
    guide.said = guide.i;
    guide.at = clock;
    snd.say(st.k);
  }
  if (st.done(clock - guide.at)) {
    guide.i++;
    if (guide.i >= STEPS.length) guide.on = false;
    keepGuide();
    return null;
  }
  for (const n of st.glow) if (ctl[n]) D.halo(ctl[n], TEAL, 0.5 + 0.5 * beat(5), 0.004);
  return st;
}
// ---------- the mug. Somebody always leaves one out
const things = [];
const V = new T.Vector3(),
  DV = new T.Vector3(),
  DQ = new T.Quaternion();
{
  const g = new T.Group(),
    w = Weld();
  w.tube(null, 0, 0, 0, 0.034, 0.075, [0.75, 0.72, 0.62], 18);
  w.tube(null, 0, 0, 0.035, 0.029, 0.01, [0.12, 0.06, 0.03], 18);
  w.put(
    new T.TorusGeometry(0.022, 0.005, 6, 12),
    [0.75, 0.72, 0.62],
    new T.Matrix4().makeTranslation(0.04, 0, 0).multiply(new T.Matrix4().makeRotationX(Math.PI / 2)),
  );
  w.done(g, new T.MeshLambertMaterial({ vertexColors: true }));
  g.position.set(-0.6, 0.25, 0);
  g.quaternion.random();
  room.add(g);
  things.push({ g, r: 0.04, v: new T.Vector3(0.01, -0.02, 0.015), w: new T.Vector3(0.3, -0.2, 0.4) });
}
D.props = {
  take(o) {
    if (!o.p) return;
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
    if (p.x > 0.9) hit('x', 0.9);
    if (p.x < -0.9) hit('x', -0.9);
    if (p.y > 0.94) hit('y', 0.94);
    const a = t.w.length();
    if (a > 0.01 && !t.by) t.g.quaternion.premultiply(DQ.setFromAxisAngle(DV.copy(t.w).multiplyScalar(1 / a), a * dt));
  }
}
// ---------- frost, breath, grit
const frost = SCREENS.map((s, i) => {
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
  m.position.set(...s.P.at(s.x, s.y, s.z + 0.0035));
  m.quaternion.copy(s.P.q);
  m.renderOrder = 6;
  room.add(m);
  return m;
});
const puffG = new T.BufferGeometry(),
  NP = 260,
  pp = new Float32Array(NP * 3),
  pc = new Float32Array(NP * 4),
  puffs = Array.from({ length: NP }, () => ({ p: [0, 0, 0], v: [0, 0, 0], t: 1e9, life: 1, s: 0.01, c: [1, 1, 1] }));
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
const fear = () =>
  S.mode === 'dead'
    ? 0
    : clamp(
        (S.torps[0] ? (S.torps[0].eta < 15 ? 0.7 : 0.35) : 0) +
          (S.holes.length ? 0.35 : 0) +
          (S.g > 3 ? 0.3 : 0) +
          (S.temp < 0 ? -S.temp / 40 : 0),
        0,
        1,
      );
function dust(dt) {
  if (S.temp < 6 && S.mode !== 'dead') {
    const r = 0.22 + 0.5 * fear(),
      ph = (clock * r) % 1;
    if (ph > 0.5 && ph < 0.72 && Math.random() < dt * 34) {
      const k = clamp((6 - S.temp) / 14, 0, 1) * 0.05;
      // your breath comes out of wherever your head is
      const e = eye();
      emit(
        [e.x, e.y - 0.09, e.z - 0.1],
        [(Math.random() - 0.5) * 0.05, -0.02 + Math.random() * 0.03, -0.17 - Math.random() * 0.1],
        1.7,
        0.05,
        [k, k, k * 1.08],
      );
    }
  }
  for (const h of S.holes) {
    const q = HOLES[h.i];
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
      on = f < 1 ? Math.sin(Math.PI * Math.min(1, f)) : 0;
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
const strips = [-1, 1].map((m) => {
  const l = new T.PointLight(0x60ffe0, 0, 1.7, 1.5),
    t = new T.Mesh(new T.BoxGeometry(0.016, 0.42, 0.012), new T.MeshBasicMaterial({ color: 0 }));
  l.position.set(...G.at(m * 0.62, -0.05, 0.12));
  t.position.set(...G.at(m * 0.62, 0, 0.012));
  t.quaternion.copy(G.q);
  t.visible = false;
  room.add(l, t);
  return { l, t, v: 0, c: new T.Color(0.6, 0.85, 0.9) };
});
// ---------- moving about: there is no floor to walk on. Take hold of something near your hand, and push
const EYE = new T.Vector3(),
  RQ = new T.Quaternion(),
  vel = new T.Vector3(); // how fast the cabin moves past you, in the world
const grip = [null, null];
let last = -1;
function eye() {
  cam.getWorldPosition(EYE);
  return room.worldToLocal(EYE.clone());
}
// near enough to a wall, a console or a rung to take hold of
function solid(p) {
  if (Math.abs(p[0]) > 0.8 || p[1] > 0.82 || p[2] < -0.62 || p[2] > 1.42 || p[1] < -0.72) return true;
  for (const P of [PL, PC, PR, G, PP, SL, SR, B]) {
    const q = P.to(p);
    if (Math.abs(q[2]) < 0.1 && Math.abs(q[0]) < 0.7 && Math.abs(q[1]) < 0.34) return true;
  }
  // the couch
  return Math.abs(p[0]) < 0.3 && p[1] < -0.2 && p[2] > -0.15 && p[2] < 0.45;
}
D.ptrs.forEach((o, i) => {
  o.c.addEventListener('squeezestart', () => {
    if (!o.p) return;
    if (solid(o.p)) {
      grip[i] = { a: [...o.p] };
      last = i;
      vel.set(0, 0, 0);
      D.buzz(o, 0.5, 25);
      snd.thud(900, 0.05, 0.25, 'bandpass', 3);
    } else D.buzz(o, 0.1, 8);
  });
  o.c.addEventListener('squeezeend', () => {
    if (!grip[i]) return;
    grip[i] = null;
    if (last === i) last = grip[1 - i] ? 1 - i : -1;
    // let go, and you keep going the way you pushed. A small push is a small drift
    vel.clampLength(0, 1.6);
  });
});
function move(dt) {
  if (!ren.xr.isPresenting) return;
  const g = last >= 0 ? grip[last] : null,
    o = last >= 0 ? D.ptrs[last] : null;
  RQ.copy(room.quaternion);
  if (g && o.p) {
    const d = new T.Vector3(o.p[0] - g.a[0], o.p[1] - g.a[1], o.p[2] - g.a[2]).applyQuaternion(RQ);
    room.position.add(d);
    vel.lerp(d.multiplyScalar(1 / Math.max(dt, 0.004)), Math.min(1, dt * 18));
  } else {
    room.position.addScaledVector(vel, dt);
    vel.multiplyScalar(Math.exp(-dt * 0.12));
  }
  room.updateMatrixWorld(true);
  // the walls are the walls
  const e = eye(),
    n = new T.Vector3();
  let bump = false;
  if (Math.abs(e.x) > 0.76) ((n.set(Math.sign(e.x), 0, 0), (e.x = Math.sign(e.x) * 0.76)), (bump = true));
  if (e.y > 0.8) ((e.y = 0.8), n.set(0, 1, 0), (bump = true));
  if (e.z < -0.5) ((e.z = -0.5), n.set(0, 0, -1), (bump = true));
  if (e.z > 1.3) ((e.z = 1.3), n.set(0, 0, 1), (bump = true));
  if (e.y < -0.62) ((e.y = -0.62), n.set(0, -1, 0), (bump = true));
  if (bump) {
    cam.getWorldPosition(EYE);
    room.position.copy(EYE).sub(e.clone().applyQuaternion(RQ));
    room.updateMatrixWorld(true);
    // you are moving the other way to the cabin
    const u = vel.clone().negate().applyQuaternion(RQ.clone().invert()),
      k = u.dot(n);
    if (k > 0) {
      u.addScaledVector(n, -1.4 * k);
      vel.copy(u.negate().applyQuaternion(RQ));
      if (k > 0.25) (snd.thud(160, 0.25, Math.min(1, k), 'lowpass', 1), D.buzzAll(Math.min(1, k), 40));
    }
  }
  // the stick turns you round where you float, a notch at a time
  for (const p of D.ptrs) {
    const x = p.src?.gamepad?.axes?.[2] ?? 0;
    if (Math.abs(x) > 0.75 && !p.turned) {
      p.turned = true;
      const a = (x > 0 ? -1 : 1) * (Math.PI / 6);
      cam.getWorldPosition(EYE);
      room.position
        .sub(EYE)
        .applyAxisAngle(new T.Vector3(0, 1, 0), a)
        .add(EYE);
      room.rotation.y += a;
      vel.applyAxisAngle(new T.Vector3(0, 1, 0), a);
      room.updateMatrixWorld(true);
    } else if (Math.abs(x) < 0.3) p.turned = false;
  }
}
// grips glow where your hand would take hold
function grips() {
  for (const [i, o] of D.ptrs.entries()) {
    if (!o.p) continue;
    const c = grip[i]?.a ?? o.p,
      P = { at: (x, y, z) => [c[0] + x, c[1] + y, c[2] + z] };
    if (grip[i]) D.disc(P, 0, 0, 0.03, GREEN, 0.9, 0.002, 16, 0);
    else if (solid(o.p)) D.disc(P, 0, 0, 0.022, GREEN, 0.35, 0.0015, 12, 0);
  }
}
// ---------- one frame
let prev = performance.now(),
  shake = 0,
  flick = 1,
  xAt = 8,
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
      snd.say(x.slice(2));
      continue;
    }
    if (x === 'save') {
      S.kept = save(S);
      keep(S.kept);
      patched.clear();
      continue;
    }
    snd.play(x);
    const k = { slug: 1.6, hit: 2.4, frag: 0.8, bump: 1.4, clamps: 1, puff: 0.35, cut: 0.3, trip: 0.3 }[x];
    if (k) ((shake = Math.max(shake, k)), D.buzzAll(Math.min(1, k * 0.7), 60 + k * 150));
    if (x === 'patch') for (const h of HOLES) if (h.g.visible && !S.holes.some((q) => q.i === h.i)) patched.add(h.i);
    if (x === 'restart') (patched.clear(), snd.quiet());
    if (x === 'slug' || x === 'hit' || x === 'frag')
      for (const h of S.holes)
        if (S.time - h.at < 0.1)
          for (let i = 0; i < 9; i++) {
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
  // with the dish on it, you can hear them talking. Only then
  const h = S.h,
    onIt = h && S.ear?.c === h;
  if (onIt && clock > xAt && started) {
    xAt = clock + 12 + Math.random() * 8;
    snd.say(h.cue ?? (h.mood === 'hunt' ? 'x3' : Math.random() < 0.5 ? 'x0' : 'x1'));
    h.cue = null;
  }
  const cur = (curLine = snd.talk(clock, onIt ? clamp(1.15 - S.ear.off / 5, 0, 1) : 0));
  legends();
  ink.start();
  text.start();
  dark.start();
  rink.start();
  for (const c of Object.values(ctl)) c.pose?.(c, dt);
  D.hands(recentre);
  move(dt);
  grips();
  const st = steer();
  for (const hh of HOLES) {
    const o = S.holes.find((q) => q.i === hh.i),
      c = ctl['hole' + hh.i],
      b = beams[hh.i];
    hh.g.visible = b.visible = !!o;
    hh.pg.visible = patched.has(hh.i) && !o;
    if (!o) {
      c.held = false;
      continue;
    }
    if (c.held) {
      act(S, 'patch', { i: hh.i, dt });
      D.disc(hh.P, 0, 0, 0.06, GREEN, 1, 0.005, Math.max(3, Math.round(28 * o.done)), 0.02);
      D.buzzAll(0.15, 10);
    }
    if (S.mode !== 'dead') D.halo(c, GREEN, beat(7), 0.004);
    const to =
      o.why === 'slug' && S.holes.some((q) => q.i === (hh.i + 5) % 10)
        ? HOLES[(hh.i + 5) % 10].p
        : [-hh.p[0] * 0.8, hh.p[1] - 0.75, hh.p[2] + 0.35];
    b.position.set(...hh.p);
    V.set(hh.p[0] - to[0], hh.p[1] - to[1], hh.p[2] - to[2]);
    b.scale.set(1, V.length(), 1);
    b.quaternion.setFromUnitVectors(DV.set(0, 1, 0), V.normalize());
    b.material.uniforms.k.value = 0.8 + 0.2 * Math.sin(clock * 3 + hh.i);
  }
  for (const k in S.trip) if (S.trip[k]) D.halo(ctl['b_' + k], RED, beat(9), 0.002);
  const p = power() ? 1 : 0;
  water();
  drawScope(st);
  if (p) {
    for (const m of MFDS) drawMfd(m);
    drawLog();
  }
  ink.end();
  text.end();
  dark.end();
  rink.end();
  float(dt);
  dust(dt);
  const f = clamp((1 - S.temp) / 17, 0, 1);
  frost.forEach((m, i) => {
    m.visible = f > 0.01;
    m.material.uniforms.k.value = f * (i ? 1 : 0.75);
  });
  // ---------- light. A cold ship is lit by its screens and nothing else
  const lampOn = p * (S.reactor ? 1 : 0.05),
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
            : S.lock?.on && S.lock.kind === 'hunter'
              ? 1
              : 0);
  flick += ((shake > 0.4 && Math.random() < 0.5 ? 0.15 : 1) - flick) * Math.min(1, dt * 30);
  shake *= Math.exp(-dt * 3);
  for (const s of SCREENS)
    glassOf.get(s).material.uniforms.on.value = (s === SCC ? (S.mode === 'dead' || S.cell > 0 ? 1 : 0) : p) * flick;
  bulb.intensity += (lampOn * 0.9 * flick - bulb.intensity) * Math.min(1, dt * 6);
  for (const m of LED) m.material.color.setRGB(1, 0.955, 0.89).multiplyScalar(0.04 + 0.96 * lampOn * flick);
  sky.intensity += ((0.12 + 0.45 * lampOn) * (0.4 + 0.6 * flick) - sky.intensity) * Math.min(1, dt * 6);
  screenL.intensity = p * 0.45 * flick;
  aft.intensity = lampOn * 0.7 * flick;
  for (const s of strips) {
    const pulse = bad > 1 ? 0.5 + 0.5 * Math.sin(clock * (bad > 2 ? 12 : 5)) : 1,
      k = 1 - Math.exp(-dt * 8);
    s.v += ((bad ? 1.5 * pulse : lampOn * 0.3) - s.v) * k;
    const [x, y, z] = bad ? [1, 0.07, 0.09] : [0.6, 0.85, 0.9];
    s.c.r += (x - s.c.r) * k;
    s.c.g += (y - s.c.g) * k;
    s.c.b += (z - s.c.b) * k;
    s.l.color.copy(s.c);
    s.l.intensity = s.v * 1.1 * flick;
    s.t.material.color.copy(s.c).multiplyScalar(0.02 + Math.min(1, s.v * 1.3) * flick);
  }
  const e = S.ear,
    F0 = fear();
  snd.steady(
    {
      hum: {
        spool: S.mode === 'dead' ? 0 : S.heat,
        silent: !S.reactor,
        pumps: S.reactor && S.mode !== 'dead',
        push: Math.min(1, S.g / 4),
        gun: S.firing > 0,
        ear:
          power() && works(S, 'dish') && S.mode !== 'port'
            ? {
                hiss: 0.12 + 0.6 * S.floor,
                drive: e && e.kind === 'hunter' ? e.n * 0.5 : e && e.kind !== 'torpedo' ? e.n * 0.15 : 0,
                screw: e?.kind === 'torpedo' ? e.n : 0,
              }
            : null,
        torpedo: S.torps[0] && S.mode !== 'dead' && S.torps[0].eta < 90 ? Math.min(12, S.torps[0].eta) : null,
      },
      leak: S.mode === 'dead' ? 0 : S.holes.length,
      dead: S.mode === 'dead',
      fans: S.reactor ? 1 : 0,
      fear: F0,
      time: clock,
      dread:
        S.mode === 'fly' || S.mode === 'orbit'
          ? clamp((S.torps.length ? 0.5 : 0) + (S.lock?.kind === 'hunter' ? 0.4 : 0) + (S.crash?.t < 5000 ? 0.4 : 0), 0, 1)
          : 0.05,
      pulse: F0 > 0.3 ? F0 : 0,
      creak: Math.abs((S.reactor ? 21 : -20) - S.temp) > 12,
    },
    dt,
  );
  // the screens first, into their picture. In a headset the target in use is the headset, and it has to be put back
  const xr = ren.xr.enabled;
  ren.xr.enabled = false;
  const was = ren.getRenderTarget();
  ren.setRenderTarget(rt);
  ren.setClearColor(0x000000);
  ren.clear();
  ren.render(atlas, ocam);
  ren.setRenderTarget(was);
  ren.setClearColor(0x010102);
  ren.xr.enabled = xr;
  ren.render(scene, cam);
}
let placed = false,
  enterAt = 0,
  started = false;
// back in the couch, facing the scope
function recentre() {
  const p = new T.Vector3(),
    d = new T.Vector3();
  cam.getWorldPosition(p);
  cam.getWorldDirection(d);
  room.rotation.set(0, Math.atan2(-d.x, -d.z), 0);
  room.position.copy(p);
  room.updateMatrixWorld(true);
  vel.set(0, 0, 0);
  grip[0] = grip[1] = null;
  last = -1;
}
// ---------- a flat screen: the mouse is your hand, drag empty space to look, and WASD to float
let look = null,
  yaw = 0,
  pitch = -0.2;
const keys = new Set(),
  fv = new T.Vector3();
addEventListener('keydown', (e) => keys.add(e.code));
addEventListener('keyup', (e) => keys.delete(e.code));
function flat(dt) {
  if (ren.xr.isPresenting) return;
  const f = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0),
    s = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0),
    u = (keys.has('KeyE') ? 1 : 0) - (keys.has('KeyQ') ? 1 : 0),
    a = new T.Vector3(s, u, -f).applyAxisAngle(new T.Vector3(0, 1, 0), yaw);
  fv.addScaledVector(a, dt * 1.2).multiplyScalar(Math.exp(-dt * 1.5));
  const p = cam.position.addScaledVector(fv, dt);
  if (Math.abs(p.x) > 0.76 || p.y > 0.8) fv.multiplyScalar(-0.3);
  p.x = clamp(p.x, -0.76, 0.76);
  p.y = Math.min(p.y, 0.8);
  p.z = clamp(p.z, -0.5, 1.3);
  p.y = Math.max(p.y, -0.62);
  if (keys.has('KeyR')) (p.set(0, 0, 0), fv.set(0, 0, 0));
  cam.updateMatrixWorld();
}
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
  rink.start();
  D.hands(recentre);
  if (e.button === 0 && mouse.hot) D.press(mouse);
  else look = [e.clientX, e.clientY];
});
el.addEventListener('pointermove', (e) => {
  if (look) {
    yaw = yaw + (e.clientX - look[0]) * 0.003;
    pitch = clamp(pitch + (e.clientY - look[1]) * 0.003, -1.4, 1.4);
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
  note.textContent = ok
    ? ''
    : 'Made for a headset. Here: click to work things, drag to look, WASD and Q E to float, R for the couch. Sound on.';
  note.hidden = ok;
})();
btn.onclick = async () => {
  snd.start();
  try {
    const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'hand-tracking'] });
    enterAt = clock;
    placed = false;
    started = true;
    cam.position.set(0, 0, 0);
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
  // a little bolder than the font, so a letter eight dots tall still reads
  g.strokeStyle = '#fff';
  g.lineWidth = 3.5;
  g.lineJoin = 'round';
  for (let i = 0; i < 96; i++)
    g.strokeText(i === 95 ? '°' : String.fromCharCode(32 + i), (i % 16) * 40 + 20, ((i / 16) | 0) * 72 + 38);
  for (let i = 0; i < 96; i++)
    g.fillText(i === 95 ? '°' : String.fromCharCode(32 + i), (i % 16) * 40 + 20, ((i / 16) | 0) * 72 + 38);
  t.needsUpdate = true;
}
let fprev = performance.now();
(async () => {
  try {
    await document.fonts.load('44px "Share Tech Mono"');
  } catch {}
  letters();
  plain.start();
  for (const [P, t, x, y, h, c, al] of D.tags) plain.write(P, t, x, y, h, c, 0.92, al, 0.001);
  plain.end();
  ren.setAnimationLoop((now) => {
    flat(Math.min(0.05, (now - fprev) / 1000 || 0));
    fprev = now;
    frame(now);
  });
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
    get pit() {
      return room.position.toArray();
    },
    grip,
    where: (id) => {
      MFDS[0].page = 'MAP';
      const q = where(S.B[id]);
      return [q[0], q[1] + 0.016];
    },
    eye: () => eye().toArray(),
    act: (n, v) => act(S, n, v),
    tick: (t) => {
      for (let i = 0; i < t * 30; i++) tick(S, 1 / 30);
    },
    go: (v = true) => (started = v),
    zoom: (z) => (zoom = z),
    move: (x, y, z) => cam.position.set(x, y, z),
    info: () => ren.info.render,
    look(y, p) {
      yaw = y;
      pitch = p;
      size();
    },
  };
