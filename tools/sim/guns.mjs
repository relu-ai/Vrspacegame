// How deadly are the guns? One hunter that has just found you, at a set range, and different ways of flying.
import { S, rnd, med, scene, tick } from './lib.mjs';
const ways = {
  'sits still': () => [null, 0],
  'runs straight, full': (t, m) => [m.away, 1],
  'weaves, 70%': (t, m) => ((m.until ?? 0) < t && ((m.until = t + 3), (m.dir = rnd())), [m.dir, 0.7]),
  'weaves, full': (t, m) => ((m.until ?? 0) < t && ((m.until = t + 3), (m.dir = rnd())), [m.dir, 1]),
};
for (const D of [12, 40, 80, 120, 160])
  for (const [n, f] of Object.entries(ways)) {
    const T = [];
    let dead = 0,
      hits = 0,
      nukes = 0,
      N = 24;
    for (let i = 0; i < N; i++) {
      const { w, e } = scene(D),
        m = { away: S.mul(S.sub(w.s.p, e.p), 1 / D) },
        t0 = w.time;
      w.s.v = S.mul(rnd(), 2);
      // it has already found you
      w.want = 1;
      Object.assign(e, { light: true, warm: 9, state: 'seek', heardAt: w.time, fix: 1, lock: true, lostAt: w.time });
      e.look = S.mul(m.away, 1);
      while (w.time - t0 < 60 && !w.over) tick(w, 0.04, ...f(w.time, m));
      if (w.over) (dead++, T.push((w.time - t0) / 3.6));
      hits += w.gunHits || 0;
      nukes += w.clouds?.length || 0;
    }
    console.log(
      `${(D / 4).toFixed(0)} km`.padEnd(6),
      n.padEnd(21),
      `dead within 17 s: ${((100 * dead) / N).toFixed(0)}%`.padEnd(26),
      `typically after ${med(T).toFixed(1)} s, gun hits ${(hits / N).toFixed(0)}, nukes ${(nukes / N).toFixed(1)}`,
    );
  }
