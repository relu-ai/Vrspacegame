// DRIFT: one survey ship, the whole solar system, and one ship sent to stop you talking. No drawing here.
// Distances in Mm (thousands of km), speeds in km/s, time in seconds out there. The plane of the planets is flat: x and y.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  wrap = (d) => ((d % 360) + 360) % 360,
  turnTo = (a, b) => ((b - a + 540) % 360) - 180,
  DEG = Math.PI / 180,
  GEE = 0.00981,
  DAY = 86400,
  AU = 149600,
  sub = (a, b) => [a[0] - b[0], a[1] - b[1]],
  add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k],
  len = (a) => Math.hypot(a[0], a[1]),
  bear = (d) => wrap(Math.atan2(d[0], d[1]) / DEG),
  dir = (b) => [Math.sin(b * DEG), Math.cos(b * DEG)];
const R = {
  top: 4, // g, lever right up
  flares: 3,
  tubes: 2,
  gas: 100,
  puff: 5,
  torp: 12, // g
  holes: 10,
  cold: -18,
  rates: [60, 3600, 86400], // a minute, an hour, a day for every second of yours
  slow: 3, // km/s: slow enough to stay with something
  glare: 3, // degrees from the sun inside which nobody can make you out
  safe: 3000, // Mm: nobody fires this close to a station
  plume: 200000, // how far a 1 g drive is seen side on
  heat: 2500, // and a running reactor
};
// id, name, goes round, distance, days to go round (minus is backwards), radius, look, where it starts, station
const SYS = [
  ['sun', 'THE SUN', null, 0, 1, 696, 'star', 0],
  ['mercury', 'MERCURY', 'sun', 57900, 88, 2.44, 'rock', 40],
  ['venus', 'VENUS', 'sun', 108200, 224.7, 6.05, 'cloud', 190],
  ['earth', 'EARTH', 'sun', 149600, 365.25, 6.37, 'earth', 300],
  ['moon', 'LUNA', 'earth', 384, 27.3, 1.74, 'rock', 30, 'LUNA DOCKS'],
  ['mars', 'MARS', 'sun', 227900, 687, 3.39, 'mars', 255],
  ['vesta', 'VESTA', 'sun', 353000, 1325, 0.26, 'rock', 205],
  ['ceres', 'CERES', 'sun', 413700, 1682, 0.47, 'ice', 282, 'CERES STATION'],
  ['jupiter', 'JUPITER', 'sun', 778500, 4333, 69.9, 'gas', 322],
  ['io', 'IO', 'jupiter', 421.7, 1.77, 1.82, 'io', 0],
  ['europa', 'EUROPA', 'jupiter', 671, 3.55, 1.56, 'ice', 90],
  ['ganymede', 'GANYMEDE', 'jupiter', 1070, 7.15, 2.63, 'rock', 200, 'GANYMEDE YARDS'],
  ['callisto', 'CALLISTO', 'jupiter', 1883, 16.7, 2.41, 'rock', 300],
  ['saturn', 'SATURN', 'sun', 1432000, 10759, 58.2, 'ring', 35],
  ['enceladus', 'ENCELADUS', 'saturn', 238, 1.37, 0.25, 'ice', 60],
  ['titan', 'TITAN', 'saturn', 1222, 15.9, 2.57, 'haze', 180, 'TITAN HARBOUR'],
  ['uranus', 'URANUS', 'sun', 2867000, 30687, 25.4, 'pale', 140],
  ['titania', 'TITANIA', 'uranus', 436, 8.7, 0.79, 'ice', 0],
  ['neptune', 'NEPTUNE', 'sun', 4515000, 60190, 24.6, 'blue', 100],
  ['triton', 'TRITON', 'neptune', 355, -5.88, 1.35, 'ice', 90],
];
// what a survey says, one line each
const SAY = {
  sun: 'Hotter than the brochure. Survey logged from a respectful distance.',
  mercury: 'Iron, mostly. Somebody tried to mine the night side and gave up.',
  venus: 'Nothing under the cloud that wants visitors.',
  earth: 'Ten billion people. None of them looking up.',
  moon: 'Old footprints, older dust.',
  mars: 'The domes are lit. The terraforming is behind schedule.',
  vesta: 'A crater the size of a country. Somebody has been drilling in it.',
  ceres: 'Home, more or less.',
  jupiter: 'The storms are bigger than they look on the posters.',
  io: 'The whole moon is on fire, quietly.',
  europa: 'Ocean under the ice. Something in the ocean is warm.',
  ganymede: 'Farms under glass, and nobody asking questions.',
  callisto: 'Cold, dark, and older than anything else out here.',
  saturn: 'The rings are moving in a way the charts do not explain.',
  enceladus: 'Geysers. And something in the spray that is not water.',
  titan: 'Methane rain on a harbour full of people who left Earth on purpose.',
  uranus: 'Tipped over. Nobody knows who pushed it.',
  titania: 'Somebody left a marker here. It points further out.',
  neptune: 'The last blue thing. After this it is all dark.',
  triton: 'It goes round the wrong way. It was not born here. Neither was the signal.',
};
// things nobody went back for. Some you hear if you pass close and listen. Others a survey points you to
const FINDS = [
  ['f1', 'A PROBE, TUMBLING', 'sun', 121000, 0, 120, 'venus', true, 'Earth made it. Earth forgot it.'],
  [
    'f2',
    'A COLD MINING TUG',
    'sun',
    392000,
    0,
    296,
    'ceres',
    false,
    'The crew left in a hurry. Their coffee is still in the cups. Two torpedoes in the rack.',
  ],
  [
    'f3',
    'A RELAY THAT ANSWERS',
    'sun',
    600000,
    0,
    12,
    'vesta',
    true,
    'It is still sending. It has been sending the same numbers for eighty years.',
  ],
  [
    'f4',
    'THE FIRST SHIP TO JUPITER',
    'jupiter',
    3200,
    40,
    160,
    'callisto',
    false,
    'A name on the hull, and a date. Older than the colonies.',
  ],
  ['f5', 'SOMETHING IN THE ICE', 'saturn', 150, 4, 250, 'enceladus', false, 'It is not ice. It is cold, and it is not ice.'],
  [
    'f6',
    'A HUNTER, LIKE THE ONE AFTER YOU',
    'sun',
    950000,
    0,
    205,
    'europa',
    true,
    'Somebody got away from one of these. It still has their torpedo in it.',
  ],
  ['f7', 'THE SOURCE', 'sun', 5600000, 0, 82, 'triton', true, 'Whatever it is, it was here first. It knows you are here.'],
];
const kepler = (a) => 365.25 * (a / AU) ** 1.5;
function world() {
  const B = {};
  for (const [id, name, par, a, P, r, look, deg, station] of SYS)
    B[id] = { id, name, par, a, P, r, look, deg, station, kind: 'body', p: [0, 0], v: [0, 0] };
  for (const [id, name, par, a, P, deg, by, loud, say] of FINDS)
    B[id] = {
      id,
      name,
      par,
      a,
      P: P || kepler(a),
      r: 0.002,
      look: 'find',
      deg,
      by,
      loud,
      say,
      kind: 'find',
      p: [0, 0],
      v: [0, 0],
    };
  return B;
}
function place(S) {
  const t = S.out;
  for (const b of Object.values(S.B)) {
    if (!b.par) continue;
    const q = S.B[b.par],
      w = (2 * Math.PI) / (b.P * DAY),
      th = b.deg * DEG + w * t,
      s = Math.sin(th),
      c = Math.cos(th);
    b.p = [q.p[0] + b.a * s, q.p[1] + b.a * c];
    b.v = [q.v[0] + b.a * w * c * 1000, q.v[1] - b.a * w * s * 1000];
  }
}
const list = (S) => Object.values(S.B);
const bodies = (S) => list(S).filter((b) => b.kind === 'body');
// a line between two points runs into something solid
function blocked(S, a, b, skip) {
  const d = sub(b, a),
    L = len(d) || 1,
    u = [d[0] / L, d[1] / L];
  for (const q of bodies(S)) {
    if (q === skip || q.r < 0.5) continue;
    const e = sub(q.p, a),
      al = e[0] * u[0] + e[1] * u[1];
    if (al > 0 && al < L && Math.abs(e[0] * u[1] - e[1] * u[0]) < q.r) return q;
  }
  return null;
}
// from o, is x lost against the sun?
const glare = (o, x) => {
  const a = sub(x, o),
    s = [-o[0], -o[1]],
    c = (a[0] * s[0] + a[1] * s[1]) / ((len(a) || 1) * (len(s) || 1));
  return c > Math.cos(R.glare * DEG) && len(a) < len(s) * 1.05;
};
const clear = (S, o, x) => !blocked(S, o, x) && !glare(o, x);
// how far away something at bearing b can notice a ship. The drive is a torch out of the back
function shine(o, b) {
  if (o.docked) return 0;
  const c = Math.cos(turnTo(o.nose, b) * DEG),
    plume = o.g > 0 ? R.plume * Math.sqrt(o.g) * (c > 0.9 ? 0.05 : c > 0 ? 0.5 : 1) : 0,
    heat = (o.reactor === false ? 300 : R.heat) * (c > 0.9 ? 0.6 : 1) * (1 + (o.flash || 0) * 20),
    guns = o.firing > 0 ? 6000 : 0;
  return Math.max(plume, heat, guns);
}
const me = (S) => ({
  nose: S.nose,
  g: S.g,
  reactor: S.reactor,
  flash: S.flash,
  firing: S.firing,
  docked: S.mode === 'port' || S.mode === 'dock',
});
function create(saved = null, rnd = Math.random) {
  const S = { rnd, ev: [], time: 0, out: 0, B: world(), told: {} };
  begin(S, saved);
  return S;
}
function begin(S, saved) {
  const home = S.B[saved?.at] ?? S.B.ceres;
  Object.assign(S, {
    log: saved?.log ?? {},
    found: saved?.found ?? {},
    kills: saved?.kills ?? 0,
    runs: saved?.runs ?? 0, // deliveries made
    pay: saved?.pay ?? 0,
    out: saved?.out ?? 0,
    mode: 'port',
    at: S.time,
    port: home,
    target: null,
    held: null, // what you are sitting with
    off: [0, 0],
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
    tubes: saved?.tubes ?? R.tubes,
    gas: R.gas,
    push: [0, 0],
    shoved: false,
    shove: [0, 0],
    sol: 0,
    slug: null,
    dish: 0,
    lock: null,
    floor: 0.1,
    heard: [],
    water: [],
    waterAt: 0,
    torps: [],
    mine: [],
    track: 0,
    firing: 0,
    rounds: 1,
    rate: 2,
    warp: 1,
    sv: {},
    berth: null,
    news: null, // what a survey or a find just said
  });
  for (const f of list(S)) f.known = f.kind === 'find' ? (S.found[f.id] ? 1 : 0) : 1;
  place(S);
  S.p = [...home.p];
  // the job: carry cargo to the other end of the run. The way there is already on the map
  S.job = job(S, home);
  S.target = S.job.to;
  // nobody comes for you until you have made your first delivery
  S.h = null;
  S.hAt = S.runs ? S.out + 2 * DAY : Infinity;
}
const CARGO = ['COOLANT', 'REACTOR SPARES', 'MEDICAL STORES', 'WATER FILTERS', 'SEED STOCK', 'MAIL'];
function job(S, from) {
  const to = from.id === 'moon' ? S.B.ceres : S.B.moon;
  return { from, to, what: CARGO[S.runs % CARGO.length], crates: 8 + ((S.runs * 5) % 9), fee: 1200 + S.runs * 300 };
}
function hunter(S, near, kills) {
  const a = S.rnd() * 6.28;
  return {
    name: 'UNKNOWN',
    p: add(near, [Math.cos(a), Math.sin(a)], 9000),
    v: [0, 0],
    nose: 0,
    g: 0,
    reactor: true,
    hull: 2 + Math.min(2, kills),
    fix: null, // what it knows about you
    look: null,
    lookUntil: 0,
    pingAt: -1e9,
    fireAt: 0,
    left: 3,
    known: 0,
    seen: null, // what you know about it
    mood: 'search',
    lineAt: -99,
    n: 0,
  };
}
const range = (S, o) => len(sub(o.p, S.p)),
  bearing = (S, o) => bear(sub(o.p, S.p)),
  works = (S, k) => S.cell > 0 && !S.trip[k];
const boom = (S, n, why) => {
  const free = [...Array(R.holes).keys()].filter((i) => !S.holes.some((h) => h.i === i));
  let pair = null;
  for (let k = 0; k < n && free.length; k++) {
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
function end(S, cause) {
  if (S.mode === 'dead') return;
  S.mode = 'dead';
  S.at = S.time;
  S.cause = cause;
  S.thr = S.g = 0;
  S.ev.push('sleep');
}
// ---------- your hands
function act(S, name, v) {
  const say = (x) => S.ev.push(x);
  if (S.mode === 'dead') {
    if (name === 'reactor' && S.time - S.at > 3) {
      S.B = world();
      begin(S, S.kept);
      say('restart');
    }
    return;
  }
  const docked = S.mode === 'port';
  if (name === 'reactor') {
    S.reactor = v;
    if (v) S.flash = 0.5;
    say(v ? 'spool' : 'dead');
    if (!docked) say(v ? 'v:up' : 'v:dark');
  } else if (name === 'drive') S.thr = clamp(v, 0, 1);
  else if (['go', 'stop', 'face'].includes(name)) {
    if (S.trip.gyro || docked || S.mode === 'dock') return say('no');
    if (name === 'go' && !S.target) return say('no');
    S.want = name;
    S.phase = 'out';
    say('turn');
  } else if (name === 'course') {
    S.want = 'hold';
    S.head = wrap(v);
  } else if (name === 'target') {
    if (v?.kind === 'find' && !v.known) return;
    S.target = v;
    S.phase = 'out';
    say('mark');
  } else if (name === 'time') {
    S.rate = (S.rate + 1) % R.rates.length;
    say('click');
  } else if (name === 'ping') {
    if (!works(S, 'dish') || docked || S.time - (S.pingAt ?? -99) < 4) return say('no');
    S.pingAt = S.time;
    S.flash = Math.max(S.flash, 0.6);
    say('sweep:1');
    say('v:reveal');
    const h = S.h;
    // radar: everybody within a long way hears it, and it tells you where they are if they are not too far
    if (h) {
      const r = range(S, h);
      if (clear(S, S.p, h.p) && r < 60000) (look(S, h, 1), (h.seen = { p: [...h.p], v: [...h.v], at: S.out }));
      if (r < 400000 && !blocked(S, S.p, h.p)) fix(S, h, 0.5);
    }
    for (const f of list(S)) if (f.kind === 'find' && !f.known && range(S, f) < 20000) reveal(S, f);
  } else if (name === 'guns') {
    S.guns = v;
    say(v ? 'spin' : 'spun');
  } else if (name === 'flare') {
    if (!S.flares || docked) return say('no');
    S.flares--;
    S.flareAt = S.time;
    S.flareCold = shine(me(S), S.nose + 90) < 600;
    say('flare');
  } else if (name === 'torpedo') {
    const h = S.h;
    if (!S.tubes || docked || !h || !(S.lock?.on && S.lock.c === h) || !clear(S, S.p, h.p)) return say('no');
    S.tubes--;
    S.mine.push({ eta: Math.sqrt((2 * range(S, h) * 1e6) / (R.torp * GEE * 1000)) });
    S.flash = Math.max(S.flash, 0.8);
    fix(S, h, 0.2);
    say('launch');
    say('v:away');
  } else if (name === 'dish') S.dish = wrap(v);
  else if (name === 'push') {
    S.push = v;
    if (S.mode !== 'fly' && S.mode !== 'orbit') return;
    const m = Math.hypot(...v);
    if (m > 0.55 && !S.shoved) {
      S.shoved = true;
      if (S.gas < R.puff) return say('no');
      S.gas -= R.puff;
      S.sol = 0;
      if (S.slug) S.slug.miss = true;
      S.shove = [v[0] / m, v[1] / m];
      S.shoveAt = S.time;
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
  } else if (name === 'clamps') {
    if (!docked || S.time - S.at < 2) return say('no');
    S.mode = 'orbit';
    S.held = S.port;
    S.off = [S.port.r + 3, 0];
    S.at = S.time;
    S.want = 'hold';
    S.ev.push('cut', 'v:undock');
  }
}
// ---------- what it knows about you
function fix(S, h, q) {
  const was = h.fix;
  h.fix = { p: [...S.p], v: [...S.v], at: S.out, err: 2 + (1 - q) * 40 };
  if (!was || S.out - was.at > 2 * DAY) h.cue = 'x2';
}
function look(S, h, k) {
  h.known = Math.max(h.known, k);
}
function reveal(S, f) {
  if (f.known) return;
  f.known = 1;
  S.found[f.id] = true;
  S.ev.push('v:signal', 'known');
  S.news = { name: f.name, say: 'New signal. On the map.', at: S.time };
}
// the hunter: the same eyes and ears as you, the same rules for being seen
function think(S, T, dt) {
  let h = S.h;
  if (!h) {
    if (S.out > S.hAt) {
      S.h = hunter(S, S.kills ? S.B.earth.p : S.B.jupiter.p, S.kills);
      if (S.kills) S.h.fix = { p: [...S.p], v: [...S.v], at: S.out, err: 30000 }; // whoever sent it has a rough idea where you were
    }
    return;
  }
  const d = sub(S.p, h.p),
    r = len(d),
    see = clear(S, h.p, S.p);
  h.sees = see && r < shine(me(S), bear([-d[0], -d[1]]));
  if (h.sees) {
    h.fix = { p: [...S.p], v: [...S.v], at: S.out, err: 2 };
    h.lost = 0;
  }
  const age = h.fix ? S.out - h.fix.at : 1e12,
    err = h.fix ? h.fix.err + 4.9e-6 * age * age : 1e12,
    guess = h.fix ? add(h.fix.p, h.fix.v, age / 1000) : null;
  h.err = err;
  h.mood = guess && age < 3 * DAY && err < 60000 ? 'hunt' : 'search';
  // somewhere to be
  let goal, gv;
  if (h.mood === 'hunt') {
    goal = guess;
    gv = h.fix.v;
  } else {
    if (!h.look || S.out > h.lookUntil || len(sub(h.look.p, h.p)) < 600) {
      // stations first, and whatever is near where it last had you
      const o = bodies(S).filter((b) => b.id !== 'sun' && b !== h.look),
        w = o.map((b) => (b.station ? 4 : 1) / (1 + len(sub(b.p, guess ?? h.p)) / 200000));
      let k = S.rnd() * w.reduce((a, b) => a + b, 0);
      h.look = o.find((b, i) => (k -= w[i]) < 0) ?? o[0];
      h.lookUntil = S.out + 25 * DAY;
    }
    goal = h.look.p;
    gv = h.look.v;
  }
  // it flies the same way your GO THERE does, at 1.5 g. And it keeps its distance until it is ready
  const q = sub(goal, h.p),
    L = len(q),
    stand = h.mood === 'hunt' ? 3000 : 300,
    gap = Math.max(0, L - stand),
    sp = Math.sqrt(2 * 1.5 * GEE * gap * 1000 * 0.7),
    want = add(gv, L > 1 ? [q[0] / L, q[1] / L] : [0, 0], sp),
    dv = sub(want, h.v),
    D = len(dv);
  if (D > (h.g ? 0.5 : 3)) {
    const a = Math.min(D, 1.5 * GEE * T);
    h.v = add(h.v, dv, a / D);
    h.g = 1.5;
    h.nose = bear(dv);
  } else h.g = 0;
  h.p = add(h.p, h.v, T / 1000);
  // radar, when it is close and not sure
  if (h.mood === 'hunt' && r < 40000 && err > 20 && S.out - h.pingAt > 3 * 3600 && !blocked(S, h.p, S.p)) {
    h.pingAt = S.out;
    const side = Math.abs(Math.sin(turnTo(S.nose, bear([-d[0], -d[1]])) * DEG));
    S.ev.push('sweep:' + clamp(1.1 - r / 40000, 0.2, 1).toFixed(2));
    if (r < 40000 * (0.3 + 0.7 * side)) fix(S, h, 0.9);
    look(S, h, 0.6);
    if (!h.seen || S.out - h.seen.at > 600) h.seen = { p: [...h.p], v: [...h.v], at: S.out };
  }
  // torpedoes: when it is sure, close enough, and nothing of its is already in the air. Never near a station: too many witnesses
  const safe = bodies(S).some((b) => b.station && range(S, b) < R.safe);
  S.safe = safe;
  if (
    !safe &&
    h.mood === 'hunt' &&
    age < 3600 &&
    err < 80 &&
    r < 9000 &&
    r > 300 &&
    h.left > 0 &&
    !S.torps.length &&
    S.out > h.fireAt &&
    see &&
    S.mode !== 'port'
  ) {
    h.left--;
    h.fireAt = S.out + 10 * 3600;
    const eta = Math.sqrt((2 * r * 1e6) / (R.torp * GEE * 1000));
    S.torps.push({ from: [...h.p], eta, all: eta, hp: 2.2, ph: S.rnd() * 6, b: bear([-d[0], -d[1]]), kind: 'torpedo' });
    h.cue = 'x4';
    S.ev.push('launch', 'v:torp');
  }
  // the long gun: needs you close and coasting in a straight line
  if (!safe && r < 500 && see && !S.slug && S.mode !== 'port' && S.mode !== 'dock') {
    S.sol += dt / 18;
    if (S.sol > 0.45 && !h.warned) ((h.warned = true), S.ev.push('v:slug'));
    if (S.sol >= 1) ((S.sol = 0), (S.slug = { eta: 1.7 }), S.ev.push('rail'));
  } else if (r > 600) h.warned = false;
}
const spotOf = (S, t) => {
  const f = clamp(t.eta / t.all, 0, 1) ** 2;
  return add(S.p, sub(t.from, S.p), f);
};
function torpedo(S, t, dt) {
  t.eta -= dt * S.warp;
  t.p = spotOf(S, t);
  t.b = wrap(bear(sub(t.from, S.p)) + Math.sin(S.time * 0.55 + t.ph) * clamp(26 - t.eta / 60, 3, 22));
  const cold = S.time - S.flareAt < 14 && S.flareCold && shine(me(S), S.nose + 90) < 800;
  if (t.eta < 60 && t.eta > 1 && cold && !t.fooled) ((t.fooled = true), S.ev.push('v:fooled'));
  if (t.eta > 1 && blocked(S, S.p, t.p)) {
    t.behind = (t.behind || 0) + dt;
    if (t.behind > 1.5) ((t.gone = true), S.ev.push('far-boom', 'v:lost'));
  } else t.behind = 0;
  if (t === S.torps[0]) {
    if (t.eta < 10.5 && !t.called) ((t.called = true), S.ev.push('v:close'));
    const L = S.lock?.c === t ? S.lock : null;
    S.on = !!L;
    S.track = L ? (L.on ? 1 : L.k * 0.5) : 0;
    if (L?.on && !t.good) t.good = true;
    const seen = Math.abs(turnTo(S.nose, t.b)) < 130,
      can = S.guns && works(S, 'guns') && S.rounds > 0;
    if (t.eta < 8 && !t.fooled) {
      const why = !can ? 'noguns' : !seen ? 'masked' : S.track < 0.5 ? 'notrack' : null;
      if (why && !t.why) ((t.why = why), S.ev.push('v:' + why));
      if (!why && t.eta < 7) {
        S.firing = 0.2;
        S.rounds = Math.max(0, S.rounds - dt * 0.07);
        t.hp -= dt * S.track * (t.eta < 4 ? 1.1 : 0.55);
      }
    }
  }
  if (t.gone) void 0;
  else if (t.fooled && t.eta < 0.5) ((t.gone = true), S.ev.push('burst'));
  else if (t.hp <= 0) {
    t.gone = true;
    S.ev.push('kill', 'v:kill');
    if (t.eta < 2) {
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
  const fly = S.mode === 'fly',
    T0 = S.target;
  let to = S.mode === 'dock' ? 1 : S.mode === 'port' ? 600 : R.rates[S.rate];
  // time slows by itself for anything about to arrive: you at a target, a torpedo at you, you at a planet
  const rel = T0 ? sub(S.v, T0.v) : S.v,
    dist = T0 ? len(sub(T0.p, S.p)) : 1e12,
    closing = T0 ? -((S.p[0] - T0.p[0]) * rel[0] + (S.p[1] - T0.p[1]) * rel[1]) / (dist || 1) : 0;
  S.rel = len(rel);
  if (fly && T0 && closing > 0.5) to = Math.min(to, Math.max(20, ((dist / closing) * 1000) / 7));
  if (fly && T0 && dist < 3000 + T0.r * 6) to = Math.min(to, Math.max(20, (((dist + 50) / Math.max(0.5, S.rel)) * 1000) / 10));
  S.crash = null;
  if (fly) {
    const V = len(S.v);
    for (const b of bodies(S)) {
      const d = sub(b.p, S.p),
        rv = sub(S.v, b.v),
        W = len(rv);
      if (len(d) < b.r) return end(S, b.id === 'sun' ? 'You flew into the sun.' : 'You flew into ' + b.name.toLowerCase() + '.');
      if (W < 0.5) continue;
      const al = (d[0] * rv[0] + d[1] * rv[1]) / W,
        off = Math.abs(d[0] * rv[1] - d[1] * rv[0]) / W;
      if (al > 0 && off < b.r * 1.02) {
        const t = ((al - b.r) / W) * 1000;
        if (!S.crash || t < S.crash.t) S.crash = { t, name: b.name };
      }
    }
    if (S.crash && S.crash.t < 6 * 3600) {
      to = Math.min(to, Math.max(20, S.crash.t / 25));
      if (!S.told.crash) ((S.told.crash = true), S.ev.push('v:crash'));
    } else S.told.crash = false;
    void V;
  }
  // and while the nose swings round on the way somewhere, so a flip does not cost you days
  if (fly && S.want === 'go' && Math.abs(S.spin) > 4) to = Math.min(to, 60);
  for (const t of S.torps) to = Math.min(to, Math.max(1, (t.eta - 6) / 7));
  for (const t of S.mine) to = Math.min(to, Math.max(5, t.eta / 7));
  if (S.slug) to = 1;
  if (S.sol > 0.3 || S.holes.length) to = Math.min(to, 20);
  S.warp += (to - S.warp) * (1 - Math.exp(-dt / (to < S.warp ? 0.12 : 0.8)));
  if (Math.abs(S.warp - to) < 0.02 * to) S.warp = to;
  const T = dt * S.warp;
  S.out += T;
  place(S);
  // ---------- you
  let aim = S.nose;
  if (S.want === 'hold') aim = S.head;
  else if (S.want === 'face') {
    const t = S.torps[0] ?? (S.ear?.c?.p ? S.ear.c : null) ?? (S.h?.seen ? { b: bear(sub(S.h.seen.p, S.p)) } : null);
    aim = t ? (t.b ?? bearing(S, t)) : S.nose;
  } else if (S.want === 'stop') aim = S.rel > 0.2 ? bear([-rel[0], -rel[1]]) : S.nose;
  else if (S.want === 'go' && T0) {
    // the speed it would take to arrive, stopped, at the g on the lever. The nose goes the way that needs a push
    const blk = blocked(S, S.p, T0.p, T0),
      to = blk
        ? add(
            blk.p,
            dir(bear(sub(S.p, blk.p)) + (turnTo(bear(sub(S.p, blk.p)), bear(sub(T0.p, blk.p))) > 0 ? 90 : -90)),
            blk.r * 3 + 40,
          )
        : T0.p;
    S.via = blk ? to : null;
    const d = sub(to, S.p),
      L = len(d) || 1,
      g = Math.max(0.5, S.thr * R.top),
      gap = blk ? L + 1e5 : Math.max(0, L - (T0.r * 2 + 15)),
      sp = Math.sqrt(2 * g * GEE * gap * 1000 * 0.85),
      want = add(blk ? blk.v : T0.v, [d[0] / L, d[1] / L], sp),
      dv = sub(want, S.v);
    S.need = len(dv);
    // lean towards whatever the trip is doing, speeding up or slowing down, so small corrections do not swing the ship round
    const sp0 = ((S.v[0] - T0.v[0]) * d[0]) / L + ((S.v[1] - T0.v[1]) * d[1]) / L,
      // one turn-over per trip: speed up until you are on the stopping curve, then turn round and stay turned round
      lean = S.phase === 'brake' ? [-d[0] / L, -d[1] / L] : [d[0] / L, d[1] / L];
    if (S.phase !== 'brake' && gap > 0 && sp0 >= sp) S.phase = 'brake';
    else if (S.phase === 'brake' && sp0 < -1) S.phase = 'out';
    if (S.phase === 'brake') {
      // nose back down the line, leaning only enough to take out sideways drift
      const u = [d[0] / L, d[1] / L],
        along = dv[0] * u[0] + dv[1] * u[1],
        side = [dv[0] - u[0] * along, dv[1] - u[1] * along];
      aim = bear(add(side, u, -Math.max(5, Math.abs(sp0) * 0.3)));
    } else aim = S.need > 0.05 ? bear(add(dv, lean, 4 + 0.04 * S.rel)) : S.nose;
    // behind the stopping curve: coast, nose still back, until it is time to burn again
    S.coast = S.phase === 'brake' && sp0 < sp * 0.97 && Math.hypot(...sub(dv, [0, 0])) < sp0;
    S.braking = S.phase === 'brake';
  }
  if (S.want !== 'hold') S.head = S.nose;
  const d0 = turnTo(S.nose, aim);
  S.spin += (clamp(d0 * 0.9, -36, 36) - S.spin) * (1 - Math.exp(-dt / 0.5));
  if (!S.trip.gyro && (fly || S.mode === 'orbit')) S.nose = wrap(S.nose + S.spin * dt);
  const lit = (fly || S.mode === 'orbit') && S.reactor && works(S, 'drive') && S.thr > 0.02,
    g = lit && !(S.want === 'go' && S.coast && fly) ? S.thr * R.top : 0;
  S.g += (g - S.g) * (1 - Math.exp(-dt / 0.45));
  if (S.g < 0.02) S.g = 0;
  if (S.mode === 'orbit') {
    const H = S.held;
    if (S.g > 0.05) {
      // burning takes you out of it
      S.mode = 'fly';
      S.v = [...H.v];
      S.held = null;
    } else {
      S.p = add(H.p, S.off);
      S.v = [...H.v];
      survey(S, dt);
    }
  }
  if (S.mode === 'fly') {
    const n = dir(S.nose),
      a = S.g * GEE * T;
    // what the drive has to do is done: it cuts itself, rather than throw you back the way you came
    if (
      (S.want === 'stop' && a >= S.rel && Math.abs(d0) < 20 && S.g) ||
      (S.want === 'go' && T0 && S.g && S.need < a && dist < T0.r * 2 + 40)
    ) {
      S.v = [...(T0 && S.want === 'go' ? T0.v : sub(S.v, rel))];
      S.g = S.thr = 0;
      S.ev.push('cut');
    } else S.v = add(S.v, n, a);
    S.p = add(S.p, S.v, T / 1000);
    arrive(S);
  }
  // heat and cold
  S.heat += ((S.reactor ? 1 : 0.04) - S.heat) * (1 - Math.exp(-dt / (S.reactor ? 4 : 3)));
  S.flash = Math.max(0, S.flash - dt * 0.2);
  S.temp += S.reactor ? (21 - S.temp) * (1 - Math.exp(-dt / 20)) + S.g * 0.1 * dt : -dt * 0.42;
  S.cell = clamp(S.cell + dt * (S.reactor ? 0.03 : -0.0035 - (S.guns ? 0.003 : 0)), 0, 1);
  if (S.temp < 0 && !S.reactor && !S.cold1) ((S.cold1 = true), S.ev.push('v:cold'));
  if (S.temp < -10 && !S.reactor && !S.cold2) ((S.cold2 = true), S.ev.push('v:freeze'));
  if (S.temp > 6) S.cold1 = S.cold2 = false;
  if (S.temp < R.cold) return end(S, 'You went to sleep in the cold.');
  if (S.holes.length) {
    S.air -= dt * 0.011 * S.holes.length;
    if (S.air < 0.4 && !S.told.air) ((S.told.air = true), S.ev.push('v:air'));
  } else ((S.air = Math.min(1, S.air + dt * 0.006)), (S.told.air = false));
  if (S.air < 0.12) return end(S, 'You ran out of air.');
  S.firing = Math.max(0, S.firing - dt);
  if (S.mode !== 'dock') think(S, T, dt);
  for (const t of S.torps) torpedo(S, t, dt);
  S.torps = S.torps.filter((t) => !t.gone);
  for (const t of S.mine) {
    t.eta -= T;
    if (t.eta > 0) continue;
    t.gone = true;
    const h = S.h;
    if (!h) continue;
    // it has guns too, and a moon in the way is a moon in the way
    if (S.rnd() < 0.5 && !blocked(S, S.p, h.p)) {
      h.hull--;
      S.ev.push('far-boom', 'v:killed');
      if (h.hull <= 0) {
        S.h = null;
        S.kills++;
        S.hAt = S.out + 25 * DAY;
        S.news = {
          name: 'THE HUNTER',
          say: 'It has stopped burning. It has stopped everything. They will send another.',
          at: S.time,
        };
        S.ev.push('v:dead-hunter');
      } else S.news = { name: 'THE HUNTER', say: 'Hit. It is still flying.', at: S.time };
    } else S.ev.push('v:missed');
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
  if (S.hull <= 0) return end(S, 'The hull gave way.');
  listen(S, dt);
  if (S.mode === 'orbit' && S.held?.station && S.held === S.target && S.lock?.on && S.lock.c === S.held && works(S, 'dish'))
    approach(S);
  if (S.mode === 'dock') dock(S, dt);
}
// close enough and slow enough to something: you stay with it
function arrive(S) {
  const T = S.target;
  if (!T) return;
  const d = sub(S.p, T.p);
  if (len(d) > T.r * 2 + 40 || len(sub(S.v, T.v)) > R.slow) return;
  S.g = S.thr = 0;
  S.want = 'hold';
  S.held = T;
  S.mode = 'orbit';
  S.off = len(d) > 0.1 ? d : [T.r + 2, 0];
  S.ev.push('arrive', T.station ? 'v:beacon' : 'v:orbit');
}
// a station's berth beacon, once the dish is locked on it
function approach(S) {
  const T = S.held;
  {
    S.mode = 'dock';
    S.at = S.time;
    S.berth = { o: T, p: [(22 + S.rnd() * 14) * (S.rnd() < 0.5 ? -1 : 1), -16 + S.rnd() * 34, 430], v: [0, 0, 5] };
    S.torps = S.torps.slice(0, 1);
    for (const t of S.torps) t.eta = Math.min(t.eta, 34);
    S.slug = null;
    S.sol = 0;
    S.ev.push('lock', 'v:near');
  }
}
// hold the dish on what you are sitting with, and you learn it
function survey(S, dt) {
  const H = S.held,
    b = bear(sub(H.p, S.p)),
    on = works(S, 'dish') && S.lock?.c === H && S.lock.k > 0.3;
  void b;
  S.surveying = on && !S.log[H.id];
  if (!S.surveying) return;
  S.sv[H.id] = Math.min(1, (S.sv[H.id] || 0) + dt / 6);
  if (S.sv[H.id] < 1) return;
  S.log[H.id] = S.out;
  S.ev.push('known', H.kind === 'find' ? 'v:found' : 'v:survey');
  S.news = { name: H.name, say: H.kind === 'find' ? H.say : SAY[H.id], at: S.time };
  if (H.id === 'f2') S.tubes += 2;
  for (const f of list(S)) if (f.kind === 'find' && f.by === H.id) reveal(S, f);
  S.ev.push('save');
}
// the last few hundred metres, by hand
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
    const p = q.o;
    Object.assign(S, {
      mode: 'port',
      at: S.time,
      port: p,
      torps: [],
      holes: [],
      trip: {},
      air: 1,
      hull: 1,
      flares: R.flares,
      rounds: 1,
      gas: R.gas,
      guns: false,
      reactor: true,
    });
    S.tubes = Math.max(S.tubes, R.tubes);
    // the cargo, if this is where it was going
    if (S.job?.to === p) {
      S.runs++;
      S.pay += S.job.fee;
      S.news = {
        name: 'DELIVERED',
        say: S.job.crates + ' crates of ' + S.job.what.toLowerCase() + '. Paid ' + S.job.fee + '. Loaded for the run back.',
        at: S.time,
      };
      if (S.runs === 1) S.hAt = S.out + 2 * DAY;
      S.job = job(S, p);
      S.target = S.job.to;
      S.ev.push('v:paid');
      if (S.runs === 1) S.ev.push('v:word');
    }
    S.ev.push(S.hull < 0.6 ? 'v:d4' : 'v:d3', 'save');
  } else {
    q.p[2] = 0.5;
    q.v = [q.v[0] * -0.4, q.v[1] * -0.4, -Math.max(2, q.v[2] * 0.5)];
    S.thr = 0;
    S.hull -= 0.05;
    S.jolt = { at: S.time, n: 0.8 };
    S.ev.push('bump', 'v:bump');
    if (S.hull <= 0) end(S, 'You broke it on the door.');
  }
}
// ---------- the scope. Everything out there has a strength. So does the noise. Find one in the other, and hold the dial on it
const BINS = 360;
// how loud the sky is at a bearing: your own drive, the sun, and a floor that never goes away
function noise(S, b) {
  const sun = bear(sub([0, 0], S.p)),
    o = Math.abs(turnTo(b, sun));
  return 0.11 + 0.32 * Math.min(1, S.g / 2) + (o < 14 ? 0.45 * (1 - o / 14) : 0);
}
function listen(S, dt) {
  const ok = works(S, 'dish') && S.mode !== 'port',
    put = (c, b, n, kind) => n > 0.02 && S.heard.push({ c, b, n: Math.min(1, n), kind });
  S.heard = [];
  if (ok && S.mode !== 'dock') {
    for (const b of bodies(S))
      if (b.station && !blocked(S, S.p, b.p, b))
        put(b, bearing(S, b), 0.08 + 0.3 * clamp(1 - range(S, b) / 900000, 0, 1), 'station');
    for (const f of list(S))
      if (f.kind === 'find' && !S.log[f.id] && (f.known || f.loud) && !blocked(S, S.p, f.p)) {
        const r = range(S, f);
        put(f, bearing(S, f), (f.known ? 0.26 : 0.2) * clamp(1.15 - r / (f.known ? 600000 : 40000), 0, 1), 'find');
      }
    if (S.mode === 'orbit' && !S.log[S.held.id]) put(S.held, bearing(S, S.held), 0.5, 'body');
    const h = S.h;
    if (h) {
      const d = sub(h.p, S.p),
        r = len(d),
        far = shine(h, bear([-d[0], -d[1]]));
      // the hunter is only ever as loud as it is bright. Coasting cold and far, it is a whisper under the noise
      h.heard = clear(S, S.p, h.p);
      if (h.heard) put(h, bear(d), 0.5 * Math.sqrt(far / r), 'hunter');
    }
  }
  if (ok) for (const t of S.torps) put(t, t.b, clamp(1 - t.eta / 1900, 0.4, 1), 'torpedo');
  // the dish: the nearest thing to where it points
  S.ear = null;
  for (const h of S.heard) {
    const off = Math.abs(turnTo(S.dish, h.b));
    if (off < 5 && (!S.ear || off - h.n * 4 < S.ear.off - S.ear.n * 4)) S.ear = { ...h, off };
  }
  S.floor = noise(S, S.dish);
  const L = S.lock;
  if (L?.on) {
    // locked: the dish follows it by itself, for as long as it stands out of the noise
    const now = S.heard.find((h) => h.c === L.c);
    if (now) ((L.b = now.b), (S.dish = wrap(S.dish + turnTo(S.dish, now.b) * Math.min(1, dt * 8))));
    const snr = now ? now.n / noise(S, now.b) : 0;
    L.weak = snr < 0.55 ? (L.weak || 0) + dt : 0;
    if (L.weak > 3 || !ok) {
      S.lock = null;
      S.ev.push('unlock', 'v:unlock');
    }
  } else {
    const e = S.ear,
      snr = e ? e.n / S.floor : 0;
    if (!e || L?.c !== e.c) S.lock = e ? { c: e.c, kind: e.kind, k: 0, b: e.b } : null;
    const M = S.lock;
    if (M) {
      // holding still on something real fills the lock. Holding still on noise fills nothing
      M.k = clamp(M.k + (dt * (snr - 0.7)) / (M.kind === 'torpedo' ? 1 : 3), 0, 1);
      M.snr = snr;
      if (M.k >= 1) {
        M.on = true;
        S.ev.push('lock', M.kind === 'hunter' ? 'v:lockhunter' : 'v:lock');
        if (M.c.known !== undefined && M.c.known < 1) {
          M.c.known = 1;
          if (M.kind === 'find') reveal(S, M.c);
        }
      }
    }
  }
  const h = S.h;
  if (h && S.lock?.on && S.lock.c === h) h.seen = { p: [...h.p], v: [...h.v], at: S.out };
  // one row of the scope, every fifth of a second: noise everywhere, and whatever is out there, smeared a little
  if (S.time > S.waterAt) {
    S.waterAt = S.time + 0.2;
    const row = new Float32Array(BINS);
    if (ok) {
      for (let i = 0; i < BINS; i++) {
        const f = noise(S, i);
        row[i] = f * (0.25 + 1.35 * S.rnd() ** 2);
      }
      for (const c of S.heard) {
        const b = c.b + (S.rnd() - 0.5) * 1.6;
        for (let k = -3; k <= 3; k++) {
          const i = (((Math.round(b) + k) % BINS) + BINS) % BINS;
          row[i] += c.n * Math.exp(-(k * k) / 2) * (0.6 + 0.8 * S.rnd());
        }
      }
    }
    S.water.unshift(ok ? row : null);
    if (S.water.length > 96) S.water.pop();
  }
}
const save = (S) => ({
  v: 1,
  log: S.log,
  found: S.found,
  kills: S.kills,
  runs: S.runs,
  pay: S.pay,
  tubes: S.tubes,
  out: S.out,
  at: (S.port ?? S.B.ceres).id,
});
export {
  BINS,
  noise,
  create,
  act,
  tick,
  save,
  shine,
  me,
  clear,
  blocked,
  glare,
  range,
  bearing,
  works,
  bodies,
  list,
  turnTo,
  wrap,
  clamp,
  sub,
  add,
  len,
  bear,
  dir,
  R,
  GEE,
  DAY,
  AU,
  SAY,
};
