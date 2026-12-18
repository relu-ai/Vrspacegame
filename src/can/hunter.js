// The hunters of TIN CAN. They have no window either. They know what they hear, what they feel, and what their ping brings back.
import { L3, dot3, sub, mad, mul, near, clear, dusty, aspect, burst, K } from '../sim.js';
import { FOE, carries } from '../enemy.js';
import { gun, fly, GUN } from '../guns.js';
const unit = (a) => mul(a, 1 / (L3(a) || 1)),
  clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const H = {
  sprint: 6.5, // speed on a dash, units per sim second. 3.9 km a real second
  push: 0.24, // how hard it can push. You can do four times better
  deaf: 0.4, // how much of its hearing is left while its own engine runs
  muffle: 0.6, // how much of a sound gets round a rock
  echo: 300, // its ping finds a ship side on from this far (75 km). Nose on, 60% of that
  clutter: 6, // closer than this to a rock (1.5 km) your echo is lost in the rock's, at anything over half the range
  ping: 30, // sim seconds between pings while it hunts
  forget: 0.011, // how fast it loses the thread, a sim second
  sure: 0.74, // how sure it has to be to fire
  hold: 7, // and for how long
  reload: 42, // sim seconds between torpedoes, for all of them together
  arm: 80, // no torpedoes closer than this
  guns: 115, // inside this, and nearly certain, it opens up with its guns
};
const FISH = {
  speed: 11, // flat out
  push: 0.5, // it turns by pushing too, so a hard burn sideways can make it miss
  cone: -0.1, // it feels nothing behind it
  sink: 400, // a full heat sink draws it from this far
  fuse: 5,
  life: 75,
};
K.fire = 8;
GUN.range = H.guns + 20;
function arrive(S, post) {
  const { w, rnd: r } = S;
  let p;
  for (let i = 0; i < 60; i++) {
    const a = r() * 6.283,
      d = 60 + r() * 70;
    p = [post[0] + Math.cos(a) * d, post[1] + (r() - 0.5) * 40, post[2] + Math.sin(a) * d];
    if (L3(sub(p, w.s.p)) > 170 && near(w, p, 1).every((k) => L3(sub(k.p, p)) > k.r + 7)) break;
  }
  const u = unit([r() - 0.5, 0, r() - 0.5]),
    e = {
      p,
      v: mul(u, 2),
      nose: u,
      up: [0, 1, 0],
      log: {},
      post: [...post],
      fix: 0,
      est: { p: [...post], v: [0, 0, 0] },
      err: [r() - 0.5, (r() - 0.5) * 0.4, r() - 0.5],
      mood: 'patrol',
      dash: r() < 0.5,
      until: w.time + 8 + r() * 15,
      goal: [...post],
      pinged: -1e9,
      sig: 0,
      R: 1e9,
      open: false,
      aiming: 0,
      turn: (r() * 4) | 0,
      born: w.time,
    };
  w.foes.push(e);
  return e;
}
// something told it where you are. How sure it is decides how far out its idea of the place is
function learn(S, e, fix, at = S.w.s.p, v = S.w.s.v) {
  const { w, rnd: r } = S,
    R = L3(sub(at, e.p));
  if (w.time - (e.told2 ?? -99) > 40) e.err = [r() - 0.5, (r() - 0.5) * 0.4, r() - 0.5];
  e.told2 = w.time;
  e.fix = clamp(Math.max(e.fix, fix), 0, 1);
  e.est = { p: mad(at, e.err, R * 0.8 * (1 - e.fix)), v: mul(v, e.fix) };
}
function sense(S, e, h) {
  const { w } = S,
    s = w.s,
    d = sub(s.p, e.p),
    R = (e.R = L3(d) || 1),
    u = mul(d, 1 / R);
  e.turn = (e.turn + 1) % 4;
  if (!e.turn) e.open = clear(w, e.p, s.p) && !dusty(w, e.p, s.p);
  e.hears = e.felt = false;
  if (e.dazed > w.time) {
    e.fix = Math.max(0, e.fix - h * H.forget * 2);
    return;
  }
  const ear = e.dash ? H.deaf : 1,
    nr = carries(Math.min(1, Math.max(s.sig || 0, s.retro || 0))) * (e.open ? 1 : H.muffle) * aspect(s, mul(u, -1)) * ear,
    hr = e.open ? S.seen : 0,
    you = Math.max(nr > 1 ? 1 - R / nr : -1, hr > 1 ? 1 - R / hr : -1);
  // a heat sink is a hot, hissing thing, and it may look more like you than you do
  const L = S.lure,
    far = L ? (120 + 420 * L.hot) * clamp((L.until - w.time) / 20, 0, 1) : 0,
    LR = L ? L3(sub(L.p, e.p)) : 1e9,
    bait = far > 1 && LR < far && clear(w, e.p, L.p) ? (1 - LR / far) * 1.15 : -1;
  e.hears = R < nr;
  e.felt = R < hr;
  if (bait > 0 && bait > you) {
    e.fix = Math.max(e.fix, 0.45);
    e.est = { p: [...L.p], v: [...L.v] };
    e.told2 = w.time;
  } else if (you > 0) {
    const best = 0.25 + 0.75 * you;
    if (e.fix < best) learn(S, e, Math.min(best, e.fix + h * (0.025 + 0.16 * you)));
    else if (w.time - (e.told2 ?? -99) > 1) learn(S, e, e.fix);
  } else e.fix = Math.max(0, e.fix - h * H.forget);
  // your own ping reaches it in its own time
  if (S.pingW !== undefined && e.heardPing !== S.pingW && w.time - S.pingW > L3(sub(S.pingFrom, e.p)) / FOE.wave) {
    e.heardPing = S.pingW;
    const D = L3(sub(S.pingFrom, e.p));
    if (D < 560) learn(S, e, 0.2 + 0.55 * (1 - D / 560), S.pingFrom, [0, 0, 0]);
  }
  // and so does a knock
  const c = w.clang;
  if (c && e.heardKnock !== c.at) {
    e.heardKnock = c.at;
    if (R < 600 * c.loud * ear) learn(S, e, 0.5 * (1 - R / (600 * c.loud * ear)) + 0.15);
  }
  // its ping: out, off you, and back
  const q = e.wave;
  if (q && w.time - q.at > L3(sub(s.p, q.p)) / FOE.wave) {
    e.wave = null;
    const D = L3(sub(s.p, q.p));
    if (D < 520 && clear(w, q.p, s.p) && !dusty(w, q.p, s.p)) {
      w.ev.push('washed');
      const side = Math.sqrt(Math.max(0, 1 - dot3(s.nose ?? [0, 0, -1], mul(sub(s.p, q.p), 1 / D)) ** 2)),
        by = near(w, s.p, 1).some((k) => L3(sub(k.p, s.p)) - k.r < H.clutter),
        reach = H.echo * (0.6 + 0.4 * side) * (by ? 0.5 : 1);
      if (D < reach) {
        S.echoAt = S.time;
        w.ev.push('echo');
        learn(S, e, 0.55 + 0.42 * (1 - D / reach));
      }
    }
  }
  if (R < 13 && e.open) learn(S, e, 1);
}
function steer(w, e, want, h) {
  // rocks: it knows where they are, and leans away in good time
  const V = L3(e.v);
  if (V > 0.4) {
    const u = mul(e.v, 1 / V);
    for (const k of near(w, e.p, 1, e)) {
      const d = sub(k.p, e.p),
        al = dot3(d, u);
      if (al < -2 || al - k.r > V * 11) continue;
      const q = mad(d, u, -al),
        D = L3(q);
      if (D < k.r + 6) want = mad(want ?? e.v, D > 0.3 ? mul(q, -1 / D) : [0, 1, 0], 4);
    }
  }
  const dv = want ? sub(want, e.v) : [0, 0, 0],
    D = L3(dv),
    a = D > 0.1 ? Math.min(H.push, D) : 0;
  e.a = D > 0.1 ? mul(dv, a / D) : [0, 0, 0];
  e.v = mad(e.v, e.a, h);
  e.p = mad(e.p, e.v, h);
  for (const k of near(w, e.p, 1, e)) {
    const d = sub(e.p, k.p),
      D = L3(d) || 1;
    if (D < k.r + 2.6) {
      e.p = mad(k.p, d, (k.r + 2.6) / D);
      const n = mul(d, 1 / D),
        c = dot3(e.v, n);
      if (c < 0) e.v = mad(e.v, n, -c);
    }
  }
  if (D > 0.5) e.nose = unit(mad(e.nose, sub(mul(dv, 1 / D), e.nose), 1 - Math.exp(-h * 0.35)));
}
function decide(S, e, h) {
  const { w, rnd: r } = S;
  e.est.p = mad(e.est.p, e.est.v, h);
  const toEst = sub(e.est.p, e.p),
    D = L3(toEst);
  if (e.mood === 'patrol' && e.fix > 0.3) {
    e.mood = 'hunt';
    e.dash = true;
    e.until = w.time + 9 + r() * 5;
  } else if (e.mood === 'hunt' && e.fix < 0.06) {
    e.mood = 'patrol';
    e.until = 0;
  }
  if (w.time > e.until) {
    // a dash, then a long quiet drift to listen. The drift is the dangerous part
    e.dash = !e.dash;
    const hunt = e.mood === 'hunt';
    e.until = w.time + (e.dash ? (hunt ? 11 : 15) : hunt ? 12 : 24) * (0.8 + 0.5 * r());
    if (e.dash) {
      if (hunt && D < 45 && e.fix < 0.7) e.est.p = mad(e.est.p, unit([r() - 0.5, (r() - 0.5) * 0.4, r() - 0.5]), 70);
      if (!hunt) {
        const a = r() * 6.283,
          q = 50 + r() * 110;
        e.goal = [e.post[0] + Math.cos(a) * q, e.post[1] + (r() - 0.5) * 50, e.post[2] + Math.sin(a) * q];
      }
    } else if (hunt && e.fix < 0.85 && w.time - e.pinged > H.ping && !(e.dazed > w.time)) {
      // stopped, and still not sure: it asks out loud
      e.pinged = w.time;
      e.wave = { p: [...e.p], at: w.time };
      w.ev.push('foeping');
    }
  }
  const close = e.mood === 'hunt' && e.fix > 0.75 && D < 60;
  if (e.dash && !(e.dazed > w.time)) {
    const to = e.mood === 'hunt' ? toEst : sub(e.goal, e.p);
    steer(w, e, close ? e.est.v : mul(unit(to), Math.min(H.sprint, 0.6 + L3(to) * 0.12)), h);
  } else steer(w, e, L3(e.v) > 4.5 ? mul(e.v, 4 / L3(e.v)) : null, h);
  const loud = e.dash ? 0.35 + 0.5 * Math.min(1, L3(e.a) / H.push) : 0.02;
  e.sig += (loud - e.sig) * (1 - Math.exp(-h / 1.5));
  // torpedoes
  const ok =
    e.fix > H.sure &&
    w.time - (e.told2 ?? -99) < 4 &&
    D > H.arm &&
    D < 340 &&
    !w.fish.length &&
    w.time > w.reload &&
    !(e.dazed > w.time) &&
    clear(w, e.p, e.est.p);
  e.aiming = ok ? e.aiming + h : Math.max(0, e.aiming - h * 0.6);
  if (e.aiming > H.hold) {
    const n = unit(toEst);
    e.aiming = 0;
    w.reload = w.time + H.reload * (0.8 + 0.4 * r());
    w.fish.push({ p: mad(e.p, n, 4), v: mad(e.v, n, 4), n, by: e, state: 'live', at: w.time, to: [...e.est.p], min: 1e9 });
    w.ev.push('launch');
  }
  e.sees = e.open && e.fix > 0.82 && e.R < H.guns && w.time - (e.told2 ?? -99) < 2 && !(e.dazed > w.time);
  gun(w, e, h);
}
// a torpedo goes for whatever is loudest and hottest in front of it. Nobody steers it once it is gone
function swim(S, t, h) {
  const { w } = S,
    s = w.s,
    d = sub(s.p, t.p),
    R = L3(d) || 1,
    open = clear(w, t.p, s.p),
    front = dot3(d, t.n) / R > FISH.cone,
    nr = carries(Math.min(1, s.sig || 0)),
    hr = S.seen * 1.3,
    L = S.lure,
    Ld = L && sub(L.p, t.p),
    LR = L ? L3(Ld) || 1 : 1e9,
    you = front && open ? Math.max(R < 16 ? 1 : -1, nr > 1 ? 1 - R / nr : -1, hr > 1 ? 1 - R / hr : -1) : -1,
    far = L ? FISH.sink * L.hot : 0,
    bait = L && far > 1 && dot3(Ld, t.n) / LR > FISH.cone && clear(w, t.p, L.p) ? (1 - LR / far) * 1.25 : -1;
  t.on = you > 0 && you >= bait ? 'you' : bait > 0 ? 'sink' : null;
  const T = t.on === 'you' ? s : t.on === 'sink' ? L : null;
  if (T) t.to = mad(T.p, sub(T.v, [0, 0, 0]), Math.min(8, L3(sub(T.p, t.p)) / Math.max(4, L3(t.v))));
  const u = sub(t.to, t.p),
    D = L3(u) || 1;
  if (!T && D < 14) t.lost = true; // nothing here. It runs straight on until it runs down
  const dv = t.lost && !T ? mul(t.n, 0.1) : sub(mul(u, FISH.speed / D), t.v),
    V = L3(dv) || 1;
  if (T) t.lost = false;
  t.v = mad(t.v, dv, Math.min(1, (FISH.push * h) / V));
  t.p = mad(t.p, t.v, h);
  if (L3(t.v) > 0.5) t.n = unit(t.v);
  const pop = (k) => {
    t.state = 'spent';
    w.t = { p: [...t.p], v: [0, 0, 0], a: [0, 0, 0], state: 'gone' };
    burst(w, k);
  };
  const now = T ? L3(sub(T.p, t.p)) : 1e9;
  if (now < FISH.fuse || (t.min < 13 && now > t.min + 0.5)) {
    if (t.on === 'sink') S.lure = null;
    return pop();
  }
  t.min = T ? Math.min(t.min, now) : 1e9;
  for (const k of near(w, t.p, 1)) if (L3(sub(k.p, t.p)) < k.r + 0.8) return pop(k);
  if (w.time - t.at > FISH.life || (t.lost && w.time - t.at > 45)) t.state = 'spent';
}
function think(S, h) {
  const { w } = S;
  if (w.over) return;
  for (const e of w.foes) {
    sense(S, e, h);
    decide(S, e, h);
    // what one is sure of, the others hear about
    if (e.fix > 0.6 && w.time - (e.radio ?? -99) > 12 && !e.told) {
      e.radio = w.time;
      for (const o of w.foes)
        if (o !== e && o.fix < 0.4 && L3(sub(o.p, e.p)) < 700) {
          o.fix = 0.4;
          o.est = { p: mad(e.est.p, o.err, 60), v: [...e.est.v] };
          o.told2 = w.time;
        }
    }
  }
  for (const t of w.fish) swim(S, t, h);
  w.fish = w.fish.filter((t) => t.state === 'live');
  fly(w, h);
}
export { arrive, learn, think, H as HUNT, FISH };
