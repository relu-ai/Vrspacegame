// Every number worth playing with, in units a person can read, and the saved versions of them.
// The game applies the current set as it loads. tune/index.html is the page for changing it.
import { K, MODES, HULLS } from './sim.js';
import { FOE } from './enemy.js';
import { GUN } from './guns.js';
import { JOB } from './mission.js';
const T = 1 / 3.6, // sim seconds to real ones
  KM = 0.25,
  SPEED = 0.9, // units per sim second to km/s
  DEG = 180 / Math.PI;
const GROUPS = [];
let group;
const part = (name) => GROUPS.push((group = { name, knobs: [] })),
  // id, name, where it lives, what it is multiplied by to be shown, lowest, highest, step, unit, what it does
  knob = (id, name, o, key, f, min, max, step, unit, help, more) => {
    const k = { id, name, min, max, step, unit, help, get: () => o[key] * f, set: (x) => ((o[key] = x / f), more?.(x)) };
    k.std = +k.get().toFixed(4);
    group.knobs.push(k);
  };
const pct = (o, key) => 100 / o[key];
part('Guns');
knob('gr', 'Range', GUN, 'range', KM, 0, 120, 1, 'km', 'They open fire inside this.');
knob('gs', 'Round speed', GUN, 'speed', SPEED, 10, 120, 1, 'km/s', 'Slower rounds give you longer to get out of the way.');
knob(
  'gl',
  'Reaction to your turns',
  GUN,
  'lag',
  T,
  0.02,
  1.5,
  0.01,
  's',
  'How long they aim at where you would have gone. Lower is deadlier.',
);
knob('gc', 'Scatter', GUN, 'spread', DEG, 0.05, 4, 0.05, '°', 'How far rounds stray once a burst has settled.');
knob('ga', 'Best inside', GUN, 'sure', KM, 2, 100, 1, 'km', 'Beyond this they scatter more and more.');
knob('gf', 'Scatter doubles every', GUN, 'loose', KM, 4, 100, 1, 'km', 'Past that range. Higher keeps them accurate for longer.');
knob('gw', 'Walk-in', GUN, 'walk', 1, 1, 10, 0.5, 'times', 'How much wider a burst starts before it walks on to you.');
{
  const k = { id: 'gh', name: 'Hits to kill you', min: 1, max: 150, step: 1, unit: 'hits', help: 'From a whole hull.' };
  Object.assign(k, { get: () => 1 / GUN.hit, set: (x) => (GUN.hit = 1 / x), std: Math.round(1 / GUN.hit) });
  group.knobs.push(k);
}
knob('gt', 'Rate of fire', GUN, 'rate', 3.6, 10, 140, 1, 'a second', 'More rounds cost the headset more work.');
knob('gb', 'Burst length', GUN, 'burst', T, 0.2, 5, 0.1, 's', '');
knob('gq', 'Pause between bursts', GUN, 'rest', T, 0, 5, 0.05, 's', '');
knob('gu', 'Spin-up', GUN, 'wind', T, 0, 3, 0.05, 's', 'Your warning: you hear the barrels before they fire.');
part('Torpedoes');
knob('tn', 'In the air at once', FOE, 'salvo', 1, 0, 6, 1, '', 'Counting every hunter’s.');
knob('ta', 'Fire beyond', FOE, 'arm', KM, 10, 160, 1, 'km', 'Closer than this it uses guns only.');
knob('tp', 'Thrust', K, 'tac', pct(K, 'tac'), 20, 300, 5, '%', 'How well they follow your turns.');
knob('tr', 'Time between shots', FOE, 'reload', T, 0.5, 30, 0.5, 's', '');
knob('th', 'Aim before firing', FOE, 'hold', T, 0, 5, 0.05, 's', 'How long its laser is on you before one leaves.');
knob('tf', 'Deadly radius', K, 'fire', KM, 0.5, 12, 0.25, 'km', 'Inside this, with nothing in between, you die.');
part('Finding you');
knob('en', 'Full burn heard from', FOE, 'noise', KM, 0, 500, 1, 'km', 'Side on. Gentler burns carry far less.');
knob(
  'eq',
  'Silent up to',
  FOE,
  'hush',
  100 * (0.85 / 0.4),
  0,
  80,
  1,
  '% of the burn line',
  'Burns shorter than this make no sound at all.',
);
knob('ep', 'Your ping heard from', FOE, 'ears', KM, 0, 500, 5, 'km', '');
knob('ec', 'How well a ping places you', FOE, 'call', 100, 0, 100, 1, '%', '0 is a wild guess. 100 is exactly where you were.');
knob(
  'eb',
  'Crash heard from',
  FOE,
  'clang',
  KM,
  0,
  500,
  5,
  'km',
  'The hardest knock against a rock. A bump carries a fifth of it.',
);
knob('et', 'Notices you within', FOE, 'touch', KM, 0, 40, 0.5, 'km', 'With a clear view, whatever you do.');
part('Searchlight');
knob('lr', 'Reach', FOE, 'sight', KM, 10, 250, 5, 'km', 'Reload the game after changing this.');
knob('lw', 'Width', FOE, 'half', 2 * DEG, 1, 40, 0.5, '°', 'Reload the game after changing this.');
knob('ls', 'Sweep speed', FOE, 'sweep', DEG * 3.6, 2, 120, 1, '° a second', 'While it is searching.');
knob('lc', 'Time to catch you', FOE, 'catch', T, 0.05, 5, 0.05, 's', 'How long it must stay on you before it has you.');
knob('lu', 'Warm-up', FOE, 'warm', T, 0.05, 5, 0.05, 's', '');
part('Hunters');
knob('hn', 'On run 1', JOB, 'first', 1, 0, 5, 1, '', 'One more joins every second run.');
knob('hm', 'Most', JOB, 'most', 1, 0, 6, 1, '', 'More cost the headset more work.');
knob('hp', 'Patience', FOE, 'patience', T, 2, 120, 1, 's', 'Keeps looking this long with nothing to go on.');
knob('hb', 'Time between pulses', FOE, 'beat', T, 1, 30, 0.5, 's', 'On patrol.');
knob('hr', 'Radio range', FOE, 'radio', KM, 0, 400, 5, 'km', 'Closer than this they tell each other what they know.');
knob('hs', 'Turning', HULLS.hunter, 'spin', DEG * 3.6, 3, 90, 1, '° a second', 'How fast it swings round.');
knob('hv', 'Top speed', HULLS.hunter, 'top', SPEED, 1, 30, 0.5, 'km/s', '');
part('Your ship');
{
  const ratio = K.safe / K.sa;
  knob(
    'yp',
    'Engine power',
    K,
    'sa',
    pct(K, 'sa'),
    20,
    300,
    5,
    '%',
    'The brakes get stronger with it.',
    () => (K.safe = K.sa * ratio),
  );
}
knob('yb', 'Brakes', MODES.True, 'brake', pct(MODES.True, 'brake'), 10, 300, 5, '%', '');
knob('yt', 'Top speed', MODES.True, 'cap', SPEED, 3, 40, 0.5, 'km/s', '');
knob('yr', 'Turning', HULLS.you, 'spin', pct(HULLS.you, 'spin'), 10, 300, 5, '%', '');
knob('ym', 'Weight with the box', JOB, 'mass', 1, 1, 5, 0.1, 'times', '');
part('The box');
knob('bn', 'At least this far away', JOB, 'near', KM, 15, 115, 1, 'km', 'Also how far the drop is from the box.');
knob('bf', 'At most this far away', JOB, 'far', KM, 15, 115, 1, 'km', '');
knob('bl', 'Light', JOB, 'lamp', 100, 0, 100, 1, '%', 'How bright the green blink is.');
knob('bs', 'Sphere appears within', JOB, 'show', KM, 1, 100, 1, 'km', '');
knob('bh', 'Time to winch', JOB, 'hold', T, 0.1, 15, 0.1, 's', 'And to hand it over.');
knob('bv', 'Slow enough', JOB, 'slow', SPEED, 0.5, 13, 0.1, 'km/s', 'How slow you must be for the winch to run.');
const KNOBS = GROUPS.flatMap((g) => g.knobs),
  BY = Object.fromEntries(KNOBS.map((k) => [k.id, k]));
// only known names, real numbers, inside the limits. Anything else is ignored
function clean(set) {
  const o = {};
  for (const [id, x] of Object.entries(set || {})) {
    const k = Object.hasOwn(BY, id) ? BY[id] : null,
      n = +x;
    if (!k || x === '' || x === null || !Number.isFinite(n)) continue;
    const v = +Math.max(k.min, Math.min(k.max, n)).toFixed(4);
    if (Math.abs(v - k.std) > k.step * 0.01) o[id] = v;
  }
  return o;
}
function apply(set) {
  const o = clean(set);
  // numbers left alone keep their exact built-in value
  for (const k of KNOBS) if (id0.has(k.id) || k.id in o) (k.set(o[k.id] ?? k.std), id0.add(k.id));
  if (JOB.far < JOB.near) JOB.far = JOB.near;
}
const id0 = new Set(); // the ones that have been changed since loading
const read = (key, other) => {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? other;
    } catch {
      return other;
    }
  },
  write = (key, v) => {
    try {
      localStorage.setItem(key, JSON.stringify(v));
      return true;
    } catch {
      return false;
    }
  };
const NOW = 'space-tune', // { name, set }: what the game uses
  ALL = 'space-tunes'; // { name: set }
const now = () => {
    const n = read(NOW, {});
    return { name: typeof n?.name === 'string' ? n.name : '', set: clean(n?.set) };
  },
  all = () => {
    const o = {};
    for (const [n, s] of Object.entries(read(ALL, {}) || {})) o[n] = clean(s);
    return o;
  };
// a short text form for links: name~gr80_gh20
const pack = (name, set) =>
    encodeURIComponent(name) +
    '~' +
    Object.entries(set)
      .map(([k, v]) => k + v)
      .join('_'),
  unpack = (t) => {
    const i = t.indexOf('~');
    if (i < 0) return null;
    const set = {};
    for (const p of t.slice(i + 1).split('_')) set[p.slice(0, 2)] = p.slice(2);
    try {
      return { name: decodeURIComponent(t.slice(0, i)).slice(0, 40), set: clean(set) };
    } catch {
      return null;
    }
  };
export { GROUPS, KNOBS, clean, apply, now, all, write, NOW, ALL, pack, unpack };
