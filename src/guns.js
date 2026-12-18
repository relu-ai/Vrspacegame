// The hunter's point defence guns. Every round is a real object with its own speed: it can miss, it can be dodged,
// and rocks stop it. They only know what the hunter knows about where you are.
import { L3, dot3, sub, mad, mul, push, ray, hurt } from './sim.js';
const unit = (a) => mul(a, 1 / (L3(a) || 1)),
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const GUN = {
  range: 290, // opens up inside this (72 km). Torpedoes start at 42 km, so there is no distance where it just waits
  speed: 44, // how fast a round flies, so from 40 km you have a second to not be there, and from 70 km nearly two
  rate: 20, // rounds per sim second, about 70 in a real one
  wind: 1.3, // the barrels spin up first. You hear it
  burst: 5, // longest burst
  rest: 2.4, // then they cool
  spread: 0.011, // how far rounds scatter once a burst has settled, radians
  sure: 110, // the guns are at their best inside this (27 km). Beyond it they scatter more and more
  loose: 110, // twice the scatter this much further out, three times at twice that, and so on
  walk: 3, // a burst starts this many times wider and walks in on you over its first half second or so
  slew: 0.9, // fastest the barrels swing, radians per sim second
  lag: 0.7, // how long it takes them to notice that you have changed course
  blind: 2.2, // keeps firing this long at where it lost you, so the rock you ducked behind gets hammered
  size: 0.6, // how near a round has to pass to hit you
  hit: 0.03, // damage: about 33 hits kill
  life: 16, // nothing slows a round in a vacuum. It flies on until it hits something, or for this long (175 km)
};
function gun(w, e, dt) {
  const G = GUN,
    s = w.s;
  if (e.sees) {
    // it leads you by the speed it thinks you have, which is always a little out of date
    e.gv = e.gv && w.time - e.gAt < 1 ? mad(e.gv, sub(s.v, e.gv), 1 - Math.exp(-dt / G.lag)) : [...s.v];
    // and by how you are speeding up, so running in a straight line is no defence. Changing your mind is
    const acc = e.gunV && w.time - e.gAt < 0.2 ? mul(sub(s.v, e.gunV), 1 / Math.max(dt, w.time - e.gAt)) : [0, 0, 0];
    e.gunA = mad(e.gunA ?? [0, 0, 0], sub(acc, e.gunA ?? [0, 0, 0]), 1 - Math.exp(-dt / G.lag));
    e.gunV = [...s.v];
    e.gp = [...s.p];
    e.gAt = w.time;
  }
  const since = w.time - (e.gAt ?? -1e9),
    near = e.gp && L3(sub(e.gp, e.p)) < G.range;
  e.hot = Math.max(0, (e.hot || 0) - dt);
  const want = near && since < G.blind && !w.over && !(e.hot > 0);
  if (!want) {
    e.wind = Math.max(0, (e.wind || 0) - dt);
    if (e.firing) {
      e.firing = false;
      e.hot = G.rest * Math.min(1, 0.35 + e.spent / G.burst);
    }
    return;
  }
  const rv = sub(since > 0 ? [0, 0, 0] : e.gv, e.v),
    r = sub(e.gp, e.p);
  const ga = since > 0 ? [0, 0, 0] : (e.gunA ?? [0, 0, 0]),
    then = (t) => mad(mad(r, rv, t), ga, 0.5 * t * t);
  let t = L3(r) / G.speed;
  for (let i = 0; i < 3; i++) t = L3(then(t)) / G.speed;
  const aim = unit(then(t)),
    at = (e.gdir ??= e.wind > 0 ? e.gdir : aim),
    g = Math.acos(Math.max(-1, Math.min(1, dot3(at, aim))));
  e.gdir = g < G.slew * dt || g < 1e-4 ? aim : unit(mad(at, sub(aim, at), (G.slew * dt) / g));
  if (!(e.wind >= G.wind)) {
    if (!(e.wind > 0)) {
      w.ev.push('spin');
      e.spent = 0;
      e.due = 0;
      e.gdir = aim;
    }
    e.wind = (e.wind || 0) + dt;
    return;
  }
  e.firing = true;
  e.spent += dt;
  if (e.spent > G.burst) {
    e.firing = false;
    e.wind = 0;
    e.hot = G.rest;
    return;
  }
  e.due += G.rate * dt;
  const up = e.up ?? [0, 1, 0],
    side = cross(e.nose, up),
    wide = G.spread * (1 + Math.max(0, L3(r) - G.sure) / G.loose),
    mark = mad(e.p, e.gdir, Math.max(4, L3(then(t)))); // both mounts cross at your distance
  for (; e.due >= 1; e.due--) {
    e.shot = (e.shot || 0) + 1;
    // two mounts, one at each end, taking turns
    const m = e.shot % 2 ? 1 : -1,
      from = mad(mad(e.p, e.nose, m * 2.6), mad(mul(up, 1), side, m * 0.4), 1.1),
      to = unit(sub(mark, from)),
      a = w.rnd() * 6.283,
      k = wide * (1 + (G.walk - 1) * Math.exp(-e.spent / 1.3)) * Math.sqrt(w.rnd()),
      x = unit(cross(to, Math.abs(to[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])),
      y = cross(to, x),
      d = unit(mad(mad(to, x, Math.cos(a) * k), y, Math.sin(a) * k)),
      v = mad(e.v, d, G.speed),
      V = L3(v),
      n = mul(v, 1 / V),
      far = ray(w, from, n, V * G.life, w.loose || [], false);
    (w.rounds ??= []).push({ p: from, v, die: w.time + far / V, rock: far < V * G.life - 0.01, by: e });
  }
  e.log.rounds = (e.log.rounds || 0) + 1;
}
// every round in flight
function fly(w, dt) {
  const A = w.rounds;
  if (!A?.length) return;
  const s = w.s;
  w.rounds = A.filter((b) => {
    const o = sub(b.p, s.p);
    push(b.p, b.v, dt);
    const e = mul(sub(b.v, s.v), dt),
      L = dot3(e, e) || 1e-9,
      f = Math.max(0, Math.min(1, -dot3(o, e) / L)),
      miss = L3(mad(o, e, f));
    if (!w.over && miss < GUN.size) {
      w.gunHits = (w.gunHits || 0) + 1;
      hurt(w, GUN.hit, mul(unit(b.v), -1), 'gun');
      push(s.v, unit(b.v), 0.12);
      return false;
    }
    if (!w.over && miss < 3 && !b.zip) {
      b.zip = true;
      w.ev.push('zip');
    }
    if (w.time < b.die) return true;
    if (b.rock) (w.chips ??= []).push({ p: mad(b.p, b.v, b.die - w.time), n: mul(unit(b.v), -1), t: w.time });
    return false;
  });
  if (w.chips?.length > 60) w.chips.splice(0, w.chips.length - 60);
}
export { gun, fly, GUN };
