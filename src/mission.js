// The job: find a box that pings back when you ping, get it aboard, and take it to the drop.
import { L3, sub, mad, mul, near } from './sim.js';
const JOB = {
  wave: 64, // speed of a ping, units per sim second
  near: 380, // the box is at least this far from you (95 km)
  far: 460, // and at most this (115 km)
  show: 40, // the sphere appears once you are this close (10 km)
  grab: 6, // radius of the sphere round the box (1.5 km). Be inside it
  slow: 3, // and how slow, compared with it
  hold: 11, // and for how long: three real seconds to winch it in, or to hand it over. Drift off and the winch runs back
  mass: 1.6, // with the box aboard you are this many times heavier
  first: 1, // hunters on run 1
  most: 5, // and never more than this
  lamp: 0.5, // how bright the blinking light is
  drop: 8, // radius of the sphere at the drop (2 km)
};
// how the runs get harder: another hunter every second run
const threat = (run) => ({ hunters: Math.min(JOB.most, JOB.first + (run >> 1)) });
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
    t0: w.time,
    asked: w.pulsed,
    pings: 0, // yours
    due: null, // when its reply reaches you
    fixAt: -1e9,
  };
  w.s.mass = 1;
  return w.job;
}
function job(w, dt) {
  const j = w.job,
    s = w.s;
  if (!j || w.over) return;
  if (w.pulsed !== j.asked) {
    j.asked = w.pulsed;
    // the ping you arrive with does not count: it gets no reply
    if (w.time - j.t0 > 1) {
      j.pings++;
      if (j.state === 'find') j.due = w.time + (2 * L3(sub(j.box.p, s.p))) / JOB.wave;
    }
  }
  if (j.state === 'find') {
    const d = sub(j.box.p, s.p),
      D = L3(d);
    // your ping has to get there and the reply has to get back. All you learn is the direction. Hunters do not hear the reply
    if (j.due && w.time > j.due) {
      j.due = null;
      j.answer = { u: mul(d, 1 / (D || 1)), R: D, at: w.time, rough: 0.02 };
      w.ev.push('answer');
    }
    if (D < JOB.show && !(j.fixAt > 0)) {
      j.fixAt = w.time;
      w.ev.push('found');
    }
    if (D < JOB.grab && L3(s.v) < JOB.slow) {
      j.hold = (j.hold || 0) + dt;
      if (j.hold > JOB.hold) {
        j.state = 'carry';
        j.hold = 0;
        j.drop = { p: spot(w, j.box.p, JOB.near, JOB.far) };
        j.tookAt = w.time;
        s.mass = JOB.mass;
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
