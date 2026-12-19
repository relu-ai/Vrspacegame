// DARK RUN: a small patch of space round a ringed planet, and everybody trying to make a living in it. No drawing here.
// Positions are in Mm (thousands of km), x to the east and y to the north. Speeds are in km/s.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  wrap = (d) => ((d % 360) + 360) % 360,
  turnTo = (a, b) => ((b - a + 540) % 360) - 180,
  DEG = Math.PI / 180,
  GEE = 0.00981,
  sub = (a, b) => [a[0] - b[0], a[1] - b[1]],
  len = (a) => Math.hypot(a[0], a[1]),
  bear = (d) => wrap(Math.atan2(d[0], d[1]) / DEG),
  dir = (b) => [Math.sin(b * DEG), Math.cos(b * DEG)];
const PLANET = 60,
  RINGS = [76, 140];
const R = {
  glow: 0.3, // how bright a running reactor is
  hull: 0.03, // and a ship with everything off
  faint: 0.08, // anything fainter than this is lost in the sky
  top: 5, // g, with the lever right up
  flares: 2,
  gas: 100,
  puff: 5, // gas for one shove
  torp: 15, // g
  holes: 10, // places in the hull that can be holed
  cold: -18, // you stop working here
  rates: [20, 75, 200], // sim seconds in one of yours, as you choose
  reach: 5, // close enough to dock, if you are slow
  slow: 6,
};
// moons are real. Nothing sees or hears through one, and nothing flies through one either
const MOONS = [
  { name: 'GRIEF', p: [-262, 118], r: 9 },
  { name: 'PATIENCE', p: [214, 196], r: 7 },
  { name: 'SALT', p: [318, -236], r: 8 },
  { name: 'THE SISTER', p: [-150, -330], r: 6 },
  { name: 'COPPER', p: [118, 396], r: 6 },
];
const GOODS = {
  ice: { name: 'ICE', base: 40 },
  parts: { name: 'PARTS', base: 120 },
  meds: { name: 'MEDICINE', base: 200 },
  cores: { name: 'DATA CORES', base: 340, hot: true },
  guns: { name: 'GUNS', base: 520, hot: true },
  seed: { name: 'GENE SEED', base: 820, hot: true },
};
// what each port makes cheap and what it wants. `law` is who looks in your hold when you arrive
const PORTS = [
  { id: 'nine', name: 'BERTH NINE', p: [172, -44], cheap: ['parts', 'cores'], dear: ['ice', 'seed'], look: 0 },
  {
    id: 'anchor',
    name: 'ANCHORAGE',
    p: [-196, -92],
    cheap: ['meds', 'cores'],
    dear: ['guns', 'ice', 'seed'],
    look: 1,
    law: true,
  },
  { id: 'mary', name: 'HOLLOW MARY', p: [-244, 130], cheap: ['guns'], dear: ['meds', 'parts'], look: 2, free: true },
  { id: 'tallow', name: 'TALLOW', p: [196, 224], cheap: ['ice'], dear: ['parts', 'guns'], look: 3 },
  {
    id: 'kestrel',
    name: 'KESTREL YARD',
    p: [336, -214],
    cheap: ['parts', 'guns'],
    dear: ['ice', 'meds'],
    look: 4,
    law: true,
    navy: true,
  },
  { id: 'doors', name: 'SEVEN DOORS', p: [-40, -402], cheap: ['seed', 'meds'], dear: ['cores', 'parts'], look: 5, free: true },
  { id: 'light', name: 'LAST LIGHT', p: [40, 478], cheap: ['seed', 'ice'], dear: ['meds', 'guns', 'cores'], look: 6, free: true },
];
// things that change what you can do
const KIT = {
  hold: { name: 'BIGGER HOLD', cost: 2600 },
  skin: { name: 'COLD SKIN', cost: 3800 },
  ears: { name: 'LONG EARS', cost: 2200 },
};
const CREW = [
  { id: 'a', kind: 'patrol', name: 'MERIDIAN', hail: 'ah', ok: 'aok', no: 'ano', fire: 'afire' },
  { id: 'b', kind: 'patrol', name: 'LONG HARBOUR', hail: 'bh', ok: 'bok', no: 'bno', fire: 'bfire' },
  { id: 'c', kind: 'patrol', name: 'CARROW', hail: 'ch', ok: 'cok', no: 'cno', fire: 'cfire' },
  { id: 'p', kind: 'pirate', name: 'NO NAME', hail: 'ph', ok: 'pok', no: 'pfire', fire: 'pfire' },
  { id: 'q', kind: 'pirate', name: 'NO NAME', hail: 'ph', ok: 'pok', no: 'pfire', fire: 'pfire' },
  { id: 'f', kind: 'hauler', name: 'PATIENT MARGARET' },
  { id: 'g', kind: 'hauler', name: 'SECOND MORTGAGE' },
  { id: 'h', kind: 'hauler', name: 'OLD DOMINION' },
  { id: 'i', kind: 'hauler', name: 'SORRY HELEN' },
];
const FLY = { patrol: [0.9, 42], pirate: [1.4, 50], hauler: [0.35, 24] }; // g, and how fast they like to go
// is there a moon, or the planet, in the way?
function blocked(a, b) {
  const d = sub(b, a),
    L = len(d) || 1,
    u = [d[0] / L, d[1] / L];
  const hit = (p, r) => {
    const e = sub(p, a),
      al = e[0] * u[0] + e[1] * u[1];
    return al > 0 && al < L && Math.abs(e[0] * u[1] - e[1] * u[0]) < r;
  };
  return hit([0, 0], PLANET) || MOONS.some((m) => hit(m.p, m.r));
}
// the way round, if something solid is in the way: a point off to the side of it. The planet's rings count as solid here
function round(a, b) {
  const d = sub(b, a),
    L = len(d) || 1,
    u = [d[0] / L, d[1] / L];
  let best = null;
  for (const m of [{ p: [0, 0], r: PLANET, wide: 152 }, ...MOONS]) {
    const e = sub(m.p, a),
      al = e[0] * u[0] + e[1] * u[1],
      x = e[0] * u[1] - e[1] * u[0], // which side of the line it is on
      wide = m.wide ?? m.r + 9,
      near = Math.min(len(e), len(sub(m.p, b)));
    // leaving from or arriving next to it is fine, as long as the line itself is clear
    if (al <= 0 || al >= L || Math.abs(x) >= Math.min(wide - 4, Math.max(m.r + 2, near - 3))) continue;
    if (!best || al < best.al) best = { al, m, x, wide };
  }
  if (!best) return null;
  const s = best.x > 0 ? -1 : 1,
    w = best.wide;
  return [best.m.p[0] + u[1] * s * w, best.m.p[1] - u[0] * s * w];
}
const inRings = (p) => len(p) > RINGS[0] && len(p) < RINGS[1];
function create(rnd = Math.random, saved = null) {
  const S = { rnd, ev: [], time: 0, out: 0 };
  begin(S, saved);
  return S;
}
function begin(S, saved) {
  const r = S.rnd;
  Object.assign(S, {
    cash: 600,
    hold: [],
    kit: {},
    papers: 1,
    tubes: 0,
    wanted: false,
    crime: false,
    ...(saved
      ? { cash: saved.cash, hold: saved.hold, kit: saved.kit, papers: saved.papers, tubes: saved.tubes, wanted: saved.wanted }
      : {}),
    mode: 'port',
    at: S.time,
    port: PORTS.find((p) => p.id === saved?.port) || PORTS[2],
    pick: 'meds',
    v: [0, 0],
    nose: 0,
    spin: 0,
    want: 'hold',
    head: 0,
    thr: 0,
    g: 0,
    reactor: true,
    heat: 1,
    flash: 0,
    temp: 19,
    cell: 1,
    guns: false,
    air: 1,
    hull: 1,
    holes: [],
    trip: {},
    flares: R.flares,
    flareAt: -99,
    gas: R.gas,
    push: [0, 0],
    shoved: false,
    shove: [0, 0],
    sol: 0,
    slug: null,
    dish: 0,
    heard: [],
    water: [],
    waterAt: 0,
    torps: [],
    mine: [],
    track: 0,
    firing: 0,
    rounds: 1,
    hail: null,
    target: null,
    rate: 1,
    warp: 1,
    ships: [],
    wrecks: [],
    dry: {}, // who is out of what: 'port_good' -> {until, heard}
    dryAt: 0,
    told: {},
    cause: '',
    berth: null,
    worst: 0,
  });
  S.p = [...S.port.p];
  S.mult = {};
  for (const p of PORTS)
    for (const g in GOODS)
      S.mult[p.id + '_' + g] = (p.cheap.includes(g) ? 0.55 : p.dear.includes(g) ? 1.65 : 1) * (0.9 + r() * 0.2);
  for (const c of CREW) spawn(S, c, true);
  for (let i = 0; i < 3; i++) shortage(S);
}
function spawn(S, c, first) {
  const r = S.rnd;
  let p;
  if (c.kind === 'hauler') {
    const o = PORTS[(r() * PORTS.length) | 0];
    p = [...o.p];
    if (first) p = [o.p[0] + (r() - 0.5) * 260, o.p[1] + (r() - 0.5) * 260];
  } else if (c.kind === 'patrol') p = first ? [(r() - 0.5) * 620, (r() - 0.5) * 620] : [...PORTS[4].p];
  else {
    const a = r() * 6.28;
    p = [Math.cos(a) * (first ? 420 : 640), Math.sin(a) * (first ? 420 : 640)];
  }
  for (let i = 0; i < 30 && (len(p) < 160 || len(sub(p, S.p)) < 230); i++) p = [(r() - 0.5) * 900, (r() - 0.5) * 900];
  const s = {
    ...c,
    p,
    v: [0, 0],
    nose: r() * 360,
    g: 0,
    E: 0.3,
    a: 0,
    state: 'calm',
    known: 0,
    seen: null, // where you last had it
    sweepAt: 6 + r() * 12,
    swept: -99,
    fireAt: 1e9,
    quiet: 99,
    lineAt: -99,
    n: 0,
    rest: first ? 0 : S.out + r() * 6000,
    load: null,
    left: 3,
  };
  aimless(S, s);
  S.ships.push(s);
  return s;
}
// somewhere to go, for its own reasons
function aimless(S, s) {
  const r = S.rnd;
  if (s.kind === 'hauler') {
    const o = PORTS.filter((p) => len(sub(p.p, s.p)) > 60);
    s.port = o[(r() * o.length) | 0];
    s.goal = [...s.port.p];
    const k = Object.keys(GOODS).filter((g) => !GOODS[g].hot || r() < 0.2);
    s.load = k[(r() * k.length) | 0];
  } else if (s.kind === 'patrol') {
    const o = r() < 0.45 ? PORTS[(r() * PORTS.length) | 0].p : [(r() - 0.5) * 760, (r() - 0.5) * 760];
    s.goal = [o[0] + (r() - 0.5) * 70, o[1] + (r() - 0.5) * 70];
  } else {
    // they wait behind things
    const m = MOONS[(r() * MOONS.length) | 0],
      a = r() * 6.28;
    s.goal = [m.p[0] + Math.cos(a) * 24, m.p[1] + Math.sin(a) * 24];
  }
  if (len(s.goal) < 160) s.goal = [s.goal[0] < 0 ? -190 : 190, s.goal[1]];
}
function shortage(S) {
  const r = S.rnd,
    p = PORTS[(r() * PORTS.length) | 0],
    g = Object.keys(GOODS)[(r() * 6) | 0],
    k = p.id + '_' + g;
  if (p.cheap.includes(g) || S.dry[k]) return;
  S.dry[k] = { until: S.out + 40000 + r() * 50000, heard: false };
}
const price = (S, port, good) =>
    Math.round((GOODS[good].base * S.mult[port.id + '_' + good] * (S.dry[port.id + '_' + good] ? 2.1 : 1)) / 5) * 5,
  // what you would expect to get there, from what you have heard
  word = (S, port, good) => {
    const d = S.dry[port.id + '_' + good];
    return Math.round((GOODS[good].base * S.mult[port.id + '_' + good] * (d?.heard ? 2.1 : 1)) / 5) * 5;
  },
  room = (S) => 3 + (S.kit.hold ? 3 : 0),
  hot = (S) => S.hold.some((g) => GOODS[g].hot),
  works = (S, k) => S.cell > 0 && !S.trip[k],
  range = (S, c) => len(sub(c.p, S.p)),
  bearing = (S, c) => bear(sub(c.p, S.p)),
  once = (S, k, v = k) => {
    if (S.told[k]) return;
    S.told[k] = true;
    S.ev.push('v:' + v);
  };
// how bright you look from some bearing. The drive is a torch pointing backwards. Nose on, the hull hides most of it
function bright(S, b) {
  const c = Math.cos(turnTo(S.nose, b) * DEG),
    still = S.mode === 'fly' || S.mode === 'dock' ? 1 : 0;
  return (
    still *
    ((R.hull + R.glow * S.heat) * (c > 0.8 ? 0.4 : 1) * (S.kit.skin ? 0.6 : 1) +
      S.g * (c > 0.8 ? 0.12 : c > 0 ? 1.5 : 3) +
      S.flash +
      (S.guns ? 0.12 : 0) +
      (S.firing > 0 ? 1.5 : 0)) *
    (inRings(S.p) ? 0.3 : 1)
  );
}
const side = (S, b) => {
  const c = Math.abs(Math.cos(turnTo(S.nose, b) * DEG));
  return (c > 0.9 ? 0.17 : 0.3 + 0.7 * (1 - c)) * (inRings(S.p) ? 0.3 : 1);
};
// what FACE IT turns towards: a torpedo, then whatever the dish is on, then whoever knows most about you
const threat = (S) => S.torps[0] || S.ear?.c || S.ships.filter((c) => c.a > 0.1).sort((x, y) => y.a - x.a)[0] || null;
const boom = (S, n, why) => {
  const free = [...Array(R.holes).keys()].filter((i) => !S.holes.some((h) => h.i === i));
  let pair = null;
  for (let k = 0; k < n && free.length; k++) {
    // a slug comes out opposite where it went in
    const at = why === 'slug' && pair !== null ? free.indexOf((pair + R.holes / 2) % R.holes) : -1,
      i = free.splice(at >= 0 ? at : (S.rnd() * free.length) | 0, 1)[0];
    pair = i;
    S.holes.push({ i, at: S.time, done: 0, why });
  }
  if (S.holes.length) S.ev.push('v:breach');
};
const trip = (S, n) => {
  for (let k = 0; k < n; k++) {
    const up = ['drive', 'dish', 'guns', 'gyro'].filter((q) => !S.trip[q]);
    if (up.length) ((S.trip[up[(S.rnd() * up.length) | 0]] = true), S.ev.push('trip'));
  }
};
function end(S, how, cause) {
  if (S.mode === 'dead') return;
  S.mode = 'dead';
  S.at = S.time;
  S.cause = cause;
  S.thr = S.g = 0;
  S.ev.push(how);
}
function wreck(S, c, why) {
  S.ships = S.ships.filter((q) => q !== c);
  const load = [];
  if (c.load) for (let i = 0; i < 2 + S.rnd() * 3; i++) load.push(c.load);
  else if (S.rnd() < 0.7) load.push('guns');
  const w = { kind: 'wreck', name: 'WRECK OF ' + c.name, p: [...c.p], v: [0, 0], load, at: S.out, known: 1, id: 'w' + S.time };
  S.wrecks.push(w);
  if (S.target === c) S.target = w;
  S.ev.push('far-boom');
  const twin = CREW.find((q) => q.id === c.id);
  spawn(S, twin, false);
  // whoever hears about it comes to look
  for (const q of S.ships)
    if (q.kind === 'patrol' && q.state === 'calm' && len(sub(q.p, w.p)) < 420) q.goal = [w.p[0] + 12, w.p[1] + 8];
  return w;
}
// ---------- everything your hands can do
function act(S, name, v) {
  const say = (x) => S.ev.push(x);
  if (S.mode === 'dead') {
    if (name === 'reactor' && S.time - S.at > 3) {
      S.ships = [];
      begin(S, null);
      say('restart');
    }
    return;
  }
  const dockd = S.mode === 'port';
  if (name === 'reactor') {
    S.reactor = v;
    if (v) S.flash = 0.5; // lighting it up shows
    say(v ? 'spool' : 'dead');
    if (!dockd) say(v ? 'v:up' : 'v:dark');
  } else if (name === 'drive') S.thr = clamp(v, 0, 1);
  else if (['go', 'stop', 'face'].includes(name)) {
    if (S.trip.gyro || S.mode !== 'fly') return say('no');
    if (name === 'go' && !S.target) return say('no');
    S.want = name;
    say('turn');
  } else if (name === 'course') {
    S.want = 'hold';
    S.head = wrap(v);
  } else if (name === 'target') {
    S.target = v;
    say('mark');
  } else if (name === 'time') {
    S.rate = (S.rate + 1) % R.rates.length;
    say('click');
  } else if (name === 'ping') {
    if (!works(S, 'dish') || S.mode !== 'fly' || S.time - (S.pingAt ?? -99) < 4) return say('no');
    S.pingAt = S.time;
    S.flash = Math.max(S.flash, 0.5);
    say('sweep:1');
    say('v:reveal');
    for (const c of S.ships) {
      const r = range(S, c);
      if (r < 340 && !blocked(S.p, c.p)) {
        c.known = Math.max(c.known, r < 220 ? 1 : 0.8);
        c.seen = { p: [...c.p], v: [...c.v], at: S.out };
        c.a = Math.min(0.95, c.a + (r < 340 ? 0.45 * (1 - r / 400) : 0));
        c.est = [...S.p];
      }
    }
  } else if (name === 'guns') {
    S.guns = v;
    say(v ? 'spin' : 'spun');
  } else if (name === 'flare') {
    if (!S.flares || dockd) return say('no');
    S.flares--;
    S.flareAt = S.time;
    S.flareCold = bright(S, S.nose + 90) < 0.16;
    say('flare');
  } else if (name === 'torpedo') {
    const t = S.ear?.c;
    if (!S.tubes || dockd || !t || t.kind === 'torpedo' || t.kind === 'port' || blocked(S.p, t.p)) return say('no');
    S.tubes--;
    S.mine.push({ c: t, eta: Math.sqrt((2 * range(S, t) * 1000) / (R.torp * GEE)) });
    S.flash = Math.max(S.flash, 0.8);
    say('launch');
    say('v:away');
    // anybody watching saw who did that
    for (const c of S.ships)
      if (c.kind === 'patrol' && range(S, c) < 330 && !blocked(S.p, c.p))
        ((c.a = Math.max(c.a, 0.9)), (c.est = [...S.p]), (S.crime = true));
  } else if (name === 'papers') {
    const c = S.hail?.c;
    if (!c || c.kind !== 'patrol') return say('no');
    S.hail = null;
    say('send');
    // an honest ship has nothing to fear. A dishonest one needs somebody else's name, and that only works once on each of them
    let ok = !hot(S) && !S.wanted;
    const real = ok;
    if (!ok && S.papers > 0) {
      S.papers--;
      ok = !c.fooled;
      c.fooled = true;
    }
    c.answer = { at: S.time + 2.2, ok, real };
  } else if (name === 'dish') S.dish = wrap(v);
  else if (name === 'push') {
    S.push = v;
    if (S.mode !== 'fly') return;
    const m = Math.hypot(...v);
    if (m > 0.55 && !S.shoved) {
      S.shoved = true;
      if (S.gas < R.puff) return say('no');
      S.gas -= R.puff;
      if (S.gas < R.puff) once(S, 'empty');
      S.sol = 0;
      if (S.slug) S.slug.miss = true;
      S.shove = [v[0] / m, v[1] / m];
      S.shoveAt = S.time;
      S.flash = Math.max(S.flash, 0.06);
      say('puff');
    } else if (m < 0.3) S.shoved = false;
  } else if (name === 'reset') {
    if (S.trip[v]) ((S.trip[v] = false), say('clack'));
  } else if (name === 'patch') {
    const h = S.holes.find((h) => h.i === v.i);
    if (!h) return;
    h.done += v.dt / 1.5;
    if (h.done >= 1) {
      S.holes = S.holes.filter((q) => q !== h);
      say('patch');
      if (!S.holes.length) say('v:sealed');
    }
  } else if (name === 'pick') {
    S.pick = v;
    say('mark');
  } else if (name === 'load') load(S);
  else if (name === 'unload') unload(S);
  else if (name === 'clamps') {
    if (!dockd || S.time - S.at < 2) return say('no');
    S.mode = 'fly';
    S.at = S.time;
    S.v = [0, 0];
    S.clear = true; // you are in somebody's doorway: leave before you can come back in
    S.want = 'hold';
    S.head = S.nose = S.target ? bear(sub(S.target.p, S.p)) : bear(S.p);
    S.told.near = false;
    S.gas = R.gas;
    S.ev.push('cut', 'v:undock');
    if (S.target === S.port) S.target = null;
  }
}
function load(S) {
  const say = (x) => S.ev.push(x);
  if (S.mode !== 'port') return say('no');
  const k = S.pick,
    p = S.port;
  if (GOODS[k]) {
    const c = price(S, p, k);
    if (S.hold.length >= room(S) || S.cash < c || (p.law && GOODS[k].hot)) return say('no');
    S.cash -= c;
    S.hold.push(k);
    S.mult[p.id + '_' + k] *= 1.07; // buying pushes it up
    return say('crate');
  }
  const c = cost(S, k);
  if (c === null || S.cash < c) return say('no');
  S.cash -= c;
  if (k === 'fix') S.hull = 1;
  else if (k === 'name') ((S.papers = 1), (S.wanted = S.crime = false), S.ships.forEach((q) => (q.fooled = false)));
  else if (k === 'tube') S.tubes++;
  else S.kit[k] = true;
  say('crate');
}
function unload(S) {
  const say = (x) => S.ev.push(x),
    i = S.hold.lastIndexOf(S.pick);
  if (S.mode === 'port') {
    if (i < 0) return say('no');
    S.cash += price(S, S.port, S.pick);
    S.hold.splice(i, 1);
    S.mult[S.port.id + '_' + S.pick] *= 0.91; // and selling pushes it down
    return say('sold');
  }
  if (!S.hold.length || S.mode !== 'fly') return say('no');
  // out of the airlock. Pirates will stop for it, and a patrol cannot find what is not there
  const g = S.hold.pop();
  let w = S.wrecks.find((w) => w.mine && S.out - w.at < 1500);
  if (!w)
    S.wrecks.push(
      (w = {
        kind: 'wreck',
        mine: true,
        name: 'YOUR CARGO',
        p: [...S.p],
        v: [0, 0],
        load: [],
        at: S.out,
        known: 1,
        id: 'j' + S.time,
      }),
    );
  w.load.push(g);
  say('crate');
  for (const c of S.ships)
    if (c.kind === 'pirate' && (c.state === 'hostile' || S.hail?.c === c) && !S.hold.length) {
      if (S.hail?.c === c) S.hail = null;
      Object.assign(c, { state: 'calm', a: 0, paid: S.out + 9000, goal: [...w.p], fetch: w });
      say('v:pok');
    }
}
// anything a port sells that is not cargo
function cost(S, k) {
  const p = S.port;
  if (k === 'fix') return S.hull < 0.995 ? Math.round((1 - S.hull) * 120) * 10 : null;
  if (k === 'name') return p.free && (S.papers < 1 || S.wanted) ? 300 : null;
  if (k === 'tube') return p.free && S.tubes < 2 ? 450 : null;
  return KIT[k] && !S.kit[k] && (p.free || k === 'ears') ? KIT[k].cost : null;
}
const extras = (S) => ['fix', 'name', 'tube', 'hold', 'skin', 'ears'].filter((k) => cost(S, k) !== null);
const EXTRA = {
  fix: 'MEND THE HULL',
  name: 'NEW PAPERS',
  tube: 'TORPEDO',
  ...Object.fromEntries(Object.entries(KIT).map(([k, v]) => [k, v.name])),
};
// ---------- everybody else
function fly(S, s, T) {
  const [G, top] = FLY[s.kind],
    chase = s.state !== 'calm' && s.est;
  let goal = chase ? s.est : s.prey ? s.prey.p : s.goal;
  if (s.rest > S.out && !chase) {
    s.g = 0;
    s.E = s.kind === 'pirate' ? 0.035 : 0.2;
    return;
  }
  // round the planet, not through it
  const d0 = sub(goal, s.p),
    L0 = len(d0) || 1,
    al = -(s.p[0] * d0[0] + s.p[1] * d0[1]) / L0,
    off = Math.abs(s.p[0] * d0[1] - s.p[1] * d0[0]) / L0;
  if (al > 0 && al < L0 && off < 150) {
    const sgn = s.p[0] * d0[1] - s.p[1] * d0[0] > 0 ? 1 : -1,
      n = [(d0[1] / L0) * sgn, (-d0[0] / L0) * sgn];
    goal = [n[0] * 185, n[1] * 185];
  }
  const d = sub(goal, s.p),
    L = len(d),
    keep = chase && s.kind === 'pirate' ? 60 : chase ? 85 : s.prey ? 40 : 0,
    gap = Math.max(0, L - keep),
    v = Math.min(top, Math.sqrt(2 * G * GEE * gap * 1000 * 0.75)),
    want = gap < 1.5 ? [0, 0] : [(d[0] / L) * v, (d[1] / L) * v],
    dv = sub(want, s.v),
    D = len(dv);
  // they burn, then fall, like you
  if (D > (s.g ? 0.8 : 5)) {
    const a = Math.min(D, G * GEE * T);
    s.v = [s.v[0] + (dv[0] / D) * a, s.v[1] + (dv[1] / D) * a];
    s.g = G;
    s.nose = bear(dv);
  } else s.g = 0;
  s.p = [s.p[0] + (s.v[0] * T) / 1000, s.p[1] + (s.v[1] * T) / 1000];
  s.E = (s.kind === 'pirate' && s.state === 'calm' ? 0.05 : 0.3) + s.g * 2.2;
  if (gap < 2 && len(s.v) < 4 && !chase && !s.prey) {
    if (s.kind === 'hauler') {
      const k = s.port.id + '_' + s.load;
      S.mult[k] = clamp(S.mult[k] * 0.95, 0.4, 2.4);
      if (S.dry[k] && S.rnd() < 0.4) delete S.dry[k];
    }
    if (s.fetch) ((S.wrecks = S.wrecks.filter((w) => w !== s.fetch)), (s.fetch = null));
    s.rest = S.out + (s.kind === 'pirate' ? 9000 + S.rnd() * 16000 : 2000 + S.rnd() * 5000);
    aimless(S, s);
  }
}
function politics(S, s, T) {
  if (s.kind !== 'pirate') return;
  if (s.state === 'calm' && s.paid === undefined ? true : S.out > (s.paid ?? 0)) {
    if (!s.prey && s.state === 'calm') {
      const h = S.ships.find((q) => q.kind === 'hauler' && len(sub(q.p, s.p)) < 190 && !blocked(q.p, s.p) && len(q.p) > 170);
      if (h && S.rnd() < T / 9000) {
        s.prey = h;
        h.cry = false;
      }
    }
  }
  const h = s.prey;
  if (h) {
    const r = len(sub(h.p, s.p));
    if (!S.ships.includes(h) || r > 300 || s.state !== 'calm') s.prey = null;
    else if (r < 110) {
      if (!h.cry) {
        h.cry = true;
        h.doom = S.out + 2600 + S.rnd() * 2600;
        h.seen = { p: [...h.p], v: [...h.v], at: S.out };
        h.known = 1;
        S.ev.push(S.rnd() < 0.5 ? 'v:m1' : 'v:m2');
        for (const q of S.ships)
          if (q.kind === 'patrol' && q.state === 'calm' && len(sub(q.p, h.p)) < 460) ((q.goal = [...h.p]), (q.rest = 0));
      }
      if (S.out > h.doom) {
        const w = wreck(S, h);
        s.prey = null;
        s.goal = [...w.p];
        s.fetch = S.rnd() < 0.5 ? w : null;
        s.rest = 0;
      }
    }
  }
  // the law, when it gets there
  for (const q of S.ships)
    if (q.kind === 'patrol' && len(sub(q.p, s.p)) < 120 && !blocked(q.p, s.p) && (s.prey || s.state === 'hostile' || s.g > 0)) {
      s.hurt = (s.hurt || 0) + T / 5200;
      if (s.hurt > 1) return wreck(S, s);
    }
}
function suspect(S, c, dt) {
  // how a patrol or a pirate comes to know about you
  const k = (dt * S.warp) / 75,
    r = (c.r = range(S, c)),
    b = (c.b = bearing(S, c)),
    hid = S.mode !== 'fly' || blocked(S.p, c.p);
  c.hid = hid;
  const sig = hid ? 0 : bright(S, b) * (c.cleared > S.out ? 0.25 : 1) * (100 / Math.max(25, r)) ** 2;
  c.sig = sig;
  if (c.paid > S.out) return void (c.a = 0);
  const law = c.kind === 'patrol';
  if (sig > R.faint) {
    c.a += k * Math.min(0.09, 0.075 * (sig - R.faint));
    c.quiet = 0;
    c.est = [...S.p];
  } else {
    c.quiet += dt;
    if (c.state !== 'hostile') c.a = Math.max(0, c.a - k * 0.006);
  }
  // pirates do not use radar. It would spoil the surprise
  if (law) {
    c.sweepAt -= k;
    if (!hid && r < 230 && c.sweepAt < 0) {
      c.sweepAt = (c.state === 'hostile' ? 6 : c.a > 0.25 ? 8 : 16) * (0.85 + 0.3 * S.rnd());
      c.swept = S.time;
      S.ev.push('sweep:' + clamp(1.1 - r / 260, 0.15, 1).toFixed(2));
      const back = side(S, b) * (100 / Math.max(40, r)) ** 3 * (c.cleared > S.out ? 0.3 : 1);
      c.a += 0.2 * Math.min(1.4, back);
      if (back > 0.35) ((c.quiet = 0), (c.est = [...S.p]));
    }
  }
  // once it has seen your papers it stops wondering, unless you start a war in front of it
  c.a = clamp(c.a, 0, c.cleared > S.out && !S.crime ? 0.2 : 1.2);
  if (c.answer && S.time > c.answer.at) {
    const { ok, real } = c.answer;
    c.answer = null;
    S.ev.push('v:' + (ok ? (real ? 'clean' : c.ok) : c.no));
    if (ok) Object.assign(c, { cleared: S.out + 40000, a: 0.05, state: 'calm', hailed: false });
    else c.a = 1.1;
  }
  if (c.state === 'calm' && c.a > 0.25) c.state = 'curious';
  if (c.state === 'curious') {
    if (c.a < 0.1) ((c.state = 'calm'), (c.hailed = false));
    // a pirate wants to be close before it says anything. An empty hold is not worth its time
    if (c.a > 0.6 && !c.hailed && !S.hail && (law || r < 130)) {
      if (!law && !S.hold.length) ((c.paid = S.out + 12000), (c.state = 'calm'), (c.a = 0));
      else {
        c.hailed = true;
        S.hail = { c, at: S.time, by: S.time + 16 };
        S.ev.push('v:' + c.hail);
      }
    }
  }
  if (S.hail?.c === c && S.time > S.hail.by) {
    S.hail = null;
    c.a += 0.4; // saying nothing is an answer
  }
  if (c.state !== 'hostile' && c.a >= 1 && !c.answer && (law || c.hailed)) {
    Object.assign(c, { state: 'hostile', a: 1.2, quiet: 0, fireAt: S.time + 4, left: 3 });
    if (S.hail?.c === c) S.hail = null;
    S.ev.push('v:hostile');
    c.cue = c.id === 'q' ? 'p2' : c.id + (law ? '4' : '2');
    if (law && !S.wanted) {
      S.wanted = true;
      S.ev.push('v:wanted');
    }
  }
  if (c.state !== 'hostile') return;
  // it has you for as long as you shine. Stay dark, or get something big in between, and it has only a guess
  if (c.quiet > 20) {
    Object.assign(c, { state: 'curious', a: 0.4, hailed: !law });
    if (law) c.cue = c.id + '5';
    S.sol = 0;
    S.ev.push('v:lost');
    return;
  }
  if (S.time > c.fireAt && c.left > 0 && r < (law ? 300 : 200) && !hid && S.torps.length < 2) {
    c.left--;
    c.fireAt = S.time + 22 + S.rnd() * 30;
    c.cue = c.fire;
    S.torps.push({
      by: c,
      from: [...c.p],
      eta: Math.sqrt((2 * r * 1000) / (R.torp * GEE)),
      all: Math.sqrt((2 * r * 1000) / (R.torp * GEE)),
      hp: 2.2,
      ph: S.rnd() * 6,
      b: c.b,
      known: 0,
      kind: 'torpedo',
      id: 't' + S.time,
    });
    S.ev.push('launch', S.torps.length > 1 ? 'v:torp2' : 'v:torp');
  }
  // the long gun. It needs you to keep falling in a straight line
  if (law && r < 190 && !S.slug && !hid) {
    if (c.quiet < 5) S.sol += dt / 18;
    if (S.sol > 0.45 && !c.warned) ((c.warned = true), S.ev.push('v:slug'));
    if (S.sol >= 1) {
      S.sol = 0;
      S.slug = { eta: 1.7, by: c };
      S.ev.push('rail');
    }
  }
}
const spotOf = (S, t) => {
  // where a torpedo is: it speeds up all the way, so most of the distance goes by at the end
  const f = clamp(t.eta / t.all, 0, 1) ** 1.6;
  return [S.p[0] + (t.from[0] - S.p[0]) * f, S.p[1] + (t.from[1] - S.p[1]) * f];
};
function torpedo(S, t, dt) {
  t.eta -= dt * S.warp;
  t.p = spotOf(S, t);
  t.b = wrap(bear(sub(t.from, S.p)) + Math.sin(S.time * 0.55 + t.ph) * clamp(26 - t.eta / 60, 3, 22));
  const cold = S.time - S.flareAt < 14 && S.flareCold && bright(S, S.nose + 90) < 0.2;
  if (t.eta < 60 && t.eta > 1 && cold && !t.fooled) {
    t.fooled = true;
    S.ev.push('v:fooled');
  }
  // get a moon in the way and it finds the moon
  if (t.eta > 1 && blocked(S.p, t.p)) {
    t.behind = (t.behind || 0) + dt;
    if (t.behind > 1.5) {
      t.gone = true;
      S.ev.push('far-boom', 'v:lost');
    }
  } else t.behind = 0;
  if (t === S.torps[0]) {
    if (t.eta < 10.5 && !t.called) ((t.called = true), S.ev.push('v:close'));
    const on = works(S, 'dish') && Math.abs(turnTo(S.dish, t.b)) < 9;
    S.on = on;
    S.track = clamp(S.track + (on ? dt / 6 : -dt / 9), 0, 1);
    if (S.track > 0.55 && !t.good) ((t.good = true), S.ev.push('v:track'));
    const seen = Math.abs(turnTo(S.nose, t.b)) < 130,
      can = S.guns && works(S, 'guns') && S.rounds > 0;
    if (t.eta < 8 && !t.fooled) {
      const why = !can ? 'noguns' : !seen ? 'masked' : S.track < 0.25 ? 'notrack' : null;
      if (why && !t.why) ((t.why = why), S.ev.push('v:' + why));
      if (!why && t.eta < 7) {
        S.firing = 0.2;
        S.rounds = Math.max(0, S.rounds - dt * 0.07);
        t.hp -= dt * S.track * (t.eta < 4 ? 1.1 : 0.55);
      }
    }
  }
  if (t.gone) void 0;
  else if (t.fooled && t.eta < 0.5) {
    t.gone = true;
    S.ev.push('burst');
  } else if (t.hp <= 0) {
    t.gone = true;
    S.ev.push('kill', 'v:kill');
    if (t.eta < 2) {
      // too close. What is left of it still arrives
      S.hull -= 0.1;
      S.ev.push('frag');
      boom(S, 1, 'frag');
      S.jolt = { at: S.time, n: 0.6 };
    }
  } else if (t.eta <= 0) {
    t.gone = true;
    S.hull -= 0.36;
    S.jolt = { at: S.time, n: 1.6 };
    S.ev.push('hit', 'v:hit');
    boom(S, 2 + (S.rnd() < 0.5 ? 1 : 0), 'hit');
    trip(S, 2);
  }
  if (t.gone) S.track = 0;
}
// ---------- one frame
function tick(S, dt) {
  S.time += dt;
  if (S.mode === 'dead') return;
  const flying = S.mode === 'fly';
  // you choose how fast time goes. It slows by itself when something is about to arrive
  let to = S.mode === 'dock' ? 1 : flying ? R.rates[S.rate] : 20;
  S.crash = null;
  if (flying) {
    const V = len(S.v);
    for (const m of [{ p: [0, 0], r: PLANET, name: 'THE PLANET' }, ...MOONS]) {
      const d = sub(m.p, S.p),
        al = V > 0.5 ? (d[0] * S.v[0] + d[1] * S.v[1]) / V : -1,
        off = V > 0.5 ? Math.abs(d[0] * S.v[1] - d[1] * S.v[0]) / V : 1e9;
      if (al > 0 && off < m.r + 0.5) {
        const t = ((al - m.r) / V) * 1000;
        if (!S.crash || t < S.crash.t) S.crash = { t, name: m.name };
      }
      if (len(d) < m.r) return end(S, 'wreck', 'You flew into ' + m.name.toLowerCase() + '.');
    }
    if (S.crash && S.crash.t < 6000) {
      to = Math.min(to, Math.max(8, S.crash.t / 25));
      if (!S.told.crash) ((S.told.crash = true), S.ev.push('v:crash'));
    } else S.told.crash = false;
    // do not let you sail past the place you are going
    const T = S.target;
    if (T) {
      const q = len(sub(T.p, S.p));
      if (q < 60) to = Math.min(to, Math.max(12, ((q / Math.max(0.5, len(sub(S.v, T.v ?? [0, 0])))) * 1000) / 14));
    }
    if (S.hail) to = Math.min(to, 20);
    for (const t of [...S.torps, ...S.mine]) to = Math.min(to, clamp((t.eta - 8) / 7, t.c ? 10 : 1, 75));
    if (S.slug) to = 1;
    if (S.sol > 0.3 || S.holes.length) to = Math.min(to, 20);
  }
  S.warp += (to - S.warp) * (1 - Math.exp(-dt / (to < S.warp ? 0.15 : 1)));
  if (Math.abs(S.warp - to) < 0.02) S.warp = to;
  const T = dt * S.warp;
  S.out += T;
  // ---------- you
  const tp = S.target?.p,
    tv = S.target?.v ?? [0, 0],
    rel = sub(S.v, S.target && len(sub(S.target.p, S.p)) < 120 ? tv : [0, 0]);
  S.rel = len(rel);
  let aim = S.nose;
  S.via = null;
  if (S.want === 'hold') aim = S.head;
  else if (S.want === 'face') {
    const t = threat(S);
    aim = t ? (t.kind === 'torpedo' ? t.b : bearing(S, t)) : S.nose;
  } else if (S.want === 'stop') aim = S.rel > 0.3 ? bear([-rel[0], -rel[1]]) : S.nose;
  else if (S.want === 'go' && tp) {
    // the nose goes where a burn will bend your path on to the target, and cancel what is taking you wide
    S.via = round(S.p, tp);
    const d = sub(S.via ?? tp, S.p),
      L = len(d) || 1,
      u = [d[0] / L, d[1] / L],
      along = S.v[0] * u[0] + S.v[1] * u[1],
      wide = [S.v[0] - u[0] * along, S.v[1] - u[1] * along],
      w = len(wide),
      f = w < 0.4 ? 0 : clamp(w / 6, 0.15, 3);
    aim = bear([u[0] - (w ? (wide[0] / w) * f : 0), u[1] - (w ? (wide[1] / w) * f : 0)]);
    S.wide = w;
  }
  if (S.want !== 'hold') S.head = S.nose;
  const d = turnTo(S.nose, aim);
  S.spin += (clamp(d * 0.9, -36, 36) - S.spin) * (1 - Math.exp(-dt / 0.5));
  if (!S.trip.gyro && flying) S.nose = wrap(S.nose + S.spin * dt);
  const lit = flying && S.reactor && works(S, 'drive') && S.thr > 0.02,
    g = lit ? S.thr * R.top : 0;
  S.g += (g - S.g) * (1 - Math.exp(-dt / 0.45));
  if (S.g < 0.02) S.g = 0;
  if (flying) {
    const n = dir(S.nose),
      a = S.g * GEE * T * (S.hold.length > 3 ? 0.8 : 1),
      was = S.rel;
    // killing your speed stops at nothing, instead of throwing you back the way you came
    if (S.want === 'stop' && a > 0 && a >= was && Math.abs(d) < 25) {
      S.v = sub(S.v, rel);
      S.g = S.thr = 0;
      S.ev.push('cut');
    } else S.v = [S.v[0] + n[0] * a, S.v[1] + n[1] * a];
    S.p = [S.p[0] + (S.v[0] * T) / 1000, S.p[1] + (S.v[1] * T) / 1000];
    if (inRings(S.p) && len(S.v) > 14) {
      S.hull -= ((len(S.v) - 14) / 14) * T * 0.00004;
      S.grit = (len(S.v) - 14) / 20;
      if (!S.told.grit) ((S.told.grit = true), S.ev.push('v:grit'));
    } else {
      S.grit = 0;
      if (!inRings(S.p)) S.told.grit = false;
    }
    arrive(S);
  }
  // heat and cold
  S.heat += ((S.reactor ? 1 : 0.04) - S.heat) * (1 - Math.exp(-dt / (S.reactor ? 4 : 3)));
  S.flash = Math.max(0, S.flash - dt * 0.2);
  S.temp += S.reactor ? (21 - S.temp) * (1 - Math.exp(-dt / 20)) + S.g * 0.1 * dt : -dt * (flying ? 0.42 : 0.1);
  S.cell = clamp(S.cell + dt * (S.reactor ? 0.03 : -0.0035 - (S.guns ? 0.003 : 0)), 0, 1);
  if (S.temp < 0 && !S.reactor && !S.cold1) ((S.cold1 = true), S.ev.push('v:cold'));
  if (S.temp < -10 && !S.reactor && !S.cold2) ((S.cold2 = true), S.ev.push('v:freeze'));
  if (S.temp > 6) S.cold1 = S.cold2 = false;
  if (S.temp < R.cold) return end(S, 'sleep', 'You went to sleep in the cold.');
  if (S.holes.length) {
    S.air -= dt * 0.011 * S.holes.length;
    if (S.air < 0.4 && !S.told.air) ((S.told.air = true), S.ev.push('v:air'));
  } else {
    S.air = Math.min(1, S.air + dt * 0.006);
    S.told.air = false;
  }
  if (S.air < 0.12) return end(S, 'sleep', 'You ran out of air.');
  S.firing = Math.max(0, S.firing - dt);
  // ---------- them
  if (S.mode !== 'dock') {
    for (const s of [...S.ships]) {
      fly(S, s, T);
      politics(S, s, T);
    }
    let m = 0;
    for (const c of [...S.ships]) {
      if (c.kind === 'hauler') ((c.r = range(S, c)), (c.b = bearing(S, c)), (c.hid = blocked(S.p, c.p)));
      else suspect(S, c, dt);
      m = Math.max(m, c.a);
    }
    S.worst = m;
    S.wrecks = S.wrecks.filter((w) => S.out - w.at < 90000 || S.target === w);
    for (const k in S.dry) if (S.dry[k].until < S.out) delete S.dry[k];
    if (S.out > S.dryAt) ((S.dryAt = S.out + 9000 + S.rnd() * 9000), shortage(S));
    for (const k in S.mult) S.mult[k] += ((k.split('_')[0] && base(k)) - S.mult[k]) * (1 - Math.exp(-T / 60000));
  }
  for (const t of S.torps) torpedo(S, t, dt);
  S.torps = S.torps.filter((t) => !t.gone);
  for (const t of S.mine) {
    t.eta -= T;
    if (t.eta > 0) continue;
    t.gone = true;
    if (!S.ships.includes(t.c)) continue;
    if (S.rnd() < { hauler: 1, pirate: 0.65, patrol: 0.4 }[t.c.kind]) {
      wreck(S, t.c);
      S.ev.push('v:killed');
      if (S.crime && !S.wanted) ((S.wanted = true), S.ev.push('v:wanted'));
    } else {
      S.ev.push('v:missed');
      if (t.c.kind !== 'hauler') ((t.c.a = 1.1), (t.c.est = [...S.p]), (t.c.hailed = true));
    }
  }
  S.mine = S.mine.filter((t) => !t.gone);
  if (S.slug) {
    S.slug.eta -= dt;
    if (S.slug.eta <= 0) {
      if (S.slug.miss) S.ev.push('whip');
      else {
        S.hull -= 0.13;
        S.jolt = { at: S.time, n: 1 };
        S.ev.push('slug');
        boom(S, 2, 'slug');
        if (S.rnd() < 0.6) trip(S, 1);
      }
      S.slug = null;
    }
  }
  if (S.hull <= 0) return end(S, 'wreck', S.grit ? 'The rings ground you down.' : 'The hull gave way.');
  listen(S, dt);
  if (S.mode === 'dock') dock(S, dt);
}
const base = (k) => {
  const [p, g] = k.split('_'),
    o = PORTS.find((q) => q.id === p);
  return o.cheap.includes(g) ? 0.55 : o.dear.includes(g) ? 1.65 : 1;
};
// close, and slow enough: over to your hands
function arrive(S) {
  if (S.clear) {
    if (len(sub(S.port.p, S.p)) > 9) S.clear = false;
    return;
  }
  for (const o of [...PORTS, ...S.wrecks]) {
    if (len(sub(o.p, S.p)) > R.reach || len(S.v) > R.slow) continue;
    if (o.kind === 'wreck' && S.target !== o) continue;
    S.mode = 'dock';
    S.at = S.time;
    S.thr = S.g = 0;
    S.target = o;
    S.v = [0, 0];
    S.p = [o.p[0], o.p[1]];
    S.berth = {
      o,
      p: [(22 + S.rnd() * 14) * (S.rnd() < 0.5 ? -1 : 1), -16 + S.rnd() * 34, o.kind === 'wreck' ? 260 : 430],
      v: [0, 0, 5],
    };
    S.ev.push('arrive', 'v:near');
    if (o.navy) S.ev.push('v:d5');
    else if (o.id === 'anchor') S.ev.push('v:d6');
    else if (o.kind !== 'wreck') S.ev.push('v:d1');
    // whatever was chasing you still is
    S.torps = S.torps.slice(0, 1);
    for (const t of S.torps) t.eta = Math.min(t.eta, 34);
    S.slug = null;
    S.sol = 0;
    S.hail = null;
    return;
  }
}
// the last few hundred metres, in metres, by hand
function dock(S, dt) {
  const q = S.berth,
    want = [S.push[0] * 3.2, S.push[1] * 3.2, S.thr * 14];
  for (const i of [0, 1, 2]) {
    const a = i < 2 ? 1.1 : 1.7;
    q.v[i] += clamp(want[i] - q.v[i], -a * dt, a * dt);
    q.p[i] -= q.v[i] * dt;
  }
  q.off = Math.hypot(q.p[0], q.p[1]);
  if (q.p[2] > 0) return;
  if (q.off < 1.8 && q.v[2] < 2.1) {
    S.thr = 0;
    S.ev.push('clamps');
    if (q.o.kind === 'wreck') {
      // take what you can carry, and be gone before anybody asks
      const n = Math.min(q.o.load.length, room(S) - S.hold.length);
      for (let i = 0; i < n; i++) (S.hold.push(q.o.load.pop()), S.ev.push('crate'));
      S.salvage = { n, at: S.time };
      S.mode = 'fly';
      S.at = S.time;
      if (!q.o.load.length) S.wrecks = S.wrecks.filter((w) => w !== q.o);
      S.target = null;
      S.want = 'hold';
      S.head = S.nose;
      return;
    }
    const p = q.o;
    S.mode = 'port';
    S.at = S.time;
    S.port = p;
    S.torps = [];
    S.holes = [];
    S.trip = {};
    S.air = 1;
    S.flares = R.flares;
    S.rounds = 1;
    S.gas = R.gas;
    S.guns = false;
    S.reactor = true;
    S.ev.push(S.hull < 0.6 ? 'v:d4' : p.navy || p.id === 'anchor' ? 'v:dockok' : 'v:d3');
    for (const c of S.ships) if (c.kind !== 'hauler') Object.assign(c, { a: 0, state: 'calm', hailed: false, est: null });
    if (p.law && hot(S)) {
      // they look in your hold
      const n = S.hold.filter((g) => GOODS[g].hot).length;
      S.hold = S.hold.filter((g) => !GOODS[g].hot);
      S.cash = Math.max(0, S.cash - 150 * n);
      S.ev.push('v:inspect');
    }
    for (const k in S.dry) if (k.startsWith(p.id + '_')) S.dry[k].heard = true;
    S.ev.push('save');
  } else {
    q.p[2] = 0.5;
    q.v = [q.v[0] * -0.4, q.v[1] * -0.4, -Math.max(2, q.v[2] * 0.5)];
    S.thr = 0;
    S.hull -= 0.05;
    S.jolt = { at: S.time, n: 0.8 };
    S.ev.push('bump', 'v:bump');
    if (S.hull <= 0) end(S, 'wreck', 'You broke it on the door.');
  }
}
function listen(S, dt) {
  const ok = works(S, 'dish'),
    own = Math.min(1, S.g * 0.4),
    ears = S.kit.ears ? 1.5 : 1;
  S.heard = [];
  if (ok && S.mode !== 'dock') {
    for (const c of S.ships) {
      if (c.hid) continue;
      // you hear a ship by how hard it is working. One that is falling cold is very nearly not there
      const n = Math.sqrt(c.E) * clamp(1.1 - c.r / (460 * ears), 0, 1) * 0.9 + (S.time - c.swept < 0.5 ? 0.8 : 0) - own,
        radar = S.time - c.swept < 0.5;
      if (n > 0.07) {
        S.heard.push({ b: c.b, n: Math.min(1, n), kind: radar ? 'radar' : c.kind === 'hauler' ? 'hauler' : 'patrol', c });
        if (c.known >= 1) c.seen = { p: [...c.p], v: [...c.v], at: S.out };
      }
    }
    for (const p of PORTS) {
      const d = sub(p.p, S.p),
        r = len(d);
      if (r < 3 || blocked(S.p, p.p)) continue;
      const n = clamp(0.75 - r / (640 * ears), 0.06, 0.8) - own;
      if (n > 0.05) S.heard.push({ b: bear(d), n, kind: 'port', c: Object.assign(p, { r, known: 1, kind: 'port' }) });
    }
  }
  if (ok) for (const t of S.torps) S.heard.push({ b: t.b, n: clamp(1 - t.eta / 1900, 0.35, 1), kind: 'torpedo', c: t });
  S.ear = null;
  for (const h of S.heard) {
    const off = Math.abs(turnTo(S.dish, h.b));
    // ports are always talking. Anything else on the same line is more interesting
    const score = off + (h.kind === 'port' ? 5 : h.kind === 'torpedo' ? -5 : 0);
    if (off < 9 && (!S.ear || score < S.ear.score)) S.ear = { ...h, off, score };
  }
  const e = S.ear;
  if (e) {
    const c = e.c;
    if (c.known < 1) {
      c.known = Math.min(1, c.known + (dt * (0.3 + e.n)) / 3.2);
      if (c.known >= 1) S.ev.push('known');
    }
    if (c.known > 0.5 && c.kind !== 'torpedo' && S.mode === 'fly') {
      let line = null;
      const wait = S.time - (c.lineAt ?? -99);
      if (c.kind === 'patrol') {
        if (c.cue) ((line = c.cue), (c.cue = null));
        else if (wait > 11 && c.state !== 'hostile')
          line = c.id + (c.a < 0.18 ? (c.id === 'c' ? 0 : c.n % 2) : c.a < 0.45 ? 2 : 3);
      } else if (c.kind === 'pirate') {
        if (c.cue) ((line = c.cue), (c.cue = null));
        else if (wait > 13 && c.state !== 'hostile') line = c.a > 0.15 ? 'p1' : 'p0';
      } else if (c.kind === 'hauler') {
        if (wait > 15) line = c.id === 'f' ? ['f1', 'f0', 'f2'][c.n % 3] : gossip(S) || 'f0';
      } else if (c.kind === 'port' && wait > 9) line = gossip(S, c);
      if (line && line === c.last && wait < 40) line = null;
      if (line) {
        S.ev.push('v:' + line);
        c.last = line;
        c.lineAt = S.time;
        c.n = (c.n || 0) + 1;
      }
    }
  }
  if (S.time > S.waterAt) {
    S.waterAt = S.time + 0.22;
    S.water.unshift(
      ok && S.mode !== 'port'
        ? { own, l: S.heard.map((h) => ({ b: wrap(h.b + (S.rnd() - 0.5) * 2.4), n: h.n, kind: h.kind })) }
        : null,
    );
    if (S.water.length > 64) S.water.pop();
  }
}
// people will talk about who is out of what, if you listen. After that it is on your map
function gossip(S, port) {
  const k = Object.keys(S.dry).filter((k) => !S.dry[k].heard && (!port || S.rnd() < 0.7));
  if (!k.length) return null;
  const q = k[(S.rnd() * k.length) | 0];
  S.dry[q].heard = true;
  return 'g_' + q;
}
const save = (S) => ({
  v: 1,
  cash: S.cash,
  hold: S.hold,
  kit: S.kit,
  papers: S.papers,
  tubes: S.tubes,
  wanted: S.wanted,
  port: S.port.id,
});
export {
  create,
  act,
  tick,
  save,
  bright,
  range,
  bearing,
  threat,
  works,
  blocked,
  inRings,
  price,
  word,
  room,
  hot,
  cost,
  extras,
  turnTo,
  wrap,
  clamp,
  sub,
  len,
  bear,
  dir,
  R,
  GEE,
  GOODS,
  PORTS,
  MOONS,
  KIT,
  EXTRA,
  PLANET,
  RINGS,
};
