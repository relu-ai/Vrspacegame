// loads the game's rules into Node
import fs from 'fs';
const dir = `tmp/lib-${process.pid}`;
fs.mkdirSync(dir, { recursive: true });
for (const f of ['sim', 'enemy', 'guns', 'mission'])
  fs.writeFileSync(`${dir}/${f}.mjs`, fs.readFileSync(`src/${f}.js`, 'utf8').replace(/\.\/(\w+)\.js/g, './$1.mjs'));
const S = await import(`../../${dir}/sim.mjs`),
  E = await import(`../../${dir}/enemy.mjs`),
  G = await import(`../../${dir}/guns.mjs`),
  M = await import(`../../${dir}/mission.mjs`);
process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
const rnd = () => {
    let q;
    do q = [Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5];
    while (S.L3(q) > 0.5 || S.L3(q) < 0.05);
    return S.mul(q, 1 / S.L3(q));
  },
  med = (a) => (a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : NaN);
// an empty field with you in it, and a hunter at a distance with a clear line if you ask for one
function scene(D, see = true) {
  const w = S.make(520);
  w.ts = [];
  w.t.state = 'gone';
  w.s.nose = [0, 0, -1];
  w.foeAt = null;
  let e;
  for (let i = 0; D && i < 300; i++) {
    w.foes = [];
    e = E.arrive(w, D);
    if (!see || S.clear(w, e.p, w.s.p)) break;
  }
  return { w, e };
}
function tick(w, h, aim, thr = 0, stop = 0) {
  S.helm(w.s, h, thr > 0.02 ? aim : null, thr, stop, 'True');
  w.ev = [];
  S.step(w, h);
  E.hunt(w, h);
  M.job(w, h);
}
export { S, E, G, M, rnd, med, scene, tick };
