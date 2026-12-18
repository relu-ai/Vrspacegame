// You ping once and hide. Does it find you, and how long does it take?
import { S, E, rnd, med, scene, tick } from './lib.mjs';
for (const km of [30, 60])
  for (const way of ['stays put in the open', 'stays behind a rock', 'creeps away cold']) {
    const T = [];
    let N = 16,
      flank = 0,
      back = 0;
    for (let i = 0; i < N; i++) {
      const { w, e } = scene(km * 4, false);
      if (way.includes('rock')) {
        const k = S.near(w, w.s.p, 2).filter((k) => k.r > 5)[0];
        if (k) w.s.p = S.mad(k.p, S.mul(S.sub(k.p, e.p), 1 / S.L3(S.sub(k.p, e.p))), k.r + 3);
      }
      const dir = rnd(),
        t0 = w.time;
      w.pulsed = w.time;
      let t = null;
      while (w.time - t0 < 430) {
        tick(w, 0.05, dir, way.includes('creeps') && w.time - t0 < 9 ? 0.5 : 0);
        w.over = null;
        w.hull = 1;
        if (!w.foe) break;
        if (w.foe.lock) {
          t = (w.time - t0) / 3.6;
          break;
        }
      }
      if (t !== null) T.push(t);
      flank += e.log.flank || 0;
      back += e.log.patrol || 0;
    }
    console.log(
      `pinged ${km} km away, ${way}`.padEnd(48),
      `found ${((100 * T.length) / N).toFixed(0)}%`.padEnd(12),
      `after ${med(T).toFixed(0)} s, new angles tried ${(flank / N).toFixed(1)}`,
    );
  }
// and with no clue at all
let n = 0;
for (let i = 0; i < 24; i++) {
  const { w } = scene(340, false);
  while (w.time < 860 && w.foe !== undefined) {
    tick(w, 0.06);
    if (!w.foe) break;
    if (w.foe.state === 'seek') {
      n++;
      break;
    }
  }
}
console.log(`silent and drifting from the start: hunted in ${n} of 24 games of four minutes`);
