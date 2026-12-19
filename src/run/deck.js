// Switches, buttons, knobs, levers and a hand to work them with. Everything is pointed at or touched, and the trigger pulled.
import { T, Weld } from '../can/kit.js';
import { worn } from '../can/dress.js';
const TAU = Math.PI * 2,
  DEG = Math.PI / 180,
  clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  add3 = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const STEEL = [0.5, 0.49, 0.47],
  KNOB = [0.09, 0.09, 0.09],
  REDP = [0.5, 0.06, 0.04],
  BONE = [0.82, 0.79, 0.7],
  HOT = [1, 0.86, 0.58],
  INK = [1, 0.6, 0.16],
  GREEN = [0.25, 1, 0.45];
export function Deck({ ren, scene, cam, room, weld, snd }) {
  const ctl = {},
    tags = [],
    D = { ctl, tags, clock: 0, ink: null, props: null };
  const paint = () => worn(new T.MeshLambertMaterial({ vertexColors: true }), 0.5),
    part = (P, x, y, z, build) => {
      const g = new T.Group(),
        w = Weld();
      build(w);
      const m = w.done(g, paint());
      g.position.set(...P.at(x, y, z));
      g.quaternion.copy(P.q);
      room.add(g);
      return { g, m, P };
    },
    tag = (P, t, x, y, h = 0.0155, c = BONE, al = 0.5) => tags.push([P, t, x, y, h, c, al]),
    turn = (o, ax, a) => o.g.quaternion.copy(o.P.q).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(...ax), a)),
    add = (name, P, x, y, r, o) => (ctl[name] = { name, P, x, y, r, ...o });
  D.tag = tag;
  D.add = add;
  D.part = part;
  D.turn = turn;
  D.toggle = (name, P, x, y, word, get, set, o = {}) => {
    const big = o.big ?? 1;
    weld.tube(P, x, y, 0.003, 0.015 * big, 0.006, STEEL, 6);
    weld.box(P, x, y, 0.001, 0.04 * big, 0.052 * big, 0.004, [0.04, 0.04, 0.042]);
    const b = part(P, x, y, 0.004, (w) => {
      w.tube(null, 0, 0, 0.018 * big, 0.0042 * big, 0.036 * big, STEEL, 12, 0.006 * big);
      w.put(
        new T.SphereGeometry(0.0085 * big, 12, 8),
        big > 1.2 ? REDP : [0.75, 0.74, 0.7],
        new T.Matrix4().makeTranslation(0, 0, 0.037 * big),
      );
    });
    tag(P, word, x, y - 0.032 * big - 0.008);
    return add(name, P, x, y, 0.034 * big, {
      ...b,
      kind: 'toggle',
      down: () => set(!get()),
      pose(c, dt) {
        const to = get() ? -0.5 : 0.5;
        c.a = (c.a ?? to) + (to - (c.a ?? to)) * (1 - Math.exp(-dt * 30));
        turn(c, [1, 0, 0], c.a);
      },
      ...o,
    });
  };
  // `guard` puts a cover over it, which has to be lifted first
  D.button = (name, P, x, y, word, col, o = {}) => {
    const r = o.size ?? 0.0175;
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
    }
    tag(P, word, x, y - r - (o.guard ? 0.019 : 0.011));
    return add(name, P, x, y, Math.max(0.026, r + 0.01), {
      ...b,
      kind: 'button',
      lid,
      open: !o.guard,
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
        c.z = (c.z ?? 0) + ((c.held ? -0.007 : 0) - (c.z ?? 0)) * (1 - Math.exp(-dt * 40));
        c.g.position.set(...P.at(x, y, c.z));
        c.m.material.emissive.setRGB(...col).multiplyScalar(c.lit?.() ?? 0);
        if (c.lid) {
          if (c.open && c.shut < D.clock && !c.held) ((c.open = false), snd.play('cover'));
          c.la = (c.la ?? 0) + ((c.open ? -2 : 0) - (c.la ?? 0)) * (1 - Math.exp(-dt * 16));
          turn(c.lid, [1, 0, 0], c.la);
        }
      },
    });
  };
  D.knob = (name, P, x, y, r, word, get, set, gear = 1) => {
    weld.tube(P, x, y, 0.002, r + 0.008, 0.004, KNOB, 40);
    const b = part(P, x, y, 0, (w) => {
      w.tube(null, 0, 0, 0.014, r, 0.024, [0.13, 0.13, 0.13], 28, r * 0.9);
      for (let i = 0; i < 16; i++)
        w.box(null, Math.cos((i / 16) * TAU) * r, Math.sin((i / 16) * TAU) * r, 0.013, 0.004, 0.004, 0.02, [0.2, 0.2, 0.2]);
      w.box(null, 0, r * 0.55, 0.0265, 0.004, r * 0.75, 0.002, [0.95, 0.9, 0.8]);
    });
    if (word) tag(P, word, x, y - r - 0.012);
    return add(name, P, x, y, r + 0.016, {
      ...b,
      kind: 'knob',
      drag(c, g) {
        const d = ((g.roll * 1.6 + g.dx * 5) / DEG) * gear;
        if (Math.abs(d) < 0.01) return;
        set(get() + d);
        const n = Math.round(get() / 6);
        if (n !== c.notch) {
          c.notch = n;
          return 'notch';
        }
      },
      pose: (c) => turn(c, [0, 0, 1], -get() * DEG),
    });
  };
  D.lever = (name, P, x, y0, y1, get, set, o = {}) => {
    const mid = (y0 + y1) / 2,
      len = y1 - y0;
    weld.box(P, x, mid, 0.001, 0.034, len + 0.05, 0.005, KNOB);
    weld.box(P, x, mid, 0.0036, 0.01, len + 0.03, 0.002, [0, 0, 0]);
    const b = part(P, x, y0, 0, (w) => {
      w.box(null, 0, 0, 0.022, 0.008, 0.014, 0.044, STEEL);
      w.tube(null, 0, 0, 0.05, 0.012, 0.012, REDP, 14);
      w.box(null, 0, 0, 0.052, 0.074, 0.026, 0.022, REDP);
    });
    return add(name, P, x, mid, 0.036, {
      ...b,
      kind: 'lever',
      h: len / 2 + 0.035,
      drag(c, g) {
        if (g.y === null) return;
        c.raw = clamp((c.raw ?? get()) + g.dy / len, 0, 1);
        const was = c.notch;
        set(c.raw < 0.03 ? 0 : c.raw);
        c.notch = Math.round(c.raw * 16);
        if (c.notch !== was) return c.raw < 0.03 ? 'clack' : 'notch';
      },
      up: (c) => (c.raw = undefined),
      pose(c, dt) {
        const to = y0 + len * (c.raw ?? get());
        c.yy = (c.yy ?? to) + (to - (c.yy ?? to)) * (1 - Math.exp(-dt * 22));
        c.g.position.set(...P.at(x, c.yy, 0));
      },
      ...o,
    });
  };
  // a handle you hold, and push with your hand
  D.stick = (name, P, x, y, word, set, get) => {
    weld.tube(P, x, y, 0.002, 0.05, 0.006, KNOB, 40);
    weld.tube(P, x, y, 0.006, 0.034, 0.008, [0.05, 0.05, 0.05], 28, 0.026);
    const b = part(P, x, y, 0.006, (w) => {
      w.tube(null, 0, 0, 0.03, 0.008, 0.06, STEEL, 12);
      w.tube(null, 0, 0, 0.078, 0.019, 0.05, [0.12, 0.12, 0.125], 20, 0.016);
      w.tube(null, 0, 0, 0.104, 0.013, 0.008, REDP, 16);
    });
    tag(P, word, x, y - 0.06);
    return add(name, P, x, y, 0.064, {
      ...b,
      kind: 'stick',
      down: (c) => void (c.from = null),
      up: () => set([0, 0]),
      pose(c, dt) {
        const k = 1 - Math.exp(-dt * 18),
          v = get();
        c.sx = (c.sx ?? 0) + (v[0] - (c.sx ?? 0)) * k;
        c.sy = (c.sy ?? 0) + (v[1] - (c.sy ?? 0)) * k;
        c.g.quaternion.copy(P.q).multiply(new T.Quaternion().setFromEuler(new T.Euler(-c.sy * 0.45, c.sx * 0.45, 0)));
      },
      move(c, o) {
        const t = [Math.atan2(o.d[0], -o.d[2]), Math.asin(clamp(o.d[1], -1, 1))];
        c.from ??= { t, p: [...o.p] };
        const f = (a, m) => {
          const v = a / (20 * DEG) + m / 0.1,
            q = Math.abs(v);
          return q < 0.1 ? 0 : Math.sign(v) * Math.min(1, (q - 0.1) / 0.9);
        };
        set([
          f(Math.atan2(Math.sin(t[0] - c.from.t[0]), Math.cos(t[0] - c.from.t[0])), o.p[0] - c.from.p[0]),
          f(t[1] - c.from.t[1], o.p[1] - c.from.p[1]),
        ]);
      },
    });
  };
  D.glass = (name, s, hit, o = {}) =>
    add(name, s.P, s.x, s.y, 0, {
      kind: 'glass',
      hw: s.w / 2,
      hh: s.h / 2,
      down: (c, x, y) => hit(x - s.x, y - s.y) ?? '',
      drag: (c, g) => void (g.y !== null && hit(g.X - s.x, g.Y - s.y)),
      ...o,
    });
  // ---------- hands
  const V1 = new T.Vector3();
  const ptr = [0, 1].map((i) => {
    const c = ren.xr.getController(i);
    scene.add(c);
    const o = { i, c, src: null, on: false, hot: null, grab: null, p: null, d: null, q: new T.Quaternion() };
    c.addEventListener('connected', (e) => (o.src = e.data));
    c.addEventListener('disconnected', () => ((o.src = null), release(o)));
    c.addEventListener('selectstart', () => (snd.start(), press(o)));
    c.addEventListener('selectend', () => release(o));
    const tip = new T.Group(),
      w = Weld();
    w.tube(null, 0, 0, -0.035, 0.0055, 0.07, [0.16, 0.16, 0.165], 12, 0.0035);
    w.put(new T.SphereGeometry(0.0045, 10, 8), [0.9, 0.55, 0.15], new T.Matrix4().makeTranslation(0, 0, -0.072));
    w.done(tip, new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x1a1008 }));
    c.add(tip);
    return o;
  });
  const mouse = { i: 2, src: 'mouse', on: false, hot: null, grab: null, p: null, d: null, x: 0, y: 0 };
  D.ptrs = ptr;
  D.mouse = mouse;
  D.buzz = (o, a, ms) => {
    try {
      o?.src?.gamepad?.hapticActuators?.[0]?.pulse(a, ms);
    } catch {}
  };
  D.buzzAll = (a, ms) => ptr.forEach((o) => D.buzz(o, a, ms));
  function meet(o, P) {
    const a = P.to(o.p),
      tip = P.to(add3(o.p, o.d, 0.072));
    if (o.i < 2 && tip[2] < 0.045 && tip[2] > -0.06) return { x: tip[0], y: tip[1], t: 0 };
    const b = P.to(add3(o.p, o.d, 1)),
      dz = b[2] - a[2];
    if (dz > -0.05) return null;
    const t = -(a[2] - 0.008) / dz;
    return t > 0 && t < 2.2 ? { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, t } : null;
  }
  function aim(o) {
    o.hot = null;
    if (!o.p) return;
    let best = null;
    const seen = new Map();
    for (const c of Object.values(ctl)) {
      if (c.live && !c.live()) continue;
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
        if (dx > 0.042 || dy > c.h) continue;
        d = dx / 0.042;
      } else if ((d = Math.hypot(dx, dy) / c.r) > 1) continue;
      const score = d * 0.5 + m.t - (c.kind === 'hole' ? 1 : 0);
      if (!best || score < best.score) best = { c, score };
    }
    o.hot = best?.c ?? null;
    if (o.hot && o.was !== o.hot) D.buzz(o, 0.12, 8);
    o.was = o.hot;
  }
  function press(o) {
    o.on = true;
    const c = o.hot;
    if (!c) return D.props?.take(o);
    o.grab = c;
    const m = meet(o, c.P);
    o.last = { x: m?.x, y: m?.y, q: o.q?.clone?.() };
    const said = c.down?.(c, m?.x, m?.y);
    D.buzz(o, 0.7, 28);
    const s = said ?? { toggle: 'clack', button: 'click', knob: 'notch', lever: 'notch', stick: 'notch' }[c.kind];
    if (s) snd.play(s);
  }
  function release(o) {
    o.on = false;
    o.grab?.up?.(o.grab);
    o.grab = null;
    D.props?.drop(o);
  }
  D.press = press;
  D.release = release;
  function hold(o) {
    const c = o.grab;
    if (c.move) return c.move(c, o);
    if (!c.drag) return;
    const m = meet(o, c.P),
      L = o.last,
      g = {
        dx: m && L.x !== undefined ? m.x - L.x : 0,
        dy: m && L.y !== undefined ? m.y - L.y : 0,
        y: m ? m.y : null,
        X: m?.x,
        Y: m?.y,
        roll: 0,
      };
    if (o.i < 2 && L.q) {
      const r = o.q.clone().multiply(L.q.clone().invert());
      if (r.w < 0) r.set(-r.x, -r.y, -r.z, -r.w);
      g.roll = 2 * Math.atan2(r.x * o.d[0] + r.y * o.d[1] + r.z * o.d[2], r.w);
      if (c.kind === 'knob') g.dx *= 0.35;
    }
    const said = c.drag(c, g);
    if (said) {
      snd.play(said);
      D.buzz(o, said === 'clack' ? 0.8 : 0.25, said === 'clack' ? 30 : 10);
    }
    o.last = { x: m?.x ?? L.x, y: m?.y ?? L.y, q: o.q?.clone?.() };
  }
  const inv = new T.Matrix4(),
    rq = new T.Quaternion();
  D.disc = (P, x, y, r, c, al, wd, n = 24, z = 0.002) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU,
        b = ((i + 1) / n) * TAU;
      D.ink.add(P.at(x + Math.cos(a) * r, y + Math.sin(a) * r, z), P.at(x + Math.cos(b) * r, y + Math.sin(b) * r, z), c, al, wd);
    }
  };
  D.box = (P, x, y, w, h, c, al, wd, z = 0.002) => {
    const q = [
      [x - w / 2, y - h / 2],
      [x + w / 2, y - h / 2],
      [x + w / 2, y + h / 2],
      [x - w / 2, y + h / 2],
    ];
    for (let i = 0; i < 4; i++) D.ink.add(P.at(...q[i], z), P.at(...q[(i + 1) % 4], z), c, al, wd);
  };
  D.halo = (c, col, al, g = 0.004) => {
    if (c.kind === 'glass') D.box(c.P, c.x, c.y, c.hw * 2 + 0.006, c.hh * 2 + 0.006, col, al, 0.0025, 0.013);
    else if (c.kind === 'lever') D.box(c.P, c.x, c.y, 0.08 + g * 2, c.h * 2 + g * 2, col, al, 0.002, 0.0045);
    else D.disc(c.P, c.x, c.y, c.r + g, col, al, 0.002, 32, 0.0045);
  };
  D.hands = (recentre) => {
    inv.copy(room.matrixWorld).invert();
    rq.copy(room.quaternion).invert();
    for (const o of ptr) {
      o.p = null;
      if (!o.src || !o.c.visible || !ren.xr.isPresenting) continue;
      o.c.updateMatrixWorld(true); // where your hand is now, not where it was last frame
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
      if (!o.p) continue;
      if (!o.grab) aim(o);
      else hold(o);
      const c = o.grab || o.hot;
      if (c && c.kind !== 'glass') D.halo(c, HOT, 0.8, 0);
      if (o.i === 2) continue;
      const m = c ? meet(o, c.P) : null,
        a = add3(o.p, o.d, 0.075);
      if (m && m.t) {
        D.ink.add(a, c.P.at(m.x, m.y, 0.009), INK, 0.35, 0.0008);
        D.disc(c.P, m.x, m.y, 0.004, HOT, 1, 0.0016, 10, 0.03);
      } else if (!m) D.ink.add(a, add3(o.p, o.d, 0.3), INK, 0.12, 0.0008);
    }
  };
  return D;
}
export { TAU, DEG, clamp, add3, STEEL, KNOB, REDP, BONE, HOT, INK, GREEN };
