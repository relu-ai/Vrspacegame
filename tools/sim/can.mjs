// A pilot who works TIN CAN only through its controls. Can the job be done, and what stops it?
import fs from 'fs';
const dir = `tmp/can-${process.pid}`;
fs.mkdirSync(dir + '/can', { recursive: true });
for (const f of ['sim', 'enemy', 'guns', 'mission', 'can/ship', 'can/hunter'])
  fs.writeFileSync(`${dir}/${f}.mjs`, fs.readFileSync(`src/${f}.js`, 'utf8').replace(/(\.\.?)\/(\w+)\.js'/g, "$1/$2.mjs'"));
const C = await import(`../../${dir}/can/ship.mjs`),
  { L3, sub, mad, mul, dot3, near } = await import(`../../${dir}/sim.mjs`);
process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
const N = +process.argv[2] || 10,
  unit = (a) => mul(a, 1 / (L3(a) || 1));
// push the ship towards the velocity it wants, the only way it can: point, then burn
function fly(S, want, most) {
  const dv = sub(want, S.w.s.v),
    D = L3(dv);
  if (D < 0.12) return C.act(S, 'thr', 0);
  const b = C.bearing(dv),
    e = Math.max(-60, Math.min(60, C.lift(dv)));
  C.act(S, 'course', b);
  C.act(S, 'pitch', e);
  const off = Math.hypot(C.turnTo(S.course, b), S.climb - e);
  C.act(S, 'thr', off < 12 ? Math.min(most, 0.12 + D * 0.3) : 0);
}
function toward(S, T, top, acc) {
  const s = S.w.s,
    d = sub(T, s.p),
    D = L3(d);
  let want = mul(unit(d), Math.min(top, Math.sqrt(2 * acc * D * 0.6)));
  const V = L3(s.v);
  if (V > 0.5) {
    const u = mul(s.v, 1 / V);
    for (const k of near(S.w, s.p, 2)) {
      const e = sub(k.p, s.p),
        al = dot3(e, u);
      if (al < 0 || al > V * 14 + 12 || al > D) continue;
      const q = mad(e, u, -al),
        m = L3(q);
      if (m < k.r * 1.1 + 2.5) want = mad(want, m > 0.3 ? mul(q, -1 / m) : [0, 1, 0], 3);
    }
  }
  return want;
}
const pct = (a) => a.sort((x, y) => x - y)[a.length >> 1]?.toFixed(1);
for (const [name, most, top, quiet] of [
  ['careful', 0.33, 6, true],
  ['brisk', 0.6, 8, true],
  ['full burn', 1, 13, true],
  ['never runs silent', 0.6, 8, false],
]) {
  const T = [],
    acc = most < 0.34 ? 0.14 : most < 0.7 ? 0.45 : 0.9,
    A = { done: 0, clean: 0, trips: 0, kill: 0, smash: 0, bump: 0, missed: 0, burned: 0, steam: 0, launch: 0 },
    stuck = {};
  for (let i = 0; i < N; i++) {
    const S = C.create();
    let t = 0,
      wait = 0,
      leg = 'line';
    const start = 1200;
    while (t < start && !S.over && S.run === 1) {
      const dt = 1 / 30,
        was = S.w.fish.length;
      C.tick(S, dt);
      if (S.w.fish.length > was) A.launch++;
      t += dt;
      for (const e of S.ev.splice(0)) {
        if (e === 'trip') A.trips++;
        if (e in A) A[e]++;
      }
      if (t < wait) continue;
      wait = t + 0.3;
      const o = C.orders(S),
        j = S.w.job,
        use = o.use[0],
        tr = Object.keys(S.trip).find((k) => S.trip[k]);
      if (!S.battery || tr || ['pumps', 'reactor', 'gyro', 'sensors', 'drive'].includes(use)) {
        if (use) (C.act(S, use, true), (wait = t + 0.8));
        continue;
      }
      // a torpedo on the sonar: turn the ear to it, take hold, shoot
      const tp = (S.heard || []).find((c) => c.kind === 'torpedo');
      if (tp) {
        if (S.track?.kind !== 'torpedo') {
          if (S.track) C.act(S, 'track');
          C.act(S, 'dish', tp.b);
          C.act(S, 'track');
          wait = t + 1.2;
        }
        C.act(S, 'arm', true);
        C.act(S, 'fire', S.track?.kind === 'torpedo' && S.aim > 0.7);
        C.act(S, 'thr', 0);
        continue;
      }
      C.act(S, 'fire', false);
      if (C.lamps(S).fixed && S.sinks) {
        C.act(S, 'sink');
        wait = t + 5;
        continue;
      }
      if (j.state === 'find') {
        if (!S.fix) {
          const L = S.lines.filter((l) => l.kind === 'cargo');
          if (S.reply) continue;
          if (use === 'ping' && L3(S.w.s.v) < 99) C.act(S, 'ping');
          else if (L[0]) {
            const u = L.at(-1).u;
            fly(S, mul(unit([-u[2], 0, u[0]]), Math.min(top, 6)), most);
          }
          continue;
        }
        const D = L3(sub(S.fix.p, S.w.s.p));
        if (!S.fix.sure && D < 60 && S.time - S.pingAt > 9) C.act(S, 'ping');
        if (S.reachable) {
          C.act(S, 'thr', 0);
          if (!S.bay) C.act(S, 'bay', true);
          else if (!S.clamp) C.act(S, 'clamp', true);
          else C.act(S, 'reel', true);
          continue;
        }
        fly(S, toward(S, S.fix.p, top, acc), most);
        continue;
      }
      if (S.bay) C.act(S, 'bay', false);
      const H = S.hole,
        E = mad(H.p, H.ax, 250);
      if (leg === 'line') {
        fly(S, toward(S, E, top, acc), most);
        if (L3(sub(E, S.w.s.p)) < 9 && L3(S.w.s.v) < 0.6) leg = 'aim';
      } else if (leg === 'aim') {
        C.act(S, 'thr', 0);
        const d = sub(H.p, S.w.s.p);
        C.act(S, 'course', C.bearing(d) + (Math.random() - 0.5) * 1.2);
        C.act(S, 'pitch', C.lift(d) + (Math.random() - 0.5) * 1.2);
        leg = 'go';
        wait = t + 3.5;
      } else if (leg === 'go') {
        C.act(S, 'boost');
        leg = 'glide';
        wait = t + 1.2;
      } else {
        if (quiet && !S.silent && S.heat < 0.9) C.act(S, 'silent', true);
        const d = sub(H.p, S.w.s.p),
          v = S.w.s.v;
        if (H.al < -12) {
          leg = 'line';
          C.act(S, 'silent', false);
        } else if (L3(v) > 0.5) {
          // a little quiet trimming
          const u = unit(v),
            miss = mad(d, u, -dot3(d, u));
          if (L3(miss) > 2.5 && H.al > 60) fly(S, mad(v, unit(miss), 0.5), 0.3);
          else C.act(S, 'thr', 0);
        }
      }
    }
    if (S.run > 1) {
      A.done++;
      T.push(t / 60);
      if (S.last.clean) A.clean++;
    } else if (S.over) A.dead = (A.dead || 0) + 1;
    else stuck[C.orders(S).head] = (stuck[C.orders(S).head] || 0) + 1;
  }
  console.log(name.padEnd(18), `${A.done}/${N} in ${pct(T)} min`, JSON.stringify(A), JSON.stringify(stuck));
}
