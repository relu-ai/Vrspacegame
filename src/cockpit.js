// First person flying: a stick that turns the ship, a lever that sets the speed you want, and a computer that gets you there.
// The ship is the same heavy ship with the same momentum. The assist only decides where to push.
import { K, L3, dot3, sub, mad, mul, push, brakes, QUIET, fly } from './sim.js';
import { FOE } from './enemy.js';
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const SEAT = {
  turn: 0.24, // fastest turn with the stick right over: about 50 degrees a real second
  bite: 0.2, // how quickly a turn builds up and dies away
  level: 0.07, // how fast it rolls itself level when you are not rolling it
  click: 0.35, // the click on the lever. Below it the assist never pushes hard enough to be heard
  creep: 5, // speed at the click, units per sim second (4.5 km/s)
  top: 15, // speed at the top (13.5 km/s)
  hush: FOE.hush * 0.95, // the most the assist pushes below the click, as a share of full power
};
const wanted = (l) =>
  l <= SEAT.click ? (SEAT.creep * l) / SEAT.click : SEAT.creep + ((SEAT.top - SEAT.creep) * (l - SEAT.click)) / (1 - SEAT.click);
const leverFor = (v) =>
  v <= SEAT.creep
    ? (SEAT.click * v) / SEAT.creep
    : Math.min(1, SEAT.click + ((1 - SEAT.click) * (v - SEAT.creep)) / (SEAT.top - SEAT.creep));
// how hard it may push. Past the click it gets stronger and louder all the way up
const effort = (l) => (l <= SEAT.click ? SEAT.hush : SEAT.hush + ((1 - SEAT.hush) * (l - SEAT.click)) / (1 - SEAT.click));
// c: { pitch, yaw, roll } from -1 to 1, lever 0 to 1, cut (engine off, keep drifting), stop 0 to 1, sim (no self-levelling)
function pilot(s, h, c) {
  const m = s.mass ?? 1,
    n = s.nose,
    up = (s.up ??= [0, 1, 0]),
    right = cross(n, up);
  s.om ??= [0, 0, 0];
  let roll = c.roll * SEAT.turn;
  const flat = mad([0, 1, 0], n, -n[1]),
    l = L3(flat);
  if (!c.sim && !c.cut && Math.abs(c.roll) < 0.02 && l > 0.3) {
    const off = Math.atan2(dot3(flat, right), dot3(flat, up));
    roll += Math.max(-1, Math.min(1, off * 1.2)) * SEAT.level;
  }
  const want = mad(mad(mul(right, c.pitch * SEAT.turn), up, -c.yaw * SEAT.turn), n, roll),
    d = sub(want, s.om),
    D = L3(d);
  push(s.om, d, Math.min(1, ((SEAT.bite / m) * h) / (D || 1)));
  turnBy(s, h);
  // the assist: the difference between how you are moving and how you want to be moving, pushed away as hard as the lever allows
  let a = [0, 0, 0];
  if (!c.cut && !c.stop) {
    const dv = sub(mul(s.nose, wanted(c.lever)), s.v),
      V = L3(dv),
      most = (K.sa * effort(c.lever)) / m;
    if (V > 0.04) a = mul(dv, Math.min(most, V / 0.6) / V);
  }
  s.a = mad(a, sub(s.a, a), Math.exp(-h / 0.15));
  if (L3(s.a) < 0.004) s.a = [0, 0, 0];
  s.v = fly(s.v, s.nose, 0, 'True', h);
  s.retro = c.stop && L3(s.v) > 0.3 ? Math.max(0, (c.stop - QUIET) / (1 - QUIET)) * 0.25 : 0;
  if (c.stop) {
    const V = L3(s.v);
    if (V > 0) s.v = mul(s.v, Math.max(0, 1 - (brakes('True') * c.stop * h) / V));
  }
}
function turnBy(s, h) {
  const om = s.om;
  let m = mad(s.nose, cross(om, s.nose), h);
  s.nose = m = mul(m, 1 / L3(m));
  let up = mad(s.up, cross(om, s.up), h);
  up = mad(up, m, -dot3(up, m));
  s.up = mul(up, 1 / (L3(up) || 1));
}
export { SEAT, pilot, wanted, leverFor };
