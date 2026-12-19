// DARK RUN: one smuggler, one cold ship, nine hundred thousand kilometres. No drawing here.
// Distances are in Mm (thousands of km), speeds in km/s. One second of yours is a minute out there, until something is about to hit you.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  wrap = (d) => ((d % 360) + 360) % 360,
  turnTo = (a, b) => ((b - a + 540) % 360) - 180,
  DEG = Math.PI / 180,
  GEE = 0.00981;
const R = {
  far: 900, // how far it is
  shadow: 848, // the moon hides you until here
  fast: 75, // sim seconds in one of yours while you fall
  glow: 0.3, // how bright a running reactor is
  hull: 0.03, // and the ship with everything off
  faint: 0.08, // anything fainter than this is lost in the sky
  papers: 1,
  flares: 2,
  juice: 3,
  gas: 100,
  puff: 5, // gas for one shove
  torp: 15, // g. They do not have to keep anyone alive in there
  holes: 10, // places in the hull that can be holed
  cold: -18, // you stop working here
};
const SHIPS = {
  a: { name: 'MERIDIAN', hail: 'ah', ok: 'aok', no: 'ano', fire: 'afire' },
  b: { name: 'LONG HARBOUR', hail: 'bh', ok: 'bok', no: 'bno', fire: 'bfire' },
  c: { name: 'CARROW', hail: 'ch', ok: 'cok', no: 'cno', fire: 'cfire' },
};
function create(rnd = Math.random) {
  const S = { rnd, run: 1, cash: 0, ev: [], time: 0 };
  begin(S);
  return S;
}
function begin(S) {
  const r = S.rnd,
    side = r() < 0.5 ? -1 : 1,
    near = [74, 60, 48][Math.min(2, S.run - 1)],
    // the last one sits by the station, where you have to stop. You cannot hide that burn from it
    list =
      S.run === 1
        ? [
            ['a', 520],
            ['b', -30],
          ]
        : [
            ['a', 640],
            ['c', 330],
            ['b', -30],
          ];
  Object.assign(S, {
    mode: 'moon',
    at: S.time,
    out: 0, // seconds out there since you left
    s: R.far, // how far to go
    v: 0, // towards the station
    nose: 0, // 0 is towards the station, 180 is away from it, 90 is to the right
    spin: 0,
    want: 'ahead',
    thr: 0,
    g: 0,
    reactor: true,
    heat: 1, // how hot the radiators still are
    flash: 0,
    temp: 19,
    cell: 1,
    guns: false,
    air: 1,
    hull: 1,
    holes: [],
    trip: {},
    juice: R.juice,
    juiced: 0,
    strain: 0,
    flares: R.flares,
    flareAt: -99,
    papers: R.papers,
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
    track: 0,
    firing: 0,
    rounds: 1,
    hail: null,
    E: 0,
    told: {},
    result: null,
    cause: '',
    port: null,
    warp: R.fast,
    ships: list.map(([id, s], i) => ({
      id,
      kind: 'patrol',
      ...SHIPS[id],
      s: s < 0 ? s : s + (r() - 0.5) * 60,
      x: side * (i % 2 ? -1 : 1) * (s < 0 ? near + 40 + r() * 20 : near + r() * 22),
      a: s < 0 ? 0.3 : 0, // how sure it is of you. The one at the station is paid to be careful
      least: s < 0 ? 0.28 : 0,
      state: s < 0 ? 'curious' : 'calm',
      known: 0, // how well you have made it out, 0 to 1
      sweepAt: 8 + r() * 10,
      swept: -99,
      n: 0,
      left: S.run > 2 ? 4 : 1 + S.run,
      lineAt: -99,
      fireAt: 1e9,
      quiet: 0,
      fooled: false,
    })),
  });
  S.ships.push(
    {
      id: 'f',
      kind: 'hauler',
      name: 'PATIENT MARGARET',
      s: 480 + r() * 200,
      x: -side * (230 + r() * 80),
      known: 0,
      lineAt: -99,
      n: 0,
    },
    { id: 's', kind: 'station', name: 'BERTH NINE', s: 0, x: 0, known: 0, lineAt: -99, n: 0 },
  );
}
const bearing = (S, c) => wrap(Math.atan2(c.x, S.s - c.s) / DEG),
  range = (S, c) => Math.hypot(c.x, S.s - c.s),
  works = (S, k) => S.cell > 0 && !S.trip[k],
  once = (S, k, v = k) => {
    if (S.told[k]) return;
    S.told[k] = true;
    S.ev.push('v:' + v);
  };
// how bright you look from some bearing. The drive is a torch pointing backwards. Nose on, the hull hides most of everything
function bright(S, b) {
  const c = Math.cos(turnTo(S.nose, b) * DEG); // 1: it is looking at your nose
  return (
    (R.hull + R.glow * S.heat) * (c > 0.8 ? 0.4 : 1) +
    S.g * (c > 0.8 ? 0.12 : c > 0 ? 1.5 : 3) +
    S.flash +
    (S.guns ? 0.12 : 0) +
    (S.firing > 0 ? 1.5 : 0)
  );
}
const side = (S, b) => {
  const c = Math.abs(Math.cos(turnTo(S.nose, b) * DEG));
  return c > 0.9 ? 0.17 : 0.3 + 0.7 * (1 - c);
};
const threat = (S) =>
  S.torps[0] ||
  S.ships
    .filter((c) => c.kind === 'patrol' && range(S, c) < 330)
    .sort((a, b) => b.a * 3 - range(S, b) / 100 - (a.a * 3 - range(S, a) / 100))[0];
const boom = (S, n, why) => {
  // holes open where there is still hull
  const free = [...Array(R.holes).keys()].filter((i) => !S.holes.some((h) => h.i === i));
  let pair = null;
  for (let k = 0; k < n && free.length; k++) {
    // a slug comes out opposite where it went in
    const at = why === 'slug' && pair !== null ? free.indexOf((pair + R.holes / 2) % R.holes) : -1,
      i = free.splice(at >= 0 ? at : (S.rnd() * free.length) | 0, 1)[0];
    pair = i;
    S.holes.push({ i, at: S.time, done: 0, why });
  }
  if (S.holes.length) (S.ev.push('v:breach'), (S.leaking = true));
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
  S.lost = S.cash;
  S.cash = 0;
  S.ev.push(how);
}
// ---------- everything your hands can do
function act(S, name, v) {
  const say = (x) => S.ev.push(x);
  if (S.mode === 'dead') {
    if (name === 'reactor' && S.time - S.at > 3) {
      S.run = 1;
      begin(S);
      say('restart');
    }
    return;
  }
  if (name === 'reactor') {
    S.reactor = v;
    if (v) S.flash = 0.5; // lighting it up shows
    say(v ? 'spool' : 'dead');
    if (S.mode === 'run') say(v ? 'v:up' : 'v:dark');
  } else if (name === 'drive') S.thr = clamp(v, 0, 1);
  else if (name === 'ahead' || name === 'back' || name === 'face') {
    if (S.trip.gyro || S.mode === 'dock') return say('no');
    S.want = name;
    say('turn');
  } else if (name === 'juice') {
    if (!S.juice || S.juiced > 0) return say('no');
    S.juice--;
    S.juiced = 75;
    say('juice');
  } else if (name === 'guns') {
    S.guns = v;
    say(v ? 'spin' : 'spun');
  } else if (name === 'flare') {
    if (!S.flares) return say('no');
    S.flares--;
    S.flareAt = S.time;
    S.flareCold = bright(S, 90) < 0.16;
    say('flare');
  } else if (name === 'papers') {
    if (!S.papers || !S.hail) return say('no');
    S.papers--;
    const c = S.hail.c,
      ok = !c.papered;
    S.hail = null;
    say('send');
    c.answer = { at: S.time + 2.2, ok };
  } else if (name === 'dish') S.dish = wrap(v);
  else if (name === 'push') {
    S.push = v;
    if (S.mode === 'dock' || S.mode === 'moon') return;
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
  }
}
// ---------- the patrols
function patrol(S, c, dt) {
  const k = (dt * S.warp) / R.fast,
    r = (c.r = range(S, c)),
    b = (c.b = bearing(S, c)),
    hidden = S.mode === 'moon',
    E = bright(S, b) * (c.papered ? 0.35 : 1),
    sig = hidden ? 0 : E * (100 / Math.max(25, r)) ** 2;
  c.sig = sig;
  // their eyes: heat
  if (sig > R.faint) ((c.a += k * Math.min(0.09, 0.075 * (sig - R.faint))), (c.quiet = 0));
  else {
    c.quiet += dt;
    if (c.state !== 'hostile') c.a = Math.max(c.least, c.a - k * 0.0045);
  }
  // and their radar, which you hear go by
  c.sweepAt -= k;
  if (!hidden && r < 230 && c.sweepAt < 0) {
    c.sweepAt = (c.state === 'hostile' ? 6 : c.a > 0.25 ? 8 : 15) * (0.85 + 0.3 * S.rnd());
    c.swept = S.time;
    S.ev.push('sweep:' + clamp(1.1 - r / 260, 0.15, 1).toFixed(2));
    once(S, 'radar');
    const back = side(S, b) * (100 / Math.max(40, r)) ** 3 * (c.papered ? 0.4 : 1);
    c.back = back;
    c.a += 0.2 * Math.min(1.4, back);
    if (back > 0.35) c.quiet = 0;
  }
  c.a = clamp(c.a, 0, 1.2);
  if (c.answer && S.time > c.answer.at) {
    const ok = c.answer.ok;
    c.answer = null;
    S.ev.push('v:' + (ok ? c.ok : c.no));
    if (ok) ((c.papered = true), (c.a = 0.1), (c.state = 'calm'));
    else c.a = 1.1;
  }
  if (c.state === 'calm' && c.a > 0.25) {
    c.state = 'curious';
    if (c.known > 0.9 || c.a > 0.4) once(S, 'seen');
  }
  if (c.state === 'curious') {
    if (c.a < 0.1) c.state = 'calm';
    if (c.a > 0.6 && !c.hailed && !S.hail) {
      c.hailed = true;
      S.hail = { c, at: S.time, by: S.time + 15 };
      S.ev.push('v:' + c.hail);
    }
  }
  if (S.hail?.c === c && S.time > S.hail.by) {
    S.hail = null;
    c.a += 0.3; // saying nothing is an answer
  }
  if (c.state !== 'hostile' && c.a >= 1 && !c.answer) {
    c.state = 'hostile';
    c.a = 1.2;
    c.quiet = 0;
    c.fireAt = S.time + 3;
    if (S.hail?.c === c) S.hail = null;
    S.ev.push('v:hostile');
    c.cue = c.id + '4';
  }
  if (c.state !== 'hostile') return;
  // it has you for as long as you shine. Go dark long enough and it has only a guess
  if (c.quiet > 22) {
    c.state = 'curious';
    c.a = 0.45;
    c.cue = c.id + '5';
    S.sol = 0;
    S.ev.push('v:lost');
    return;
  }
  if (S.time > c.fireAt && c.left > 0 && r < 300 && S.torps.length < (S.run > 1 ? 2 : 1) && S.mode === 'run') {
    c.left--;
    c.fireAt = S.time + (S.run > 1 && S.rnd() < 0.5 ? 14 : 45);
    c.cue = c.fire;
    S.torps.push({
      by: c,
      eta: Math.sqrt((2 * r) / (R.torp * GEE) / 0.001) * 1.0,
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
  if (r < 190 && !S.slug && S.mode === 'run') {
    if (c.quiet < 5) S.sol += dt / 15;
    if (S.sol > 0.45) once(S, 'slug');
    if (S.sol >= 1) {
      S.sol = 0;
      S.slug = { eta: 1.7, by: c };
      S.ev.push('rail');
    }
  }
}
function torpedo(S, t, dt) {
  t.eta -= dt * S.warp;
  // it comes from where it was fired, and weaves as it gets close
  t.b = wrap(t.by.b + Math.sin(S.time * 0.55 + t.ph) * clamp(26 - t.eta / 60, 3, 22));
  const cold = S.time - S.flareAt < 14 && S.flareCold && bright(S, 90) < 0.2;
  if (t.eta < 60 && t.eta > 1 && cold && !t.fooled) {
    t.fooled = true;
    S.ev.push('v:fooled');
  }
  if (t === S.torps[0]) {
    if (t.eta < 10.5 && !t.called) {
      t.called = true;
      S.ev.push('v:close');
    }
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
  if (t.fooled && t.eta < 0.5) {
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
  const u = S.time - S.at;
  if (S.mode === 'moon') {
    if (S.run === 1) {
      if (u > 2) once(S, 'h1');
      if (u > 9.5) once(S, 'h2');
      if (S.v > 22) once(S, 'h3');
    } else if (u > 2) once(S, 'h5');
    if (S.s < R.shadow + 14) once(S, 'h4');
    if (S.s < R.shadow) {
      S.mode = 'run';
      S.ev.push('v:clear');
    }
  }
  // time. It runs fast while you fall, and slows right down as a torpedo arrives
  const eta = S.torps[0]?.eta;
  let to = S.mode === 'dock' || S.mode === 'paid' ? 1 : eta !== undefined ? clamp((eta - 8) / 7, 1, R.fast) : R.fast;
  if (S.slug) to = 1;
  S.warp += (to - S.warp) * (1 - Math.exp(-dt / (to < S.warp ? 0.15 : 1.2)));
  if (Math.abs(S.warp - 1) < 0.02) S.warp = 1;
  const T = dt * S.warp;
  S.out += T;
  // turning. Slow, and in your own time, whatever the clock outside is doing
  const back = S.s >= 0 ? 180 : 0,
    f = S.want === 'face' ? threat(S) : null,
    aim = S.want === 'back' ? back : S.want === 'ahead' ? 180 - back : f ? (f.b ?? bearing(S, f)) : S.nose,
    d = turnTo(S.nose, aim);
  S.spin += (clamp(d * 0.8, -34, 34) - S.spin) * (1 - Math.exp(-dt / 0.6));
  if (!S.trip.gyro) S.nose = wrap(S.nose + S.spin * dt);
  // the drive
  const lever = S.thr < 0.5 ? S.thr * 6 : 3 + (S.thr - 0.5) * 10,
    lit = S.mode !== 'dock' && S.mode !== 'paid' && S.reactor && works(S, 'drive') && S.thr > 0.02,
    g = lit ? lever : 0;
  S.g += (g - S.g) * (1 - Math.exp(-dt / 0.5));
  if (S.g < 0.02) S.g = 0;
  if (S.g > 3.4 && S.juiced <= 0) {
    S.strain += dt / 5;
    if (S.strain > 0.25 && !S.saidJ) ((S.saidJ = true), S.ev.push('v:juice'));
    if (S.strain >= 1) {
      S.thr = 0;
      S.strain = 0.6;
      S.ev.push('faint');
    }
  } else {
    S.strain = Math.max(0, S.strain - dt / 8);
    if (S.g < 1) S.saidJ = false;
  }
  S.juiced = Math.max(0, S.juiced - dt);
  if (S.mode === 'moon' || S.mode === 'run') {
    const dv = S.g * GEE * T * Math.cos(S.nose * DEG),
      was = S.v;
    S.v += dv;
    // the drive cuts itself when it has stopped you
    if (was !== 0 && Math.sign(was) !== Math.sign(S.v) && S.g > 0 && Math.abs(was) < 40) {
      S.v = 0;
      S.g = S.thr = 0;
      S.ev.push('cut');
    }
    S.s -= (S.v * T) / 1000;
    const a = Math.abs(S.s),
      need = (S.v * S.v) / (2 * 3 * GEE) / 1000,
      closing = S.v * S.s > 0;
    S.need = need;
    S.spare = closing && Math.abs(S.v) > 1 ? (((a - need) / Math.abs(S.v)) * 1000) / R.fast : null; // in your seconds
    if (S.mode === 'run' && S.spare !== null && Math.cos(S.nose * DEG) * Math.sign(S.s) > -0.5) {
      if (S.spare < 50) once(S, 'flip1');
      if (S.spare < 3) once(S, 'flip2');
    }
    if (S.s < -8) once(S, 'toofast');
    if (a < 5 && Math.abs(S.v) < 5 && S.mode === 'run') {
      S.mode = 'dock';
      S.at = S.time;
      S.thr = S.g = 0;
      S.want = 'ahead';
      S.s = 0.001;
      S.v = 0;
      S.port = { p: [34 * (S.rnd() < 0.5 ? -1 : 1), -20 + S.rnd() * 44, 640], v: [0, 0, 6] };
      S.ev.push('arrive', 'v:approach', 'v:d1', 'v:d2');
      // whatever was chasing you still is. Slowing down and lining up has used up most of its trip
      S.torps = S.torps.slice(0, 1);
      for (const t of S.torps) t.eta = Math.min(t.eta, 34);
      S.slug = null;
      S.sol = 0;
      S.hail = null;
      for (const c of S.ships) if (c.kind === 'patrol') c.a = 0;
    }
  }
  // heat and cold
  S.heat += ((S.reactor ? 1 : 0.04) - S.heat) * (1 - Math.exp(-dt / (S.reactor ? 4 : 3)));
  S.flash = Math.max(0, S.flash - dt * 0.2);
  const here = S.mode === 'dock' || S.mode === 'paid';
  S.temp += S.reactor ? (21 - S.temp) * (1 - Math.exp(-dt / 22)) + S.g * 0.1 * dt : -dt * (here ? 0.1 : 0.42);
  S.cell = clamp(S.cell + dt * (S.reactor ? 0.03 : -0.0035 - (S.guns ? 0.003 : 0)), 0, 1);
  if (S.temp < 0 && !S.reactor && !S.cold1) ((S.cold1 = true), S.ev.push('v:cold'));
  if (S.temp < -10 && !S.reactor && !S.cold2) ((S.cold2 = true), S.ev.push('v:freeze'));
  if (S.temp > 6) S.cold1 = S.cold2 = false;
  if (S.temp < R.cold) return end(S, 'sleep', 'You went to sleep in the cold.');
  // air
  if (S.holes.length) {
    S.air -= dt * 0.011 * S.holes.length;
    if (S.air < 0.4) once(S, 'air');
  } else S.air = Math.min(1, S.air + dt * 0.006);
  if (S.air < 0.12) return end(S, 'sleep', 'You ran out of air.');
  S.firing = Math.max(0, S.firing - dt);
  if (S.mode === 'moon' || S.mode === 'run') {
    let m = 0;
    for (const c of S.ships)
      if (c.kind === 'patrol') {
        patrol(S, c, dt);
        m = Math.max(m, c.a);
      } else ((c.b = bearing(S, c)), (c.r = range(S, c)));
    S.worst = m;
    if (S.slug) {
      S.slug.eta -= dt;
      if (S.slug.eta <= 0) {
        if (S.slug.miss) S.ev.push('whip');
        else {
          // straight in one side and out of the other
          S.hull -= 0.13;
          S.jolt = { at: S.time, n: 1 };
          S.ev.push('slug');
          boom(S, 2, 'slug');
          if (S.rnd() < 0.6) trip(S, 1);
        }
        S.slug = null;
      }
    }
    if (S.hull <= 0) return end(S, 'wreck', 'The hull gave way.');
  }
  for (const t of S.torps) torpedo(S, t, dt);
  S.torps = S.torps.filter((t) => !t.gone);
  if (S.hull <= 0) return end(S, 'wreck', 'The hull gave way.');
  listen(S, dt);
  if (S.mode === 'dock') dock(S, dt);
  if (S.mode === 'paid' && S.time - S.at > 15) {
    S.run++;
    begin(S);
    S.ev.push('newrun');
  }
}
function listen(S, dt) {
  const ok = works(S, 'dish') && S.mode !== 'paid',
    own = Math.min(1, S.g * 0.4);
  S.heard = [];
  if (ok) {
    for (const c of S.mode === 'dock' ? [] : S.ships) {
      const loud =
        c.kind === 'station'
          ? clamp(0.2 + 60 / Math.max(60, c.r), 0, 0.9)
          : c.kind === 'hauler'
            ? clamp(1.1 - c.r / 520, 0, 0.8)
            : clamp(1.15 - c.r / 430, 0, 0.9);
      const n = loud + (S.time - (c.swept ?? -99) < 0.5 ? 0.8 : 0) - own;
      if (n > 0.05) S.heard.push({ b: c.b, n: Math.min(1, n), kind: S.time - (c.swept ?? -99) < 0.5 ? 'radar' : c.kind, c });
    }
    for (const t of S.torps) S.heard.push({ b: t.b, n: clamp(1 - t.eta / 1900, 0.35, 1), kind: 'torpedo', c: t });
  }
  S.ear = null;
  for (const h of S.heard) {
    const off = Math.abs(turnTo(S.dish, h.b));
    if (off > 9) continue;
    if (!S.ear || off < S.ear.off) S.ear = { ...h, off };
  }
  const e = S.ear;
  if (e) {
    const c = e.c;
    // hold the dish on something and you work out what it is, and how far
    if (c.known < 1) {
      c.known = Math.min(1, c.known + (dt * (0.3 + e.n)) / 3.2);
      if (c.known >= 1) S.ev.push('known');
    }
    if (c.known > 0.5 && c.kind !== 'torpedo') {
      let line = null;
      if (c.kind === 'patrol') {
        if (c.cue) ((line = c.cue), (c.cue = null));
        else if (S.time - c.lineAt > 11) line = c.id + (c.state === 'hostile' ? null : c.a < 0.18 ? c.n % 2 : c.a < 0.45 ? 2 : 3);
        if (line && (line.endsWith('null') || (line === c.last && S.time - c.lineAt < 30))) line = null;
      } else if (c.kind === 'hauler' && S.time - c.lineAt > 14) line = ['f1', 'f0', 'f2'][c.n % 3];
      if (line) {
        S.ev.push('v:' + line);
        c.last = line;
        c.lineAt = S.time;
        c.n++;
      }
    }
  }
  if (S.time > S.waterAt) {
    S.waterAt = S.time + 0.22;
    S.water.unshift(ok ? { own, l: S.heard.map((h) => ({ b: wrap(h.b + (S.rnd() - 0.5) * 2.4), n: h.n, kind: h.kind })) } : null);
    if (S.water.length > 64) S.water.pop();
  }
}
// the last few hundred metres, in metres, by hand
function dock(S, dt) {
  const q = S.port,
    want = [S.push[0] * 3.2, S.push[1] * 3.2, S.thr * 14];
  for (const i of [0, 1, 2]) {
    const a = i < 2 ? 1.1 : 1.6;
    q.v[i] += clamp(want[i] - q.v[i], -a * dt, a * dt);
  }
  q.p[0] -= q.v[0] * dt;
  q.p[1] -= q.v[1] * dt;
  q.p[2] -= q.v[2] * dt;
  q.off = Math.hypot(q.p[0], q.p[1]);
  if (q.p[2] > 0) return;
  if (q.off < 1.6 && q.v[2] < 2.05) {
    const pay = Math.round((1000 * S.run * (0.5 + 0.5 * S.hull)) / 10) * 10;
    S.cash += pay;
    S.result = { pay, hull: S.hull, seen: S.ships.some((c) => c.state === 'hostile') || S.hull < 1 };
    S.mode = 'paid';
    S.at = S.time;
    S.thr = 0;
    S.holes = [];
    S.torps = [];
    S.ev.push('clamps', 'v:contact', S.hull < 0.7 ? 'v:d4' : 'v:d3');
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
export { create, act, tick, bright, range, bearing, threat, works, turnTo, wrap, clamp, R, GEE };
