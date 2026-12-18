// The page for changing the rules. It only writes to this browser; the game reads it when it loads.
import { GROUPS, KNOBS, clean, now, all, write, NOW, ALL, pack, unpack } from './tune.js';
const $ = (id) => document.getElementById(id),
  el = (tag, o = {}, ...kids) => {
    const e = Object.assign(document.createElement(tag), o);
    e.append(...kids);
    return e;
  };
let { name, set } = now(),
  said;
const same = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort()),
  saved = () => (name ? all()[name] : {}),
  dirty = () => !same(set, saved() ?? { none: 1 });
function tell(t) {
  $('note').textContent = t;
  clearTimeout(said);
  said = setTimeout(() => ($('note').textContent = ''), 5000);
}
const keep = () => write(NOW, { name, set }) || tell('This browser will not store settings, so the game cannot see them.');
// ---------- the sliders
const rows = new Map(),
  dp = (k) => (String(k.step).split('.')[1] || '').length,
  show = (k, v) => String(+v.toFixed(Math.max(dp(k), 0)));
for (const g of GROUPS) {
  const box = el('section', {}, el('h2', { textContent: g.name }));
  for (const k of g.knobs) {
    const id = 'k-' + k.id,
      num = el('input', { type: 'number', min: k.min, max: k.max, step: 'any', id, inputMode: 'decimal' }),
      bar = el('input', { type: 'range', min: k.min, max: k.max, step: k.step }),
      back = el('button', { type: 'button', className: 'back', textContent: 'was ' + show(k, k.std) });
    bar.setAttribute('aria-label', k.name);
    back.setAttribute('aria-label', 'Put ' + k.name + ' back to ' + show(k, k.std));
    const to = (v, from) => {
      if (!Number.isFinite(v)) return;
      const o = clean({ ...set, [k.id]: v });
      if (!(k.id in clean({ [k.id]: v }))) delete o[k.id];
      set = o;
      keep();
      paint(from);
    };
    bar.oninput = () => to(+bar.value, bar);
    num.onchange = () => to(num.value === '' ? k.std : +num.value, null);
    back.onclick = () => to(k.std, null);
    const row = el(
      'div',
      { className: 'row' },
      el('label', { htmlFor: id, textContent: k.name }),
      el('span', { className: 'val' }, num, el('span', { className: 'unit', textContent: k.unit })),
      bar,
      el('p', { textContent: k.help }),
      back,
    );
    rows.set(k, { row, num, bar, back });
    box.append(row);
  }
  $('knobs').append(box);
  $('jump').append(el('a', { href: '#' + g.name, textContent: g.name }));
  box.id = g.name;
}
for (const a of $('jump').children)
  a.onclick = (e) => {
    e.preventDefault();
    document.getElementById(a.textContent).scrollIntoView({ behavior: 'smooth' });
  };
function paint(from) {
  for (const [k, r] of rows) {
    const v = set[k.id] ?? k.std;
    r.num.value = show(k, v);
    if (r.bar !== from) r.bar.value = v;
    r.row.classList.toggle('changed', k.id in set);
    r.back.hidden = !(k.id in set);
  }
  const S = $('which'),
    list = all();
  S.replaceChildren(
    el('option', { value: '', textContent: 'Standard' }),
    ...Object.keys(list).map((n) => el('option', { value: n, textContent: n })),
  );
  if (name && !(name in list)) name = '';
  S.value = name;
  const n = Object.keys(set).length;
  $('state').textContent = dirty()
    ? 'Changed, not saved'
    : n
      ? n + (n === 1 ? ' change' : ' changes') + ' from standard'
      : 'The standard game';
  $('save').hidden = !name || !dirty();
  $('undo').hidden = !dirty();
  $('gone').hidden = !name;
}
// ---------- versions
$('which').onchange = () => {
  if (dirty() && Object.keys(set).length && !confirm('Drop the changes you have not saved?')) return paint();
  name = $('which').value;
  set = { ...(saved() ?? {}) };
  keep();
  paint();
};
function store(n) {
  const list = all();
  list[n] = set;
  if (!write(ALL, list)) return tell('This browser will not store versions.');
  name = n;
  keep();
  paint();
  tell('Saved as ' + n);
}
$('save').onclick = () => store(name);
$('as').onsubmit = (e) => {
  e.preventDefault();
  const n = $('name').value.trim().slice(0, 40);
  if (!n) return $('name').focus();
  if (n.toLowerCase() === 'standard') return tell('Standard is the built-in version. Pick another name.');
  if (n in all() && n !== name && !confirm('Replace ' + n + '?')) return;
  $('name').value = '';
  store(n);
};
$('undo').onclick = () => {
  set = { ...(saved() ?? {}) };
  keep();
  paint();
};
$('gone').onclick = () => {
  if (!confirm('Delete ' + name + '?')) return;
  const list = all();
  delete list[name];
  write(ALL, list);
  name = '';
  set = {};
  keep();
  paint();
};
$('link').onclick = async () => {
  const u = location.origin + location.pathname + '#' + pack(name || 'My version', set);
  $('url').value = u;
  $('url').hidden = false;
  try {
    await navigator.clipboard.writeText(u);
    tell('Link copied. Open it on the other device');
  } catch {
    $('url').select();
    tell('Copy the link below and open it on the other device');
  }
};
// a link from another device: added as a version, and never over one you already have
function arrive() {
  if (!location.hash.includes('~')) return;
  const got = unpack(location.hash.slice(1));
  history.replaceState(null, '', location.pathname);
  if (!got) return;
  const list = all();
  if (Object.keys(set).length && dirty()) {
    let n = 'Unsaved';
    for (let i = 2; n in list; i++) n = 'Unsaved ' + i;
    list[n] = set;
  }
  const first = got.name && got.name.toLowerCase() !== 'standard' ? got.name : 'From a link';
  let n = first;
  for (let i = 2; n in list && !same(list[n], got.set); i++) n = first + ' ' + i;
  list[n] = got.set;
  write(ALL, list);
  name = n;
  set = { ...got.set };
  keep();
  paint();
  tell('Added ' + n + ' from the link');
}
paint();
arrive();
addEventListener('hashchange', arrive);
