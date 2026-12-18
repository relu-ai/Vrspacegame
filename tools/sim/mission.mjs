// Simulated pilots play whole missions. They only use what the game shows you: answers to pings, the box once seen, the drop.
import { S, M, E, rnd, med, scene, tick } from './lib.mjs';
const unit = (a) => S.mul(a, 1 / (S.L3(a) || 1));
// go to a place at a given top speed and throttle, round rocks
function go(w, m, p, top, cap) {
  const s = w.s,
    r = S.sub(p, s.p),
    D = S.L3(r),
    rocks = S.near(w, s.p, 3),
    to = unit(r);
  if (!(w.time < m.at)) {
    m.at = w.time + 0.5;
    let best = null;
    for (let i = 0; i < 26; i++) {
      const u = i ? unit(S.mad(to, rnd(), 0.15 + i * 0.05)) : to;
      let F = Math.min(D, 60);
      for (const k of rocks) {
        const c = S.sub(k.p, s.p),
          al = S.dot3(c, u);
        if (al > 0 && al - k.r < F && S.L3(S.mad(c, u, -al)) < k.r * 1.04 + 2.5) F = Math.max(0, al - k.r - 2);
      }
      const q = (2.2 * F) / Math.min(D, 60) + S.dot3(u, to) + (m.u ? 0.3 * S.dot3(u, m.u) : 0);
      if (!best || q > best.q) best = { q, u, F };
    }
    Object.assign(m, best);
  }
  const V = Math.min(top, 0.8 + Math.sqrt(0.5 * m.F), 0.6 + Math.sqrt(0.45 * D)),
    dv = S.sub(S.mul(m.u, V), s.v),
    l = S.L3(dv);
  if (l < 0.4) return [null, 0, 0];
  if (S.dot3(dv, s.v) < 0 && l < 1.6) return [null, 0, 1];
  return [unit(dv), Math.min(cap, 0.1 + l * 0.3), 0];
}
const pilots = {
  'quiet and patient': { top: 5, cap: 0.3, gap: 110, hide: true },
  brisk: { top: 9, cap: 0.6, gap: 60, hide: true },
  'loud and fast': { top: 14, cap: 1, gap: 30, hide: false },
};
const N = +process.argv[3] || 14;
for (const run of (process.argv[2] || '1,2,3').split(',').map(Number))
  for (const [name, P] of Object.entries(pilots)) {
    const why = {};
    let won = 0,
      found = 0,
      took = 0;
    const T = [],
      life = [],
      pings = [];
    for (let i = 0; i < N; i++) {
      const { w } = scene(0);
      M.brief(w, run);
      const T0 = M.threat(run);
      w.want = T0.hunters;
      w.foeAt = w.time + 3;
      const t0 = w.time,
        m = {};
      let last = -1e9,
        guess = null,
        answer = null;
      while (w.time - t0 < 2200 && !w.over && w.job.state !== 'done') {
        const j = w.job;
        let c;
        const chased = (w.foes || []).some((e) => e.lock || e.spot > 0.1 || (e.light && e.R < 300)),
          gunned = (w.foes || []).some((e) => e.lock || e.spot > 0.1);
        // the blinking light, when nothing is in the way. Until then they poke about in the direction the hunters are
        const look = w.foe?.p ?? j.box.p;
        if (j.state === 'find' && S.clear(w, w.s.p, j.box.p) && S.L3(S.sub(j.box.p, w.s.p)) < 400) guess = j.box.p;
        else if (!guess && w.foe) guess = S.mad(w.s.p, unit(S.sub(look, w.s.p)), 150);
        if (j.answer && j.answer !== answer) {
          answer = j.answer;
          guess = answer.rough ? S.mad(w.s.p, answer.u, Math.min(answer.R * 0.6, 170)) : j.box.p;
        }
        if (chased && P.hide) {
          // get a rock between you and all of them, well away from where they last had you, then coast
          const live = w.ts.filter((t) => t.state === 'live');
          if (gunned) m.seenAt = [...w.s.p];
          if (!(w.time < m.hideT)) {
            m.hideT = w.time + (live.length ? 2.5 : 6);
            let best = null;
            for (const k of S.near(w, w.s.p, 3)) {
              if (k.r < 3) continue;
              for (const e of w.foes) {
                const q = S.mad(k.p, unit(S.sub(k.p, e.p)), k.r + 4),
                  shut = w.foes.filter((o) => !S.clear(w, o.p, q)).length + live.filter((t) => !S.clear(w, t.p, q)).length * 0.7,
                  off = m.seenAt ? Math.min(30, S.L3(S.sub(q, m.seenAt))) / 30 : 1;
                const score = shut * 1.2 + off * 1.5 - S.L3(S.sub(q, w.s.p)) / 45;
                if (!best || score > best.score) best = { q, score };
              }
            }
            m.cover = best?.q;
          }
          // a torpedo coming: burn hard across its path, the way you are already sliding
          const t = live.sort((a, b) => S.L3(S.sub(a.p, w.s.p)) - S.L3(S.sub(b.p, w.s.p)))[0];
          if (t && S.L3(S.sub(t.p, w.s.p)) < 400) {
            // the clearest way across its path, kept for a second, at full burn
            if (!m.run || !(w.time < m.runT)) {
              m.runT = w.time + 1.2;
              const u = unit(S.sub(t.p, w.s.p)),
                V = S.L3(w.s.v),
                rocks = S.near(w, w.s.p, 3);
              let best = null;
              for (let i = 0; i < 24; i++) {
                const a = i ? rnd() : V > 1 ? w.s.v : rnd(),
                  q = unit(S.mad(a, u, -S.dot3(a, u)));
                let F = 70;
                for (const k of rocks) {
                  const d = S.sub(k.p, w.s.p),
                    al = S.dot3(d, q);
                  if (al > 0 && al - k.r < F && S.L3(S.mad(d, q, -al)) < k.r + 3) F = Math.max(0, al - k.r);
                }
                const sc = F / 70 + (0.8 * S.dot3(q, w.s.v)) / (V + 3);
                if (!best || sc > best.sc) best = { q, sc };
              }
              m.run = best.q;
            }
            const V = S.L3(w.s.v);
            c = V > 14 && S.dot3(unit(w.s.v), m.run) > 0.9 ? [null, 0, 0] : [m.run, 1, 0];
          } else m.run = null;
          const need = gunned || live.length;
          if (!c && m.cover) c = go(w, m, m.cover, need ? 14 : 5, need ? 1 : 0.3);
        }
        if (!c) {
          if (j.state === 'carry') c = go(w, m, j.drop.p, P.top, P.cap);
          else if (j.fixAt > 0) c = go(w, m, j.box.p, P.top, P.cap);
          else {
            if (w.time - last > P.gap && (!guess || w.time - last > P.gap * 1.5 || S.L3(S.sub(guess, w.s.p)) < 25)) {
              // from behind something, if there is something and a hunter about
              const e = w.foe,
                k =
                  P.hide &&
                  e &&
                  S.near(w, w.s.p, 2)
                    .filter((k) => k.r > 4)
                    .sort((a, b) => S.L3(S.sub(a.p, w.s.p)) - S.L3(S.sub(b.p, w.s.p)))[0];
              if (!k || !S.clear(w, e.p, w.s.p) || w.time - last > P.gap * 2.2) last = w.pulsed = w.time;
              else m.lee = S.mad(k.p, unit(S.sub(k.p, e.p)), k.r + 4);
            } else m.lee = null;
            c = m.lee ? go(w, m, m.lee, 6, 0.3) : guess ? go(w, m, guess, P.top, P.cap) : [null, 0, 0];
          }
        }
        tick(w, 0.06, ...c);
      }
      const j = w.job;
      if (j.fixAt > 0) found++;
      if (j.state !== 'find') took++;
      if (j.state === 'done') {
        won++;
        T.push((j.doneAt - t0) / 216);
      }
      if (w.over) {
        const by = {};
        for (const h of w.hits || []) by[h.why] = (by[h.why] || 0) + h.n;
        const top = Object.entries(by).sort((a, b) => b[1] - a[1])[0]?.[0] ?? w.over;
        why[top] = (why[top] || 0) + 1;
        life.push((w.time - t0) / 216);
      }
      pings.push(j.pings);
    }
    const p = (n) => `${((100 * n) / N).toFixed(0)}%`;
    console.log(
      `run ${run}  ${name.padEnd(19)} delivered ${p(won).padEnd(5)} in ${med(T).toFixed(1)} min | found ${p(found).padEnd(5)} aboard ${p(took).padEnd(5)} | killed by ${JSON.stringify(why)} after ${med(life).toFixed(1)} min | pings ${med(pings)}`,
    );
  }
