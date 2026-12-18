// A hunter has just found you from a given distance. What can you do about it, starting 0.7 real seconds later?
import { S, E, rnd, med, scene, tick } from './lib.mjs';
const unit = (a) => S.mul(a, 1 / (S.L3(a) || 1)),
  N = +process.argv[2] || 40;
const plans = {
  'sit still': () => [null, 0, 0],
  'burn across': (w, e, m) => [(m.u ??= side(w, e)), 1, 0],
  'run for a rock': (w, e, m) => cover(w, e, m, false),
  'rock, then slip away': (w, e, m) => cover(w, e, m, true),
};
function side(w, e) {
  const u = unit(S.sub(e.p, w.s.p)),
    a = rnd();
  return unit(S.mad(a, u, -S.dot3(a, u)));
}
function cover(w, e, m, slip) {
  if (!m.q || (slip && !e.open && w.time > m.next)) {
    let b = null;
    for (const k of S.near(w, w.s.p, 3)) {
      if (k.r < 3 || k === m.k) continue;
      const q = S.mad(k.p, unit(S.sub(k.p, e.p)), k.r + 4),
        d = S.L3(S.sub(q, w.s.p));
      if ((!b || d < b.d) && S.clear(w, w.s.p, q)) b = { q, d, k };
    }
    if (b) Object.assign(m, b);
    m.next = w.time + 14;
  }
  if (!m.q) return [side(w, e), 1, 0];
  const r = S.sub(m.q, w.s.p),
    D = S.L3(r),
    dv = S.sub(S.mul(r, Math.min(16, 0.5 + Math.sqrt(1.4 * D)) / (D || 1)), w.s.v),
    l = S.L3(dv);
  return l < 0.7 ? [null, 0, 1] : [unit(dv), Math.min(1, l * 0.4), 0];
}
for (const D of [110, 180, 240, 320])
  for (const [name, f] of Object.entries(plans)) {
    let dead = 0,
      fired = 0;
    const T = [];
    for (let i = 0; i < N; i++) {
      const { w, e } = scene(D);
      w.want = 1;
      const t0 = w.time,
        m = {};
      e.light = e.beamOn = true;
      e.warm = 9;
      e.state = 'seek';
      e.est = { p: [...w.s.p], v: [0, 0, 0] };
      e.look = unit(S.sub(w.s.p, e.p));
      while (w.time - t0 < 3.6 * 25 && !w.over) tick(w, 0.05, ...(w.time - t0 > 2.5 ? f(w, e, m) : [null, 0, 0]));
      fired += (e.log.fire || 0) + (e.log.flush || 0);
      if (w.over) {
        dead++;
        T.push((w.time - t0) / 3.6);
      }
    }
    console.log(
      `${String(D / 4).padStart(4)} km  ${name.padEnd(21)} dead within 25 s: ${((100 * dead) / N).toFixed(0).padStart(3)}%  after ${med(T).toFixed(1)} s, ${(fired / N).toFixed(1)} torpedoes fired`,
    );
  }
