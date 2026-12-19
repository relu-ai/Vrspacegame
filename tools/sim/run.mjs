// Flies DARK RUN blind, in a few different styles, to see whether stealth pays and how people die.
const C = await import('../../src/run/sim.js');
const N = +process.argv[2] || 20;
const styles = {
  careful: { g: 0.33, dark: true, fight: true },
  'cold but slow hands': { g: 0.33, dark: true, fight: true, slow: 3 },
  'reactor always on': { g: 0.33, dark: false, fight: true },
  'on, and never fights': { g: 0.33, dark: false, fight: false },
  'everything at 3 g': { g: 0.5, dark: false, fight: true, v: 70 },
};
for (const [name, o] of Object.entries(styles))
  for (const run of [1, 3]) {
    const A = { home: 0, torps: 0, hits: 0, slugs: 0, kills: 0, fooled: 0, hostile: 0, hails: 0, lost: 0 },
      T = [],
      why = {};
    for (let i = 0; i < N; i++) {
      const S = C.create();
      if (run > 1) {
        S.run = run - 1;
        S.mode = 'paid';
        S.at = -99;
      }
      let t = 0,
        next = 0;
      const go = run;
      while (t < 1200 && S.mode !== 'dead' && !(S.mode === 'paid' && S.run === go)) {
        C.tick(S, 1 / 30);
        t += 1 / 30;
        for (const e of S.ev.splice(0)) {
          if (e === 'launch') A.torps++;
          if (e === 'hit') A.hits++;
          if (e === 'slug') A.slugs++;
          if (e === 'kill') A.kills++;
          if (e === 'v:fooled') A.fooled++;
          if (e === 'v:hostile') A.hostile++;
          if (/^v:[abc]h$/.test(e)) A.hails++;
          if (e === 'v:lost') A.lost++;
        }
        if (t < next) continue;
        next = t + 0.4 * (o.slow || 1);
        const act = (n, v) => C.act(S, n, v);
        for (const k in S.trip) if (S.trip[k]) act('reset', k);
        if (S.holes.length) act('patch', { i: S.holes[0].i, dt: 0.4 });
        if (S.hail) act('papers');
        if (S.mode === 'dock' && S.torps[0] && o.fight) {
          if (!S.guns) act('guns', true);
          act('dish', S.torps[0].b);
        }
        if (S.mode === 'dock') {
          const q = S.port,
            c = C.clamp;
          act('push', [c(q.p[0] / 12, -1, 1), c(q.p[1] / 12, -1, 1)]);
          act('drive', q.p[2] < 60 ? (q.off < 1.2 ? 0.11 : q.p[2] < 12 ? 0 : 0.1) : 0.7);
          continue;
        }
        const V = o.v || 46,
          need = (S.v * S.v) / (2 * 3 * C.GEE) / 1000;
        if (!S.braking && S.s < need + S.v * 0.45 + 6) S.braking = true;
        const tp = S.torps[0];
        // too close to finish the burn: turn the guns on it, then burn harder
        const fight = tp && o.fight && Math.abs(C.turnTo(S.nose, tp.b)) > 120 && tp.eta < 120;
        if (S.braking && fight) (act('drive', 0), act('face'));
        else if (S.braking && !(tp && tp.eta < 120 && S.want === 'face')) {
          act('back');
          if (need > S.s - 1 && S.juice && !S.juiced && S.v > 5) act('juice');
          if (!S.reactor) act('reactor', true);
          if (Math.abs(C.turnTo(S.nose, 180)) < 15)
            act('drive', S.v > 2 ? C.clamp((need / Math.max(0.5, S.s - 1.5)) * 0.5, 0.1, S.juiced ? 1 : 0.5) : 0);
          if (S.v <= 2 && S.s > 4) ((S.braking = false), (S.creep = true));
        } else if (S.mode === 'moon' || S.creep) (act('drive', S.v < (S.creep ? 6 : V) ? o.g : 0), act('ahead'));
        else act('drive', 0);
        const near = Math.min(...S.ships.filter((c) => c.kind === 'patrol').map((c) => C.range(S, c)));
        if (!S.braking && S.mode === 'run') {
          if (o.dark) {
            if (S.reactor && near < 215 && S.temp > 12) act('reactor', false);
            if (!S.reactor && (S.temp < -11 || near > 230)) act('reactor', true);
          }
          if (o.dark && near < 230) act('face');
        }
        if (tp && o.fight) {
          if (!S.guns) act('guns', true);
          act('dish', tp.b);
          if (!S.braking) act('face');
          if (tp.eta < 40 && S.flares && S.track < 0.4) act('flare');
        } else if (S.guns) act('guns', false);
        if (o.fight && S.sol > 0.6) (act('push', [1, 0]), act('push', [0, 0]));
      }
      if (S.mode === 'paid') (A.home++, T.push(t / 60));
      else
        why[S.cause || 'stuck ' + S.mode + ' ' + S.s.toFixed(0) + ' v' + S.v.toFixed(0)] =
          (why[S.cause || 'stuck ' + S.mode + ' ' + S.s.toFixed(0)] || 0) + 1;
    }
    T.sort((a, b) => a - b);
    console.log(
      name.padEnd(22),
      'run',
      run,
      `home ${A.home}/${N} in ${T[T.length >> 1]?.toFixed(1)} min`,
      JSON.stringify(A),
      JSON.stringify(why),
    );
  }
