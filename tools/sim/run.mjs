// Lets a few kinds of captain loose in DARK RUN for a while, to see whether the place holds together.
const C = await import('../../src/run/world.js');
const N = +process.argv[2] || 8,
  MIN = +process.argv[3] || 20; // of your time each
const styles = {
  'honest trader': { legal: true, dark: false },
  'loud smuggler': { dark: false },
  'quiet smuggler': { dark: true },
  'quiet, unarmed': { dark: true, meek: true },
};
for (const [name, o] of Object.entries(styles)) {
  const A = { docks: 0, hails: 0, hostile: 0, torps: 0, hits: 0, kills: 0, slugs: 0, lost: 0, maydays: 0, pirates: 0 },
    why = {},
    cash = [],
    legs = [];
  for (let i = 0; i < N; i++) {
    const S = C.create();
    let t = 0,
      next = 0,
      left = 0;
    while (t < MIN * 60 && S.mode !== 'dead') {
      C.tick(S, 1 / 30);
      t += 1 / 30;
      for (const e of S.ev.splice(0)) {
        if (e === 'save') (A.docks++, legs.push((t - left) / 60), (left = t));
        if (e === 'launch') A.torps++;
        if (e === 'hit') A.hits++;
        if (e === 'kill') A.kills++;
        if (e === 'slug') A.slugs++;
        if (e === 'v:hostile') A.hostile++;
        if (e === 'v:lost') A.lost++;
        if (/^v:[abc]h$/.test(e)) A.hails++;
        if (e === 'v:ph') A.pirates++;
        if (/^v:m[12]$/.test(e)) A.maydays++;
      }
      if (t < next) continue;
      next = t + 0.4;
      const act = (n, v) => C.act(S, n, v);
      for (const k in S.trip) if (S.trip[k]) act('reset', k);
      if (S.holes.length) act('patch', { i: S.holes[0].i, dt: 0.4 });
      if (S.mode === 'port') {
        // sell everything, then buy whatever earns most somewhere else
        for (const g of [...S.hold]) (act('pick', g), act('unload'));
        if (C.cost(S, 'fix') && S.cash > C.cost(S, 'fix') + 200) (act('pick', 'fix'), act('load'));
        if (C.cost(S, 'name') && S.cash > 500) (act('pick', 'name'), act('load'));
        let best = null;
        for (const g in C.GOODS) {
          if (o.legal && C.GOODS[g].hot) continue;
          if (S.port.law && C.GOODS[g].hot) continue;
          const c = C.price(S, S.port, g);
          if (c > S.cash) continue;
          for (const p of C.PORTS) {
            if (p === S.port || (p.law && C.GOODS[g].hot)) continue;
            const n = Math.min(C.room(S), Math.floor(S.cash / c)),
              gain = ((C.word(S, p, g) - c) * n) / (200 + C.len(C.sub(p.p, S.p)));
            if (!best || gain > best.gain) best = { g, p, gain, n };
          }
        }
        if (best?.gain > 0) (act('pick', best.g), [...Array(best.n)].forEach(() => act('load')));
        S.target = best?.p ?? C.PORTS[(Math.random() * 7) | 0];
        if (S.target === S.port) S.target = C.PORTS.find((p) => p !== S.port);
        next = t + 3;
        act('clamps');
        continue;
      }
      if (S.mode === 'dock') {
        const q = S.berth,
          c = C.clamp;
        if (S.torps[0] && !o.meek) (act('guns', true), act('dish', S.torps[0].b));
        act('push', [c(q.p[0] / 12, -1, 1), c(q.p[1] / 12, -1, 1)]);
        act('drive', q.p[2] < 60 ? (q.off < 1.3 ? 0.11 : q.p[2] < 12 ? 0 : 0.1) : 0.7);
        continue;
      }
      if (S.hail) S.hail.c.kind === 'pirate' ? o.meek && act('unload') : act('papers');
      const T = S.target,
        d = T ? C.sub(T.p, S.p) : [1, 0],
        L = C.len(d),
        V = C.len(S.v),
        way = C.sub(S.via ?? T?.p ?? [0, 0], S.p),
        toward = V ? (S.v[0] * way[0] + S.v[1] * way[1]) / (C.len(way) || 1) : 0,
        need = (V * V) / (2 * 3 * C.GEE) / 1000,
        near = S.ships.some((c) => c.kind !== 'hauler' && c.r < 240 && !c.hid);
      S.rate = 1;
      const tp = S.torps[0];
      if (tp && !o.meek) {
        act('guns', true);
        act('dish', tp.b);
        if (tp.eta < 100) {
          act('drive', 0);
          if (S.want !== 'face') act('face');
          continue;
        }
      } else if (S.guns) act('guns', false);
      if (S.sol > 0.6) (act('push', [1, 0]), act('push', [0, 0]));
      if (S.want === 'hold') act('go');
      if (S.braking || (L < need + V * 0.45 + 5 && toward > 0 && !S.via)) {
        S.braking = V > 1.5;
        if (!S.reactor) act('reactor', true);
        if (S.want !== 'stop') act('stop');
        const face = C.bear([-S.v[0], -S.v[1]]);
        act(
          'drive',
          V > 2 && Math.abs(C.turnTo(S.nose, face)) < 15
            ? C.clamp(((V * V) / (2 * Math.max(0.6, L - 2) * 1000) / C.GEE / 5) * 1.02, 0.05, 1)
            : 0,
        );
        continue;
      }
      const cruise = L < 25 ? 8 : 44,
        wide = S.wide ?? 0;
      if (toward < cruise * 0.9 || wide > Math.max(0.5, L / 60)) {
        if (!S.reactor) act('reactor', true);
        if (S.want !== 'go') act('go');
        act('drive', Math.abs(S.spin) < 12 ? (wide < 2 && toward > cruise * 0.9 ? 0.08 : 0.45) : 0);
      } else {
        act('drive', 0);
        if (o.dark) {
          if (near && S.reactor && S.temp > 10) act('reactor', false);
          if (!S.reactor && (S.temp < -11 || !near)) act('reactor', true);
        }
      }
    }
    cash.push(Math.round(S.cash));
    const w = S.mode === 'dead' ? S.cause : 'alive';
    why[w] = (why[w] || 0) + 1;
  }
  legs.sort((a, b) => a - b);
  console.log(
    name.padEnd(16),
    'leg',
    legs[legs.length >> 1]?.toFixed(1),
    'min',
    JSON.stringify(A),
    JSON.stringify(why),
    'cash',
    cash.sort((a, b) => a - b).join(' '),
  );
}
