// Lets a few kinds of explorer loose in DRIFT, to see whether the hunt holds together.
const C = await import('../../src/drift/world.js');
const N = +process.argv[2] || 8,
  MIN = +process.argv[3] || 20;
const styles = {
  'careful explorer': { dark: true, g: 0.25 },
  'loud explorer': { dark: false, g: 0.75 },
  'never fights': { dark: true, g: 0.25, meek: true },
};
for (const [name, o] of Object.entries(styles)) {
  const A = { surveys: 0, finds: 0, torps: 0, hits: 0, kills: 0, slugs: 0, docks: 0, hunterKills: 0, seenMin: 0 },
    why = {};
  for (let i = 0; i < N; i++) {
    const S = C.create();
    S.kept = C.save(S);
    let t = 0,
      next = 0;
    while (t < MIN * 60 && S.mode !== 'dead') {
      C.tick(S, 1 / 30);
      t += 1 / 30;
      if (S.h?.sees) A.seenMin += 1 / 30 / 60;
      for (const e of S.ev.splice(0)) {
        if (e === 'v:survey') A.surveys++;
        if (e === 'v:found') A.finds++;
        if (e === 'launch') A.torps++;
        if (e === 'hit') A.hits++;
        if (e === 'kill') A.kills++;
        if (e === 'slug') A.slugs++;
        if (e === 'clamps') A.docks++;
        if (e === 'v:dead-hunter') A.hunterKills++;
      }
      if (t < next) continue;
      next = t + 0.4;
      const act = (n, v) => C.act(S, n, v);
      for (const k in S.trip) if (S.trip[k]) act('reset', k);
      if (S.holes.length) act('patch', { i: S.holes[0].i, dt: 0.4 });
      if (S.mode === 'port') {
        act('clamps');
        continue;
      }
      if (S.mode === 'dock') {
        const q = S.berth,
          c = C.clamp;
        act('push', [c(q.p[0] / 12, -1, 1), c(q.p[1] / 12, -1, 1)]);
        act('drive', q.p[2] < 60 ? (q.off < 1.3 ? 0.11 : q.p[2] < 12 ? 0 : 0.1) : 0.7);
        continue;
      }
      const tp = S.torps[0];
      if (tp && !o.meek) {
        act('guns', true);
        act('dish', tp.b);
        if (tp.eta < 100) (act('drive', 0), act('face'));
        if (tp.eta < 40 && S.flares && !S.reactor) act('flare');
        continue;
      } else if (S.guns) act('guns', false);
      if (S.sol > 0.6) (act('push', [1, 0]), act('push', [0, 0]));
      if (!o.meek && S.lock?.on && S.lock.c === S.h && S.tubes && C.range(S, S.h) < 12000)
        (act('dish', C.bearing(S, S.h)), act('torpedo'));
      if (S.mode === 'orbit') {
        if (!S.log[S.held.id]) {
          act('dish', C.bearing(S, S.held));
          C.tick(S, 0);
          continue;
        }
        // listen round for a beat, then pick the nearest thing not yet logged
        const opts = C.list(S).filter(
          (b) => !S.log[b.id] && b.id !== 'sun' && (b.kind === 'body' || b.known) && (!S.hull || S.hull > 0.5 || b.station),
        );
        const hurt = S.hull < 0.6 ? C.bodies(S).filter((b) => b.station) : null,
          pool = hurt ?? opts;
        pool.sort((a, b) => C.range(S, a) - C.range(S, b));
        act('target', pool[0]);
        act('go');
        act('dish', S.dish + 40);
      }
      if (S.mode !== 'fly' && S.mode !== 'orbit') continue;
      if (S.want !== 'go' && S.target) act('go');
      const cool = !S.braking && o.dark && S.h?.seen && S.out - S.h.seen.at < 86400 && C.range(S, S.h) < 80000;
      act('drive', (S.need ?? 0) > 1 && Math.abs(S.spin) < 10 && !cool ? (S.braking ? Math.min(1, o.g * 1.3) : o.g) : 0);
      if (o.dark) {
        if (cool && S.reactor && S.temp > 8) act('reactor', false);
        if (!S.reactor && (S.temp < -11 || !cool)) act('reactor', true);
      }
      // sweep slowly. Stop on anything that sticks out, and stay until it locks or fades
      if (!tp && !(S.lock && !S.lock.on && S.lock.snr > 0.8)) act('dish', S.dish + 6);
    }
    const w = S.mode === 'dead' ? S.cause : 'alive';
    why[w] = (why[w] || 0) + 1;
  }
  for (const k in A) A[k] = +A[k].toFixed(1);
  console.log(name.padEnd(17), JSON.stringify(A), JSON.stringify(why));
}
