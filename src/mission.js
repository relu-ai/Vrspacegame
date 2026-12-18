// The job: find a box that only answers a ping, get it aboard, and take it to the drop.
import { L3, sub, mad, mul, near, clear } from './sim.js';
const JOB = {
  near: 380, // the box is at least this far from you (95 km)
  far: 460, // and at most this (115 km)
  ears: 560, // it answers a ping from within this (140 km)
  fix: 190, // with a clear line inside this (48 km), the answer shows you exactly where it is
  grab: 4, // how close you have to be to take it (1 km)
  slow: 3, // and how slow, compared with it
  hold: 11, // and for how long: three real seconds to winch it in, or to hand it over. Drift off and the winch runs back
  mass: 1.6, // with the box aboard you are this many times heavier
  drop: 7, // how close to the drop counts
  wave: 64,
};
// how the runs get harder: one hunter with one torpedo in the air, then two torpedoes, then another hunter, and so on
const threat = (run) => ({
  hunters: Math.min(5, 1 + ((run - 1) >> 1)),
  salvo: run % 2 ? 1 : 2,
  quiet: run === 1 ? 110 : 60, // sim seconds before the first one arrives
});
const any = (r) => {
  let v;
  do v = [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1];
  while (L3(v) > 1 || L3(v) < 0.1);
  return mul(v, 1 / L3(v));
};
// an open spot between two distances from `from`, with a rock not far off
function spot(w, from, a, b) {
  let p;
  for (let i = 0; i < 200; i++) {
    p = mad(from, any(w.rnd), a + w.rnd() * (b - a));
    const A = near(w, p, 1),
      gap = Math.min(...A.map((k) => L3(sub(k.p, p)) - k.r), 99);
    if (gap > 4.5 && (gap < 16 || i > 120)) break;
  }
  return p;
}
function brief(w, run) {
  w.job = {
    run,
    state: 'find',
    box: { p: spot(w, w.s.p, JOB.near, JOB.far) },
    drop: null,
    asked: w.pulsed,
    t0: w.time,
    pings: 0,
    fixAt: -1e9,
  };
  w.s.mass = 1;
  return w.job;
}
function job(w, dt) {
  const j = w.job,
    s = w.s;
  if (!j || w.over) return;
  if (j.state === 'find') {
    const d = sub(j.box.p, s.p),
      D = L3(d);
    if (w.pulsed !== j.asked) {
      j.asked = w.pulsed;
      j.pings++;
      // out and back at the speed of the pulse
      j.due = D < JOB.ears ? w.time + (2 * D) / JOB.wave : null;
      j.from = [...s.p];
    }
    if (j.due && w.time > j.due) {
      j.due = null;
      // far off, or with rock in the way, you only get a rough direction: the further, the rougher
      const sure = D < JOB.fix && clear(w, s.p, j.box.p);
      j.answer = { u: mul(d, 1 / (D || 1)), R: D, at: w.time, rough: sure ? 0 : 0.06 + 0.3 * Math.min(1, D / JOB.ears) };
      if (!sure) {
        const q = mad(j.answer.u, any(w.rnd), j.answer.rough * w.rnd());
        j.answer.u = mul(q, 1 / L3(q));
      } else j.fixAt = w.time;
      w.ev.push(sure ? 'found' : 'answer');
    }
    if (D < JOB.grab && L3(s.v) < JOB.slow) {
      j.hold = (j.hold || 0) + dt;
      if (j.hold > JOB.hold) {
        j.state = 'carry';
        j.hold = 0;
        j.drop = { p: spot(w, j.box.p, JOB.near, JOB.far) };
        j.tookAt = w.time;
        s.mass = JOB.mass;
        // it wakes up as you take it, and cries out once. Everything that can hear a hard knock hears this
        w.clang = { at: w.time, loud: 0.5, p: [...s.p] };
        w.ev.push('taken');
      }
    } else j.hold = Math.max(0, (j.hold || 0) - dt * 2);
  } else if (j.state === 'carry') {
    const there = L3(sub(j.drop.p, s.p)) < JOB.drop && L3(s.v) < JOB.slow;
    j.hold = Math.max(0, (j.hold || 0) + (there ? dt : -dt * 2));
    if (j.hold < JOB.hold) return;
    j.state = 'done';
    j.doneAt = w.time;
    s.mass = 1;
    w.ev.push('delivered');
  }
}
export { brief, threat, job, spot, JOB };
