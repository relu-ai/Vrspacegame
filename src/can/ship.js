// TIN CAN: the ship and everything aboard it. No drawing here, so it can be tested without a headset.
// The rocks, the hunters, their guns and their torpedoes are the same ones as in the other games.
import { K, L3, dot3, sub, mad, mul, make, step, near, clear, revive, burst } from '../sim.js';
import { FOE, hunt, arrive } from '../enemy.js';
import { GUN } from '../guns.js';
const RATE = 2.4, // sim seconds in a real one. Slower than the other games: there is more to do with your hands
  DEG = Math.PI / 180,
  clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  unit = (a) => mul(a, 1 / (L3(a) || 1)),
  wrap = (d) => ((d % 360) + 360) % 360,
  turnTo = (a, b) => ((b - a + 540) % 360) - 180,
  ahead = (c) => [Math.sin(c * DEG), 0, -Math.cos(c * DEG)],
  bearing = (d) => wrap(Math.atan2(d[0], -d[2]) / DEG),
  lift = (d) => Math.atan2(d[1], Math.hypot(d[0], d[2])) / DEG;
// hunters suited to someone working levers. Everything not listed is as in the main game
Object.assign(FOE, {
  noise: 700,
  ears: 560,
  clang: 600,
  hold: 6,
  reload: 34,
  catch: 4.5,
  touch: 30,
  patience: 90,
  salvo: 1,
  arm: 150,
});
Object.assign(GUN, { range: 170, speed: 34, lag: 1.1, hit: 0.011, spread: 0.016, loose: 60, rest: 4.5, wind: 2.4 });
K.tac = 1.9;
const STEPS = ['STOP', 'CREEP', 'SLOW', 'HALF', 'FULL', 'FLANK'],
  SPEED = [0, 2.5, 4.5, 7.5, 11, 15], // units per sim second
  PUSH = [0.14, 0.14, 0.14, 0.3, 0.55, 1], // share of full power the helm may use. Under FOE.hush nobody hears it
  SYSTEMS = ['pumps', 'reactor', 'gyro', 'sensors', 'drive'],
  RANGES = [40, 80, 160, 320],
  REACH = 9, // cargo can be worked inside this (2.2 km)
  SLOW = 2.6; // and under this speed
const CAN = { decoys: 4, rounds: 400, pay: 100 };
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
    tele: 0,
    order: 0, // course you asked for
    course: 0, // course you are on
    level: 0, // height you asked for
    mark: null, // a point on the plot to steer for
    brake: false,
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
  w.foes = [];
  revive(w);
  S.home = w.s.p[1];
  Object.assign(S, {
    heat: 0,
    charge: 1,
    spool: 0,
    tele: 0,
    silent: false,
    order: 0,
    course: 0,
    level: 0,
    mark: null,
    track: null,
    armed: false,
    bay: false,
    clamp: false,
    over: null,
    decoys: CAN.decoys,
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
  w.foe = null;
  w.ts = [];
  w.want = Math.min(4, 1 + (S.run >> 1));
  w.foeAt = w.time + 2;
  Object.assign(S, { lines: [], contacts: [], fix: null, cargo: false, reel: 0, jobAt: S.time });
}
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
  } else if (name === 'tele') S.tele = clamp(Math.round(v), 0, 5);
  else if (name === 'course') {
    S.order = wrap(v);
    S.mark = null;
  } else if (name === 'level') S.level = clamp(v, -100, 100);
  else if (name === 'brake') S.brake = v;
  else if (name === 'dish') {
    S.dish = wrap(v);
    S.track = null;
  } else if (name === 'tilt') {
    S.tilt = clamp(v, -80, 80);
    S.track = null;
  } else if (name === 'track') pick(S);
  else if (name === 'arm') S.armed = v;
  else if (name === 'fire') S.firing = v;
  else if (name === 'range') S.range = clamp(S.range + v, 0, 3);
  else if (name === 'goto') {
    S.mark = v;
    if (v && v.level !== undefined) S.level = clamp(v.level, -100, 100);
  } else if (name === 'bearing') markBearing(S);
  else if (name === 'ping') {
    if (!live(S, 'sensors') || S.time - S.pingAt < 3) return say('no');
    S.pingAt = S.time;
    w.pulsed = w.time;
    S.front = 0;
    S.pingFrom = [...w.s.p];
    S.echoed = new Set();
    say('ping');
    if (w.job.state === 'find') S.reply = w.time + (2 * L3(sub(w.job.box.p, w.s.p))) / FOE.wave;
  } else if (name === 'decoy') {
    if (!S.decoys || !juice(S)) return say('no');
    S.decoys--;
    const u = unit([S.rnd() - 0.5, (S.rnd() - 0.5) * 0.4, S.rnd() - 0.5]);
    S.lure = { p: [...w.s.p], v: mad(w.s.v, u, 5), until: w.time + 55, next: w.time + 2 };
    // chaff first: for a few seconds neither light nor laser gets through
    (w.clouds ??= []).push({ p: [...w.s.p], r: 20, at: w.time });
    say('decoy');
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
    add(e.p, (0.55 * Math.sqrt(e.sig || 0) + (e.light ? 0.25 : 0.1)) * Math.max(0, 1.1 - R / 620) * thro, 'hunter', e);
    if (w.time - e.pinged < 1.4) add(e.p, 1.2 * Math.max(0.15, 1 - R / 800), 'pulse', e);
    if (e.firing) add(e.p, 1, 'guns', e);
  }
  for (const t of w.ts || []) add(t.p, 1.3 * Math.max(0.2, 1 - L3(sub(t.p, w.s.p)) / 700), 'torpedo', t);
  if (S.lure) add(S.lure.p, 0.6, 'decoy');
  return A;
}
function markBearing(S) {
  if (!live(S, 'sensors')) return S.ev.push('no');
  const c = S.heard?.filter((c) => Math.abs(turnTo(S.dish, c.b)) < 9).sort((a, b) => b.n - a.n)[0],
    b = c ? c.b + (S.rnd() - 0.5) * 2.5 : S.dish;
  S.lines.push({ p: [...S.w.s.p], u: ahead(b), at: S.time, life: 45, kind: c && c.kind !== 'decoy' ? 'hunter' : 'guess' });
  S.ev.push('mark');
}
// what the camera can hold on to: a torpedo first, then whichever hunter is nearest to where it points
function pick(S) {
  const { w } = S;
  if (S.track) return (S.track = null);
  const seen = (o) => clear(w, w.s.p, o.p),
    t = (w.ts || []).filter((t) => t.state === 'live' && seen(t)).sort((a, b) => L3(sub(a.p, w.s.p)) - L3(sub(b.p, w.s.p)))[0],
    e = w.foes.filter((e) => e.open && L3(sub(e.p, w.s.p)) < 320).sort((a, b) => off(S, a) - off(S, b))[0];
  S.track = t ? { o: t, kind: 'torpedo' } : e && off(S, e) < 50 ? { o: e, kind: 'hunter' } : null;
  S.ev.push(S.track ? 'lock' : 'no');
}
const off = (S, o) => Math.abs(turnTo(S.dish, bearing(sub(o.p, S.w.s.p))));
// ---------- the helm: it holds a course, a speed and a height, and slides round rocks if you give it time
function helm(S, h) {
  const { w } = S,
    s = w.s,
    tele = S.silent ? Math.min(S.tele, 2) : S.tele,
    power = live(S, 'drive') && S.spool > 0.9;
  let speed = SPEED[tele];
  if (S.mark) {
    const d = sub(S.mark.p, s.p),
      D = Math.hypot(d[0], d[2]);
    S.order = D > 2 ? bearing(d) : S.order;
    speed = Math.min(speed, 0.3 + Math.sqrt(2 * 0.2 * Math.max(0, D - (S.mark.stop ?? 3))));
    if (D < (S.mark.stop ?? 3) + 0.5) speed = 0;
  }
  if (live(S, 'gyro')) S.course = wrap(S.course + clamp(turnTo(S.course, S.order), -h * 11, h * 11));
  const n = ahead(S.course);
  s.nose = n;
  s.up = [0, 1, 0];
  s.om = [0, 0, 0];
  s.mass = S.cargo ? 1.5 : 1;
  let want = mul(n, speed * Math.max(0.15, Math.cos(turnTo(S.course, S.order) * DEG)));
  want[1] = clamp((S.home + S.level - s.p[1]) * 0.3, -Math.max(2, speed * 0.6), Math.max(2, speed * 0.6));
  // the rock you would hit first, if any
  const V = L3(s.v);
  S.close = null;
  if (V > 0.3) {
    const u = mul(s.v, 1 / V);
    for (const k of near(w, s.p, V > 8 ? 3 : 2)) {
      const d = sub(k.p, s.p),
        al = dot3(d, u);
      if (al <= 0 || al - k.r > V * 9 + 4) continue;
      const q = mad(d, u, -al),
        D = L3(q);
      if (D < k.r * 1.06 + 2.2 && (!S.close || al - k.r < S.close.t)) S.close = { t: al - k.r, q, D, k };
    }
  }
  if (S.close) {
    const c = S.close;
    c.eta = c.t / V;
    const side = c.D > 0.4 ? mul(c.q, -1 / c.D) : [0, 1, 0];
    want = mad(mul(want, clamp(c.t / (V * 5), 0.25, 1)), side, Math.min(5, 1.5 + V * 0.5));
  }
  let a = [0, 0, 0];
  if (power) {
    const dv = S.brake ? mul(s.v, -1) : sub(want, s.v),
      D = L3(dv),
      most = (K.sa * (S.brake ? 0.6 : PUSH[tele])) / s.mass;
    if (D > 0.05) a = mul(dv, Math.min(most, D / 0.8) / D);
  }
  s.a = mad(a, sub(s.a, a), Math.exp(-h / 0.2));
  if (L3(s.a) < 0.004) s.a = [0, 0, 0];
  s.retro = S.shooting ? 0.45 : 0; // your own gun is loud
}
function systems(S, dt) {
  const { w } = S,
    flow = live(S, 'pumps') && !S.silent,
    hot = live(S, 'reactor');
  S.spool = clamp(S.spool + (hot ? dt / 3 : -dt / 1.5), 0, 1);
  const push = L3(w.s.a) / K.sa;
  S.heat = clamp(
    S.heat +
      dt *
        ((hot ? (S.silent ? 0.011 : live(S, 'pumps') ? 0.006 : 0.035) : -0.01) +
          0.035 * push +
          (S.shooting ? 0.02 : 0) -
          (flow ? 0.028 : 0)),
    0,
    1,
  );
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
  // how hidden running silent makes you
  FOE.hush = S.silent ? 0.4 : 0.15;
  FOE.touch = S.silent ? 15 : 30;
  FOE.catch = S.silent ? 8 : 4.5;
}
function weapons(S, h) {
  const { w } = S;
  S.shooting = S.firing && S.armed && S.rounds > 0 && juice(S);
  if (!S.shooting) return;
  S.rounds = Math.max(0, S.rounds - 22 * h);
  const t = S.track;
  if (t?.kind !== 'torpedo' || t.o.state !== 'live') return;
  const D = L3(sub(t.o.p, w.s.p));
  if (D < 110 && clear(w, w.s.p, t.o.p) && S.rnd() < h * 0.45 * (1.15 - D / 110)) {
    t.o.state = 'spent';
    w.ts = w.ts.filter((q) => q !== t.o);
    S.killed = { p: [...t.o.p], at: S.time };
    S.track = null;
    S.ev.push('kill');
  }
}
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
      S.tilt += clamp(lift(d) - S.tilt, -dt * 120, dt * 120);
      if (t.kind === 'hunter') contact(S, t.o);
    }
    if (gone || S.lostFor > 1.2) {
      S.track = null;
      S.ev.push('unlock');
    }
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
  S.reachable = D < REACH && L3(w.s.v) < SLOW && juice(S);
  if (j.state === 'find') {
    if (S.reachable && S.bay && S.clamp && S.reeling) {
      S.reel += dt / 4;
      if (S.reel >= 1) {
        S.cargo = true;
        S.reel = 0;
        j.state = 'carry';
        j.drop = { p: spot(S, w.s.p, 300, 380) };
        S.lines = S.lines.filter((l) => l.kind !== 'cargo');
        S.fix = { p: j.drop.p, sure: true, drop: true };
        S.mark = null;
        S.ev.push('aboard');
      }
    } else S.reel = Math.max(0, S.reel - dt / 3);
  } else if (j.state === 'carry' && S.reachable && S.bay && !S.clamp) {
    S.cash += CAN.pay * S.run;
    S.run++;
    S.cargo = false;
    S.mark = null;
    S.hull = w.hull = Math.min(1, S.hull + 0.4);
    S.decoys = Math.min(CAN.decoys, S.decoys + 2);
    S.rounds = Math.min(CAN.rounds, S.rounds + 200);
    contract(S);
    S.ev.push('paid');
  }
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
      else if (w.time > S.lure.next) {
        // it sings. Any hunter not holding you in its light goes after it
        S.lure.next = w.time + 4;
        for (const e of w.foes)
          if (!e.lock && L3(sub(e.p, S.lure.p)) < 420)
            Object.assign(e, {
              est: { p: [...S.lure.p], v: [...S.lure.v] },
              fix: 0.6,
              heardAt: w.time,
              ghosts: [],
              roused: true,
            });
      }
    }
    hunt(w, h);
  }
  S.hull = Math.min(S.hull, w.hull ?? 1); // nothing mends itself in here
  w.hull = S.hull;
  for (const x of w.ev.splice(0)) if (!['lost', 'hit', 'wreck', 'rock', 'paint'].includes(x)) S.ev.push(x);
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
    T = (w.ts || []).filter((t) => t.state === 'live');
  return {
    light: F.some((e) => e.spot > 0.05 || e.lock),
    laser: F.some((e) => e.lock),
    torpedo: T.length > 0,
    heard: F.some((e) => e.hears && !S.silent),
    rock: !!S.close && S.close.eta < 5,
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
      const near = L3(sub(S.fix.p, S.w.s.p)) < 60; // from where you think it is, not from where it is
      if (!S.mark) return o(S.fix.sure ? 'CARGO IN SIGHT' : 'LINES CROSS', ['Touch the green mark', 'on the plot.'], 'plot');
      if (!S.tele) return o('GET THERE', ['SPEED lever up.', 'Up to SLOW is silent.'], 'tele');
      return o(
        'GET THERE',
        S.fix.sure
          ? ['Stop beside it.']
          : near
            ? ['Nothing here? Ping again.']
            : ['The lines are rough.', 'Ping again closer in.'],
        ...(near && !S.fix.sure ? ['ping'] : []),
      );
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
        S.tele ? '' : 'tele',
      );
    return o('ONE LINE', ['Far enough. PING again.'], 'ping');
  }
  if (S.reachable) return S.bay ? o('DELIVER', ['CLAMP off.'], 'clamp') : o('DELIVER', ['Open the BAY.'], 'bay');
  if (S.bay) return o('ABOARD', ['Shut the BAY.'], 'bay');
  if (!S.mark) return o('DELIVER', ['Touch the green mark', 'on the plot.'], 'plot');
  return o('DELIVER', [Math.round(S.away / 4) + ' km to go.', 'You are heavy now.']);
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
  STEPS,
  SPEED,
  RANGES,
  RATE,
  CAN,
  REACH,
  arrive,
  burst,
};
