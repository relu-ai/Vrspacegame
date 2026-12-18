// TIN CAN: the ship and everything aboard it. No drawing here, so it can be tested without a headset.
// The rocks, the hunters, their guns and their torpedoes are the same ones as in the other games.
import { K, L3, dot3, sub, mad, mul, make, step, near, clear, revive, burst, remove } from '../sim.js';
import { FOE, carries } from '../enemy.js';
import { arrive, learn, think, HUNT, FISH } from './hunter.js';
import { GUN } from '../guns.js';
const RATE = 2.4, // sim seconds in a real one. Slower than the other games: there is more to do with your hands
  DEG = Math.PI / 180,
  clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  unit = (a) => mul(a, 1 / (L3(a) || 1)),
  wrap = (d) => ((d % 360) + 360) % 360,
  turnTo = (a, b) => ((b - a + 540) % 360) - 180,
  ahead = (c, up = 0) => [Math.sin(c * DEG) * Math.cos(up * DEG), Math.sin(up * DEG), -Math.cos(c * DEG) * Math.cos(up * DEG)],
  bearing = (d) => wrap(Math.atan2(d[0], -d[2]) / DEG),
  lift = (d) => Math.atan2(d[1], Math.hypot(d[0], d[2])) / DEG;
// how far sound carries, and how hard their guns hit, in this game
Object.assign(FOE, { noise: 700, hush: 0.15, wave: 64 });
Object.assign(GUN, { speed: 34, lag: 1.1, hit: 0.011, spread: 0.016, loose: 60, rest: 4.5, wind: 2.4 });
// one engine, at the back. It is much weaker than in the other games, so a burn is a decision
K.sa = 1.1;
K.safe = 0.5;
const RANGES = [40, 80, 160, 320],
  REACH = 14, // cargo can be worked inside this (3.5 km)
  SLOW = 4, // and under this speed
  SYSTEMS = ['pumps', 'reactor', 'gyro', 'sensors', 'drive'],
  // the hole: a ring of boulders with a clear tunnel through it, and people inside who do not ask questions
  HOLE = {
    ring: 17, // from the middle to the middle of each boulder
    r: 7.6,
    mouth: 9, // the clear way through
    catch: 11.7, // the net inside holds you under this speed (7 km a real second). Any faster and you go out of the far side
    watch: 220, // its watchers see and hear this far (55 km)
    lane: 270, // how much of the way in has been cleared of rocks
  },
  CAN = { sinks: 3, rounds: 400, pay: 100 };
function create(rnd = Math.random) {
  const S = {
    w: null,
    run: 1,
    cash: 0,
    ev: [], // things worth a sound
    battery: false,
    on: { pumps: false, reactor: false, gyro: false, sensors: false, drive: false },
    trip: {},
    silent: false,
    heat: 0,
    charge: 1,
    spool: 0, // reactor, 0 to 1
    thr: 0, // the throttle, 0 to 1
    push: 0, // how hard it is really burning
    seen: 0,
    boost: 0, // sim seconds of boost left
    boostAt: -99,
    order: 0, // where you asked the nose to point
    course: 0, // where it points
    pitch: 0, // the same, up and down
    climb: 0,
    glow: 0, // how hot you look from outside
    assist: true, // the stabiliser: the ship goes where the nose points, at the speed on the lever
    stick: [0, 0],
    rate: [0, 0],
    auto: false, // the nose is being swung round to `order`
    view: 'nose', // what the camera follows: your ear, your nose, or the way you are really going
    zoom: false,
    eye: [0, 0],
    aim: 0, // how good the gun's lead is, 0 to 1
    dish: 0, // where you listen and where the camera looks
    tilt: 0,
    track: null,
    armed: false,
    firing: false,
    bay: false,
    clamp: false,
    reel: 0,
    reeling: false,
    range: 2,
    lines: [], // bearings drawn on the plot
    contacts: [], // hunters as you last saw them
    fix: null,
    water: [],
    waterAt: 0,
    over: null,
    time: 0,
    rnd,
  };
  fresh(S);
  return S;
}
function fresh(S) {
  const w = (S.w = make(520, S.rnd));
  w.t.state = 'gone';
  w.loop = false;
  w.ts = [];
  w.fish = [];
  w.reload = 0;
  w.foes = [];
  S.lure = null;
  revive(w);
  S.home = w.s.p[1];
  w.s.full = 1e9; // noise is set by the engine's power, below, not by how hard you happen to be pushed
  S.hole = null;
  Object.assign(S, {
    heat: 0,
    glow: 0,
    charge: 1,
    spool: 0,
    thr: 0,
    boost: 0,
    silent: false,
    order: 0,
    course: 0,
    pitch: 0,
    climb: 0,
    stick: [0, 0],
    rate: [0, 0],
    auto: false,
    view: 'nose',
    cargo: false,
    track: null,
    armed: false,
    bay: false,
    clamp: false,
    over: null,
    sinks: CAN.sinks,
    rounds: CAN.rounds,
    hull: 1,
    hurt: 0,
    battery: false,
    trip: {},
    lure: null,
    pingAt: -99,
    reply: null,
  });
  for (const k of SYSTEMS) S.on[k] = false;
  contract(S);
}
// somewhere open, not far above or below, with a rock near by
function spot(S, from, a, b) {
  const { w } = S;
  let p;
  for (let i = 0; i < 300; i++) {
    const g = S.rnd() * 6.283,
      d = a + S.rnd() * (b - a);
    p = [from[0] + Math.cos(g) * d, S.home + (S.rnd() * 2 - 1) * 45, from[2] + Math.sin(g) * d];
    const gap = Math.min(...near(w, p, 1).map((k) => L3(sub(k.p, p)) - k.r), 99);
    if (gap > 7 && (gap < 22 || i > 150)) break;
  }
  return p;
}
function contract(S) {
  const { w } = S;
  w.job = { state: 'find', box: { p: spot(S, w.s.p, 320, 400) }, drop: null };
  w.foes = [];
  w.fish = [];
  w.reload = 0;
  // they know about the cargo, and not about you. All of them start out round it
  for (let i = 0; i < Math.min(4, 1 + (S.run >> 1)); i++) arrive(S, w.job.box.p);
  Object.assign(S, {
    burned: false,
    lines: [],
    contacts: [],
    fix: null,
    cargo: false,
    reel: 0,
    jobAt: S.time,
  });
}
// where the cargo goes
function dig(S) {
  const { w } = S,
    p = spot(S, w.s.p, 330, 400),
    back = bearing(sub(w.s.p, p)),
    g = back + (S.rnd() < 0.5 ? -1 : 1) * (45 + S.rnd() * 50), // never simply on your way
    ax = ahead(g),
    side = [-ax[2], 0, ax[0]];
  // clear the ground, and the way in
  for (let d = -30; d <= HOLE.lane; d += 13)
    for (const k of near(w, mad(p, ax, d), 1)) {
      const e = sub(k.p, p),
        al = dot3(e, ax),
        off = L3(mad(e, ax, -al));
      if (!k.pin && (Math.abs(al) < 34 ? off < 34 + k.r : al > 0 && al < HOLE.lane && off < 11 + k.r)) remove(w, k);
    }
  const ring = [];
  for (const m of [-1, 1])
    for (let i = 0; i < 7; i++) {
      const a = ((i + (m > 0 ? 0.5 : 0)) / 7) * Math.PI * 2,
        at = mad(mad(mad(p, ax, m * 5.5), side, Math.cos(a) * HOLE.ring), [0, 1, 0], Math.sin(a) * HOLE.ring),
        k = {
          p: at,
          at,
          r: HOLE.r * (0.94 + 0.1 * S.rnd()),
          c: [0, 0, 0],
          q: [S.rnd() * 6, S.rnd() * 6, S.rnd() * 6, S.rnd() * 6],
          n: 0,
          v: [0, 0, 0],
          w: [0, 0, 0],
          age: w.time,
          pin: true,
          known: S.time + 0.01,
        };
      ring.push(k);
      (w.loose ??= []).push(k);
      w.rocks.push(k);
    }
  w.broke = (w.broke || 0) + 1;
  S.hole = { p, ax, ring, al: 1e9, off: 1e9 };
}
function fillIn(S) {
  const { w } = S;
  if (!S.hole) return;
  w.loose = (w.loose || []).filter((k) => !k.pin);
  w.rocks = w.rocks.filter((k) => !k.pin);
  w.broke = (w.broke || 0) + 1;
  S.hole = null;
}
// how far off a hunter with a clear view can feel your heat
const warmth = (S) => 40 * Math.min(1, S.glow * 8 + 0.35) + 300 * Math.pow(S.glow, 1.2);
// ---------- what has power
const juice = (S) => S.battery && (S.charge > 0 || S.spool > 0.9);
const live = (S, k) => (k === 'reactor' ? S.battery && S.on.reactor && !S.trip.reactor : juice(S) && S.on[k] && !S.trip[k]);
function pop(S, k) {
  if (!S.on[k] || S.trip[k]) return;
  S.trip[k] = true;
  S.ev.push('trip');
  S.last = k;
}
// ---------- everything the pilot can do. One name for each control
function act(S, name, v) {
  const { w } = S,
    say = (x) => S.ev.push(x);
  if (name === 'battery') {
    if (S.over && v) {
      if (S.over === 'lost') S.run = 1;
      fresh(S);
      say('newship');
    }
    S.battery = v;
    say(v ? 'bus' : 'dead');
    return;
  }
  if (S.over) return;
  if (SYSTEMS.includes(name)) {
    // throwing a tripped breaker resets it
    if (S.trip[name]) S.trip[name] = false;
    else S.on[name] = v;
    if (name === 'reactor' && S.on.reactor) say('spool');
    return;
  }
  if (name === 'silent') {
    S.silent = v && juice(S);
    say(S.silent ? 'hush' : 'wake');
  } else if (name === 'thr') S.thr = clamp(v, 0, 1);
  else if (name === 'assist') S.assist = v;
  else if (name === 'stick') {
    S.stick = v;
    if (v[0] || v[1]) S.auto = false;
  } else if (name === 'boost') {
    if (!live(S, 'drive') || S.spool < 0.9 || S.time - S.boostAt < 8) return say('no');
    S.boost = 1.8;
    S.boostAt = S.time;
    say('boost');
  } else if (name === 'course') ((S.order = wrap(v)), (S.auto = true));
  else if (name === 'pitch') ((S.pitch = clamp(v, -70, 70)), (S.auto = true));
  else if (name === 'flip') {
    S.order = wrap(S.course + 180);
    S.pitch = -S.climb;
    S.auto = true;
    say('flip');
  } else if (name === 'dish') {
    S.dish = wrap(v);
    S.track = null;
    S.view = 'ear';
  } else if (name === 'view') {
    S.view = v;
    S.track = null;
  } else if (name === 'zoom') S.zoom = !S.zoom;
  else if (name === 'track') pick(S);
  else if (name === 'arm') S.armed = v;
  else if (name === 'fire') S.firing = v;
  else if (name === 'range') S.range = clamp(S.range + v, 0, 3);
  else if (name === 'bearing') markBearing(S);
  else if (name === 'ping') {
    if (!live(S, 'sensors') || S.time - S.pingAt < 3) return say('no');
    S.pingAt = S.time;
    w.pulsed = w.time;
    S.front = 0;
    S.pingFrom = [...w.s.p];
    S.echoed = new Set();
    S.pingW = w.time;
    say('ping');
    if (w.job.state === 'find') S.reply = w.time + (2 * L3(sub(w.job.box.p, w.s.p))) / FOE.wave;
  } else if (name === 'sink') {
    if (!S.sinks || !juice(S)) return say('no');
    S.sinks--;
    // all your heat goes into a lump of metal, and the lump goes out of the side
    const n = ahead(S.course, S.climb),
      hot = 0.35 + 0.65 * S.heat;
    S.lure = {
      p: [...w.s.p],
      v: mad(w.s.v, unit([-n[2], 0.3 * (S.rnd() - 0.5), n[0]]), S.rnd() < 0.5 ? 5 : -5),
      hot,
      until: w.time + 70 * hot,
    };
    S.heat *= 0.1;
    S.glow *= 0.2;
    // chaff goes with it: for a few seconds neither heat nor echoes get through
    (w.clouds ??= []).push({ p: [...w.s.p], r: 20, at: w.time });
    say('sink');
  } else if (name === 'bay') S.bay = v;
  else if (name === 'clamp') {
    if (v && !S.bay) return say('no');
    S.clamp = v;
    say('clamp');
  } else if (name === 'reel') S.reeling = v;
  else if (name === 'eject') {
    S.over = 'ejected';
    S.battery = false;
    w.over = 'out';
    say('eject');
  }
}
// ---------- ears. Everything that makes a noise out there, as a bearing and a loudness. Your own engine drowns it out
function listen(S) {
  const { w } = S,
    A = [],
    add = (p, level, kind, e) => {
      const d = sub(p, w.s.p),
        n = level - own;
      if (n > 0.04) A.push({ b: bearing(d), el: lift(d), n: Math.min(1, n), kind, e, p });
    },
    own = S.silent ? 0 : Math.max(0, (w.s.sig || 0) * 1.1 - 0.05);
  for (const e of w.foes) {
    const R = L3(sub(e.p, w.s.p)),
      thro = e.open ? 1 : 0.65;
    // running, you can hear it a long way off. Drifting, hardly at all, and then it is the one listening
    add(
      e.p,
      e.dash ? (0.6 * Math.sqrt(e.sig) + 0.12) * Math.max(0, 1.1 - R / 620) * thro : 0.3 * Math.max(0, 1 - R / 120) * thro,
      'hunter',
      e,
    );
    if (w.time - e.pinged < 1.4) add(e.p, 1.2 * Math.max(0.15, 1 - R / 800), 'pulse', e);
    if (e.firing) add(e.p, 1, 'guns', e);
  }
  for (const t of w.fish) add(t.p, 1.25 * Math.max(0.25, 1 - L3(sub(t.p, w.s.p)) / 600), 'torpedo', t);
  if (S.lure) add(S.lure.p, 0.6, 'sink');
  return A;
}
function markBearing(S) {
  if (!live(S, 'sensors')) return S.ev.push('no');
  const c = S.heard?.filter((c) => Math.abs(turnTo(S.dish, c.b)) < 9).sort((a, b) => b.n - a.n)[0],
    b = c ? c.b + (S.rnd() - 0.5) * 2.5 : S.dish;
  S.lines.push({ p: [...S.w.s.p], u: ahead(b), at: S.time, life: 45, kind: c && c.kind !== 'sink' ? 'hunter' : 'guess' });
  S.ev.push('mark');
}
// TRACK takes hold of whatever you are listening to, if the camera has a clear view of it. It will not go looking
const EAR = 20;
function pick(S) {
  const { w } = S;
  if (S.track) return (S.track = null);
  const A = live(S, 'sensors')
      ? (S.heard || []).filter(
          (c) => ['hunter', 'pulse', 'guns', 'torpedo'].includes(c.kind) && Math.abs(turnTo(S.dish, c.b)) < EAR,
        )
      : [],
    c = A.filter((c) => clear(w, w.s.p, c.e.p)).sort(
      (a, b) =>
        Math.abs(turnTo(S.dish, a.b)) -
        Math.abs(turnTo(S.dish, b.b)) +
        (a.kind === 'torpedo' ? -4 : 0) -
        (b.kind === 'torpedo' ? -4 : 0),
    )[0];
  S.track = c ? { o: c.e, kind: c.kind === 'torpedo' ? 'torpedo' : 'hunter' } : null;
  S.aim = 0;
  S.ev.push(S.track ? 'lock' : A.length ? 'blocked' : 'no');
}
// ---------- flying. Take the stick and the nose follows your hand. With the stabiliser on, the ship follows the nose, and the
// lever is how fast. Switch it off and there is only one engine, pushing along the nose, and everything else is up to you
const SILENT = 1 / 3, // the lever up to this mark stays under what a hunter can hear
  QUICK = [5, 11], // speed at that mark, and at the top
  shove = (t) =>
    t <= 0.01
      ? 0
      : t <= SILENT
        ? FOE.hush * 0.95 * (t / SILENT)
        : FOE.hush + (1 - FOE.hush) * Math.pow((t - SILENT) / (1 - SILENT), 1.3),
  pace = (t) => (t <= SILENT ? (QUICK[0] * t) / SILENT : QUICK[0] + ((QUICK[1] - QUICK[0]) * (t - SILENT)) / (1 - SILENT));
function helm(S, h) {
  const { w } = S,
    s = w.s,
    power = live(S, 'drive') && S.spool > 0.9;
  if (live(S, 'gyro')) {
    const k = 1 - Math.exp(-h / 0.35),
      to = S.auto
        ? [clamp(turnTo(S.course, S.order) * 0.9, -36, 36), clamp((S.pitch - S.climb) * 0.9, -26, 26)]
        : [S.stick[0] * Math.abs(S.stick[0]) ** 0.6 * 26, S.stick[1] * Math.abs(S.stick[1]) ** 0.6 * 20];
    for (const i of [0, 1]) S.rate[i] += (to[i] - S.rate[i]) * k;
    S.course = wrap(S.course + S.rate[0] * h);
    S.climb = clamp(S.climb + S.rate[1] * h, -70, 70);
    if (!S.auto) ((S.order = S.course), (S.pitch = S.climb));
    else if (Math.abs(turnTo(S.course, S.order)) < 0.4 && Math.abs(S.pitch - S.climb) < 0.4) S.auto = false;
  }
  const n = ahead(S.course, S.climb),
    V = L3(s.v),
    load = S.cargo ? 0.85 : 1;
  s.nose = n;
  s.up = [0, 1, 0];
  s.om = [0, 0, 0];
  s.mass = 1;
  const kick = S.boost > 0 && power;
  if (S.boost > 0) S.boost -= h;
  S.push = power ? (kick ? 1 : S.silent && S.assist ? 0 : shove(S.thr)) : 0;
  let a = [0, 0, 0];
  if (power && S.assist) {
    if (S.silent && !kick) {
      // engine off. You keep the speed you had, and little puffs of cold gas bend it slowly towards the nose
      const c = V > 0.2 ? dot3(s.v, n) / V : 0;
      if (c > 0.3 && c < 0.99999) a = mul(sub(mul(n, V), s.v), 0.16);
    } else {
      let want = mul(n, kick ? 11.4 : pace(S.thr) * load);
      // a brush with a rock gets a nudge away from it. Flying straight at one does not
      const C = S.close;
      if (C && C.D > C.k.r * 0.6 && C.eta < 6) want = mad(want, C.off, -2.5);
      const dv = sub(want, s.v),
        D = L3(dv),
        // what is left of a boost dies away slowly, if you leave the lever up
        most = kick ? 5 : V > pace(S.thr) + 0.5 && S.thr > 0.05 && S.time - S.boostAt < 9 ? 0.4 : 1.5;
      if (D > 0.02) a = mul(dv, Math.min(most, D / 0.5) / D);
    }
  } else if (power) a = mul(n, kick ? 3.2 * load : S.push * K.sa * load);
  s.a = mad(a, sub(s.a, a), Math.exp(-h / 0.12));
  if (L3(s.a) < 0.003) s.a = [0, 0, 0];
  s.retro = Math.max(S.push, S.shooting ? 0.45 : 0); // how loud you are
  // the rock you would hit first, if any
  S.close = null;
  if (V > 0.3) {
    const u = mul(s.v, 1 / V);
    for (const k of near(w, s.p, V > 8 ? 3 : 2)) {
      const d = sub(k.p, s.p),
        al = dot3(d, u);
      if (al <= 0 || al - k.r > V * 14 + 4) continue;
      const q = mad(d, u, -al),
        D = L3(q);
      if (D < k.r * 1.05 + 1.2 && (!S.close || al - k.r < S.close.t))
        S.close = { t: al - k.r, D, k, off: mul(q, 1 / (D || 1)), eta: (al - k.r) / V };
    }
  }
}
function systems(S, dt) {
  const { w } = S,
    flow = live(S, 'pumps') && !S.silent,
    hot = live(S, 'reactor');
  S.spool = clamp(S.spool + (hot ? dt / 3 : -dt / 1.5), 0, 1);
  // heat comes from the reactor and from anything you do. The radiators throw it out, where it can be seen.
  // Run silent and they shut: nobody sees you, and all of it stays in here with you
  const shut = S.silent || !live(S, 'pumps'),
    made = (hot ? (S.silent ? 0.024 : 0.012) : 0) + 0.055 * S.push + (S.boost > 0 ? 0.42 : 0) + (S.shooting ? 0.05 : 0),
    out = shut ? (hot ? 0 : 0.004) : 0.018 + 0.075 * S.heat;
  S.heat = clamp(S.heat + dt * (made - out), 0, 1);
  const show = shut ? 0.02 : S.heat;
  S.glow += (show - S.glow) * (1 - Math.exp(-dt / (show > S.glow ? 1.2 : 2)));
  if (S.battery) S.charge = clamp(S.charge + dt * (S.spool > 0.9 ? 0.03 : -0.01), 0, 1);
  if (S.heat >= 1) {
    pop(S, 'reactor');
    if (S.silent) {
      S.silent = false;
      S.ev.push('wake');
    }
    S.heat = 0.82;
    w.clang = { at: w.time, loud: 0.25 }; // the relief valves are not quiet
    S.ev.push('steam');
  }
  if (S.silent && !juice(S)) S.silent = false;
  S.seen = warmth(S);
}
function weapons(S, h) {
  const { w } = S;
  S.shooting = S.firing && S.armed && S.rounds > 0 && juice(S);
  if (!S.shooting) return;
  S.rounds = Math.max(0, S.rounds - 22 * h);
  const t = S.track;
  if (!t || !clear(w, w.s.p, t.o.p)) return;
  const D = L3(sub(t.o.p, w.s.p));
  if (D > GUNS.reach) return;
  const good = S.aim * S.aim * (1.2 - D / GUNS.reach);
  if (t.kind === 'torpedo' && t.o.state === 'live' && S.rnd() < h * 0.42 * good) {
    t.o.state = 'spent';
    w.fish = w.fish.filter((q) => q !== t.o);
    S.killed = { p: [...t.o.p], at: S.time };
    S.track = null;
    S.ev.push('kill');
  } else if (t.kind === 'hunter' && !(t.o.dazed > w.time) && S.rnd() < h * 0.16 * good) {
    // a hunter is armoured. Its ears are not
    t.o.dazed = w.time + GUNS.blind;
    S.ev.push('smash');
  }
}
const GUNS = { reach: 150, blind: 60 };
// ---------- what the plot knows
function senses(S, dt) {
  const { w } = S,
    s = w.s,
    ok = live(S, 'sensors');
  S.heard = ok ? listen(S) : [];
  if (ok) {
    // close rocks show up by themselves
    for (const k of w.rocks) if (!k.known && L3(sub(k.p, s.p)) - k.r < 75 && S.rnd() < dt * 2.5) k.known = S.time;
    // a ping shows everything it passes, and any hunter it can reach in a straight line
    if (S.front !== null && S.front !== undefined) {
      S.front += FOE.wave * RATE * dt;
      for (const k of w.rocks) if (!k.known && L3(sub(k.p, S.pingFrom)) - k.r < S.front) k.known = S.time;
      for (const e of w.foes)
        if (!S.echoed.has(e) && L3(sub(e.p, S.pingFrom)) < S.front) {
          S.echoed.add(e);
          if (e.open) contact(S, e);
        }
      if (S.front > 500) S.front = null;
    }
    if (S.reply && w.time > S.reply) {
      S.reply = null;
      if (w.job.state === 'find') {
        const d = sub(w.job.box.p, s.p),
          r = () => (S.rnd() - 0.5) * 0.035,
          u = unit(mad(unit(d), [r(), r(), r()], 1));
        S.lines = S.lines.filter((l) => l.kind !== 'cargo' || S.lines.filter((x) => x.kind === 'cargo').length < 4);
        S.lines.push({ p: [...s.p], u, at: S.time, life: 1e9, kind: 'cargo' });
        S.replied = { b: bearing(u), el: lift(u), at: S.time };
        cross(S);
        S.ev.push('reply');
      }
    }
  }
  const t = S.track;
  if (t) {
    const gone = t.kind === 'torpedo' ? t.o.state !== 'live' : !w.foes.includes(t.o);
    if (gone || !clear(w, s.p, t.o.p)) S.lostFor = (S.lostFor || 0) + dt;
    else {
      S.lostFor = 0;
      const d = sub(t.o.p, s.p);
      S.dish = wrap(S.dish + clamp(turnTo(S.dish, bearing(d)), -dt * 160, dt * 160));
      // the lead settles while you hold it. Burning shakes it
      S.aim = clamp(S.aim + dt * (S.push > 0.2 ? -0.6 : 0.5), 0, 1);
      if (t.kind === 'hunter') contact(S, t.o);
    }
    if (gone || S.lostFor > 1.2) {
      S.track = null;
      S.ev.push('unlock');
    }
  }
  // the camera looks where you listen, and finds the height of it by itself
  let to;
  if (S.track) ((to = sub(S.track.o.p, s.p)), (to = [bearing(to), lift(to)]));
  else if (S.view === 'nose') to = [S.course, S.climb];
  else if (S.view === 'drift' && L3(s.v) > 0.15) to = [bearing(s.v), lift(s.v)];
  else if (S.view === 'drift') to = [S.course, S.climb];
  else {
    const c = S.heard.filter((c) => Math.abs(turnTo(S.dish, c.b)) < EAR).sort((a, b) => b.n - a.n)[0];
    to = [S.dish, c ? c.el : 0];
  }
  const k = 1 - Math.exp(-dt * (S.track ? 14 : 7));
  S.eye = [wrap(S.eye[0] + turnTo(S.eye[0], to[0]) * k), S.eye[1] + (to[1] - S.eye[1]) * k];
  // a new sound gets a click, whatever it is. Finding out what is up to you
  for (const c of S.heard)
    if (c.e && c.n > 0.12) {
      if (S.time - (c.e.hd ?? -99) > 12) S.ev.push('contact');
      c.e.hd = S.time;
    }
  S.lines = S.lines.filter((l) => S.time - l.at < l.life);
  S.contacts = S.contacts.filter((c) => S.time - c.at < 90 && w.foes.includes(c.e));
  const j = w.job;
  if (j.state === 'find' && ok && L3(sub(j.box.p, s.p)) < 70 && clear(w, s.p, j.box.p)) S.fix = { p: [...j.box.p], sure: true };
}
function contact(S, e) {
  const c = S.contacts.find((c) => c.e === e);
  if (c) Object.assign(c, { p: [...e.p], v: [...e.v], at: S.time });
  else S.contacts.push({ e, p: [...e.p], v: [...e.v], at: S.time });
}
// where the reply lines cross. One line is only a direction. Two from well apart give you a place
function cross(S) {
  const L = S.lines.filter((l) => l.kind === 'cargo');
  if (S.fix?.sure) return;
  let best = null;
  for (let i = 0; i < L.length; i++)
    for (let j = i + 1; j < L.length; j++) {
      const a = L[i],
        b = L[j],
        r = sub(a.p, b.p),
        k = dot3(a.u, b.u),
        d = dot3(a.u, r),
        e = dot3(b.u, r),
        D = 1 - k * k;
      if (D < 0.012) continue; // nearly the same direction: no use
      const t = (k * e - d) / D,
        u = (e - k * d) / D;
      if (t < 0 || u < 0 || t > 700) continue;
      if (!best || D > best.D)
        best = {
          D,
          p: mul(
            [0, 1, 2].map((i) => a.p[i] + a.u[i] * t + b.p[i] + b.u[i] * u),
            0.5,
          ),
        };
    }
  if (best) S.fix = { p: best.p, sure: false };
}
// ---------- cargo
function cargo(S, dt) {
  const { w } = S,
    j = w.job,
    at = j.state === 'find' ? j.box.p : j.drop?.p,
    D = at ? L3(sub(at, w.s.p)) : 1e9;
  S.away = D;
  S.reachable = j.state === 'find' && D < REACH && L3(w.s.v) < SLOW && juice(S);
  if (j.state === 'find') {
    if (S.reachable && S.bay && S.clamp && S.reeling) {
      S.reel += dt / 4;
      if (S.reel >= 1) {
        S.cargo = true;
        S.reel = 0;
        j.state = 'carry';
        dig(S);
        j.drop = { p: S.hole.p };
        S.lines = S.lines.filter((l) => l.kind !== 'cargo');
        S.fix = { p: j.drop.p, sure: true, drop: true };
        S.ev.push('aboard');
        // with the cargo gone they go and look where it might be taken. From the second run there is one waiting there too
        for (const e of w.foes) if (e.mood === 'patrol') e.post = [...S.hole.p];
        if (S.run > 1 && w.foes.length < 4) arrive(S, S.hole.p);
      }
    } else S.reel = Math.max(0, S.reel - dt / 3);
    return;
  }
  const H = S.hole,
    d = sub(w.s.p, H.p),
    V = L3(w.s.v);
  for (const k of H.ring) ((k.p = [...k.at]), (k.v = [0, 0, 0]));
  H.al = dot3(d, H.ax);
  H.off = L3(mad(d, H.ax, -H.al));
  const loud = (w.s.sig || 0) > FOE.hush * 1.02 || S.time - S.pingAt < 2,
    R = L3(d);
  H.near = R < HOLE.watch;
  // the watchers want you quiet and cold. If they notice you, everybody does
  if (H.near && !S.burned && (loud || S.glow > 0.2) && clear(w, w.s.p, mad(H.p, H.ax, H.al > 0 ? 14 : -14))) {
    S.notice = (S.notice || 0) + dt;
    if (S.notice > 3) {
      S.burned = true;
      S.ev.push('burned');
      for (const e of w.foes) learn(S, e, 0.6);
    }
  } else S.notice = Math.max(0, (S.notice || 0) - dt);
  // the net reaches a little way out, and draws you to the middle
  if (Math.abs(H.al) < 45 && H.off < 22 && H.off > 1) w.s.v = mad(w.s.v, mad(d, H.ax, -H.al), (-dt * 0.8) / H.off);
  if (Math.abs(H.al) < 5 && H.off < HOLE.mouth + 1) {
    if (V > HOLE.catch) {
      if (!H.missed) S.ev.push('missed');
      H.missed = true;
      return;
    }
    S.last = { pay: Math.round((CAN.pay * S.run) / (S.burned ? 2 : 1)), clean: !S.burned };
    S.cash += S.last.pay;
    S.run++;
    S.cargo = false;
    S.hull = w.hull = Math.min(1, S.hull + 0.4);
    S.sinks = CAN.sinks;
    S.rounds = Math.min(CAN.rounds, S.rounds + 200);
    S.heat = S.glow = 0;
    S.charge = 1;
    S.clamp = false;
    S.thr = 0;
    S.silent = false;
    S.course = S.order = bearing(H.ax);
    S.climb = S.pitch = 0;
    w.s.p = mad(H.p, H.ax, 24);
    w.s.v = mul(H.ax, 1.5);
    fillIn(S);
    contract(S);
    S.ev.push('paid');
  } else if (R > 30) H.missed = false;
}
// ---------- one frame
function tick(S, dt) {
  S.time += dt;
  const { w } = S;
  if (S.over) {
    if (S.time - S.overAt < 6) step(w, dt * RATE);
    w.ev.length = 0;
    return;
  }
  systems(S, dt);
  let n = dt * RATE;
  while (n > 1e-9 && !w.over) {
    const h = Math.min(0.04, n);
    n -= h;
    helm(S, h);
    weapons(S, h);
    step(w, h);
    if (S.lure) {
      S.lure.p = mad(S.lure.p, S.lure.v, h);
      if (w.time > S.lure.until) S.lure = null;
    }
    think(S, h);
  }
  S.hull = Math.min(S.hull, w.hull ?? 1); // nothing mends itself in here
  w.hull = S.hull;
  for (const x of w.ev.splice(0)) if (!['lost', 'hit', 'wreck', 'rock', 'paint', 'launch'].includes(x)) S.ev.push(x);
  for (const q of (w.hits || []).splice(0)) {
    S.hurt += q.n;
    S.jolt = { at: S.time, n: q.n };
    if (S.hurt > 0.075) {
      S.hurt = 0;
      const up = SYSTEMS.filter((k) => S.on[k] && !S.trip[k]);
      if (up.length) pop(S, up[(S.rnd() * up.length) | 0]);
    }
  }
  senses(S, dt);
  cargo(S, dt);
  if (w.over && !S.over) {
    S.over = 'lost';
    S.cash = 0;
    S.battery = false;
    S.ev.push('lost');
  }
  if (S.over) S.overAt = S.time;
  if (S.time > S.waterAt) {
    S.waterAt = S.time + 0.2;
    S.water.unshift(
      live(S, 'sensors')
        ? S.heard.map((c) => ({ b: wrap(c.b + (S.rnd() - 0.5) * 3 * (1.2 - c.n)), n: c.n, kind: c.kind }))
        : null,
    );
    if (S.water.length > 60) S.water.pop();
  }
}
// ---------- warnings
function lamps(S) {
  const { w } = S,
    F = w.foes || [],
    T = w.fish;
  return {
    echo: S.time - (S.echoAt ?? -99) < 3, // a ping just went back off you
    fixed: F.some((e) => e.aiming > 1 || e.sees), // one of them is sure enough to shoot
    torpedo: S.track?.kind === 'torpedo' && T.includes(S.track.o), // only once the camera has it. Until then it is a noise
    heard: F.some((e) => e.hears),
    seen: F.some((e) => e.felt),
    rock: !!S.close && S.close.eta < 13,
    heat: S.heat > 0.75,
    hull: S.hull < 0.45,
    reach: S.reachable,
  };
}
// ---------- the orders: one job at a time, and which control it needs
function orders(S) {
  const j = S.w.job,
    o = (head, lines, ...use) => ({ head, lines, use });
  if (S.over === 'lost') return o('SHIP LOST', ['The money went with it.', 'BATTERY on for another.'], 'battery');
  if (S.over === 'ejected') return o('YOU GOT OUT', ['Money kept: ' + S.cash, 'BATTERY on for another.'], 'battery');
  if (!S.battery) return o('COLD SHIP', ['Throw BATTERY.'], 'battery');
  for (const k of SYSTEMS) if (S.trip[k]) return o(k.toUpperCase() + ' TRIPPED', ['Throw its breaker again.'], k);
  const start = {
    pumps: 'Coolant first.',
    reactor: 'Then the reactor.',
    gyro: 'So it can steer.',
    sensors: 'So you can hear.',
    drive: 'And the engine.',
  };
  for (const k of SYSTEMS) if (!S.on[k]) return o('START UP', ['Throw ' + k.toUpperCase() + '.', start[k]], k);
  if (S.spool < 0.9) return o('START UP', ['Reactor coming up.']);
  if (j.state === 'find') {
    if (S.reachable) {
      if (!S.bay) return o('PICK UP', ['Open the BAY.'], 'bay');
      if (!S.clamp) return o('PICK UP', ['CLAMP on.'], 'clamp');
      return o('PICK UP', ['Hold REEL.'], 'reel');
    }
    if (S.fix) {
      const D = L3(sub(S.fix.p, S.w.s.p)),
        V = L3(S.w.s.v);
      if (S.fix.sure && D < REACH * 2.5 && V < SLOW * 1.5)
        return o('CARGO IN SIGHT', [
          'Get inside ' + REACH / 4 + ' KM',
          'and under ' + (SLOW * 0.6).toFixed(1) + ' KM/S.',
          'It is ' + (D / 4).toFixed(1) + ' KM off.',
        ]);
      if (!S.fix.sure && D < 60) return o('NOTHING HERE?', ['The lines were rough.', 'PING again.'], 'ping');
      if (S.assist)
        return o(
          'GO AND GET IT',
          ['Take the STICK. Put the', 'green mark in the middle', 'of the camera.', 'Lever OFF stops you.'],
          ...(V < 0.5 && !S.thr ? ['stick', 'thr'] : []),
        );
      return o('ON THE WAY', ['To stop: throttle OFF,', 'FLIP, then burn. Do it', 'before TO STOP = TO GO.']);
    }
    const n = S.lines.filter((l) => l.kind === 'cargo').length;
    if (S.reply) return o('LISTENING', ['Waiting for an answer.']);
    if (!n) return o('FIND THE CARGO', ['PING. It answers.', 'They hear it too.'], 'ping');
    const last = S.lines.filter((l) => l.kind === 'cargo').at(-1),
      r = sub(S.w.s.p, last.p),
      gone = L3(mad(r, last.u, -dot3(r, last.u))); // only sideways counts: going straight at it gives the same line again
    if (gone < 45)
      return o(
        'ONE LINE',
        ['That is the way to it.', 'Go sideways to the line,', 'then ping again.', Math.round(gone / 4) + ' of 11 km'],
        L3(S.w.s.v) > 1 ? '' : 'thr',
      );
    return o('ONE LINE', ['Far enough. PING again.'], 'ping');
  }
  if (S.bay) return o('ABOARD', ['Shut the BAY.'], 'bay');
  const H = S.hole,
    far = H.al > HOLE.watch,
    lane = H.off < 24 && H.al > 0;
  if (H.missed) return o('TOO FAST', ['The net holds you under', (HOLE.catch * 0.6).toFixed(1) + ' KM/S. Go round again.']);
  if (S.burned) return o('THEY SAW YOU', ['Half pay. Get in', 'the hole anyway.', Math.round(L3(sub(S.w.s.p, H.p)) / 4) + ' KM']);
  if (lane && !far)
    return o(
      'IN THE LANE',
      [
        S.silent ? 'Steer down the hoops.' : 'RUN SILENT, now.',
        'Under ' + (HOLE.catch * 0.6).toFixed(1) + ' KM/S.',
        Math.round(H.al / 4) + ' KM',
      ],
      S.silent ? '' : 'silent',
    );
  if (lane) return o('LINED UP', ['Aim down the hoops.', 'BOOST, then RUN SILENT,', 'and glide in.'], 'boost');
  return o('THE HOLE', [
    'Fly to the far end of',
    'the green line, then',
    'turn down it.',
    'They watch inside ' + HOLE.watch / 4 + ' KM.',
  ]);
}
export {
  create,
  act,
  tick,
  live,
  lamps,
  orders,
  ahead,
  bearing,
  lift,
  wrap,
  turnTo,
  SYSTEMS,
  RANGES,
  RATE,
  CAN,
  REACH,
  SLOW,
  HOLE,
  GUNS,
  SILENT,
  warmth,
  carries,
  HUNT,
  FISH,
  arrive,
  burst,
};
