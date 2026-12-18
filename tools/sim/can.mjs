// A pilot who works TIN CAN only through its controls. Can the job be done, and what stops it?
import fs from 'fs';
const dir = `tmp/can-${process.pid}`;
fs.mkdirSync(dir + '/can', { recursive: true });
for (const f of ['sim', 'enemy', 'guns', 'mission', 'can/ship'])
  fs.writeFileSync(`${dir}/${f}.mjs`, fs.readFileSync(`src/${f}.js`, 'utf8').replace(/(\.\.?)\/(\w+)\.js'/g, "$1/$2.mjs'"));
const C = await import(`../../${dir}/can/ship.mjs`),
  { L3, sub } = await import(`../../${dir}/sim.mjs`);
process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
const N = +process.argv[2] || 10,
  out = {};
for (const speed of [2, 3, 5]) {
  const T = [];
  let done = 0,
    lost = 0,
    trips = 0,
    kills = 0,
    stuck = {},
    bumps = 0;
  for (let i = 0; i < N; i++) {
    const S = C.create();
    let t = 0,
      wait = 0,
      hide = 0;
    while (t < 900 && !S.over && S.run === 1) {
      const dt = 1 / 30;
      C.tick(S, dt);
      t += dt;
      for (const e of S.ev.splice(0)) {
        if (e === 'trip') trips++;
        if (e === 'kill') kills++;
        if (e === 'bump') bumps++;
      }
      if (t < wait) continue;
      wait = t + 0.9; // a hand takes about this long to find the next control
      const o = C.orders(S),
        L = C.lamps(S),
        use = o.use[0];
      if (S.battery && L.torpedo && !S.trip.sensors) {
        if (!S.armed) C.act(S, 'arm', true);
        if (S.track?.kind !== 'torpedo') {
          S.track = null;
          C.act(S, 'track');
        }
        C.act(S, 'fire', S.track?.kind === 'torpedo');
        C.act(S, 'tele', 5);
        wait = t + 0.4;
        continue;
      }
      C.act(S, 'fire', false);
      if (L.light && S.decoys && t > hide) {
        hide = t + 14;
        C.act(S, 'decoy');
        continue;
      }
      if (use === 'ping') C.act(S, 'ping');
      else if (use === 'plot') C.act(S, 'goto', { p: S.fix.p, level: S.fix.p[1] - S.home, stop: 4 });
      else if (use === 'tele') {
        if (!S.fix && S.lines[0]) C.act(S, 'course', C.bearing(S.lines[0].u) + 70);
        C.act(S, 'tele', speed);
      } else if (use === 'clamp') C.act(S, 'clamp', S.w.job.state === 'find');
      else if (use === 'bay') C.act(S, 'bay', !S.bay);
      else if (use === 'reel') C.act(S, 'reel', true);
      else if (use) C.act(S, use, true);
      else if (o.head === 'ONE LINE') C.act(S, 'course', C.bearing(S.lines.find((l) => l.kind === 'cargo').u) + 70);
      else if (S.fix && !S.fix.sure && L3(sub(S.fix.p, S.w.s.p)) < 130 && S.time - S.pingAt > 9) C.act(S, 'ping');
      else if (S.fix && S.mark && L3(sub(S.mark.p, S.fix.p)) > 2)
        C.act(S, 'goto', { p: S.fix.p, level: S.fix.p[1] - S.home, stop: 4 });
      else if (S.tele !== speed) C.act(S, 'tele', speed);
    }
    if (S.run > 1) (done++, T.push(t / 60));
    else if (S.over) lost++;
    else stuck[C.orders(S).head] = (stuck[C.orders(S).head] || 0) + 1;
  }
  T.sort((a, b) => a - b);
  console.log(
    C.STEPS[speed].padEnd(6),
    `delivered ${done}/${N} in ${T[T.length >> 1]?.toFixed(1)} min, lost ${lost}, trips ${trips}, torpedoes shot down ${kills}, bumps ${bumps}`,
    JSON.stringify(stuck),
  );
}
