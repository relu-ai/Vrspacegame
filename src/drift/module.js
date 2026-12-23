// The inside of a working spacecraft: a square module lined with racks, cables along the corners, bags strapped wherever
// they fit, handrails, LED strips. Made-up equipment, no real agency's marks.
import { T } from '../can/kit.js';
import { hose } from '../can/dress.js';

const CW = 256,
  CH = 640,
  COLS = 8,
  ROWS = 2;
const NAMES = [
  'CCAA FAN',
  'AIR SAMPLE',
  'N2 / O2 MANIFOLD',
  'TCS LOOP A',
  'TCS LOOP B',
  'EPS BUS 2',
  'H2O DISPENSE',
  'SMOKE DET',
  'AVIONICS',
  'PUMP PKG',
  'CO2 SCRUB',
  'MDM 4',
  'LIGHTING',
  'COMM PANEL',
  'PCS PORT',
  'HEATER CTRL',
];
let seed = 91;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
  pick = (a) => a[Math.floor(rnd() * a.length)];

// sixteen rack faces, painted once
function paint() {
  const c = document.createElement('canvas');
  c.width = CW * COLS;
  c.height = CH * ROWS;
  const g = c.getContext('2d');
  const screw = (x, y) => {
    g.fillStyle = '#8d8b84';
    g.beginPath();
    g.arc(x, y, 3.2, 0, 7);
    g.fill();
    g.strokeStyle = '#4a4943';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x - 2.4, y);
    g.lineTo(x + 2.4, y);
    g.stroke();
  };
  const label = (t, x, y, size = 12, col = '#1d1d1b', al = 'left') => {
    g.font = `bold ${size}px Arial, Helvetica, sans-serif`;
    g.fillStyle = col;
    g.textAlign = al;
    g.fillText(t, x, y);
  };
  const barcode = (x, y, w, h) => {
    g.fillStyle = '#f4f3ee';
    g.fillRect(x, y, w, h);
    g.fillStyle = '#111';
    for (let i = x + 4; i < x + w - 4; i += 1 + Math.floor(rnd() * 3))
      if (rnd() < 0.55) g.fillRect(i, y + 3, 1 + Math.floor(rnd() * 2), h - 10);
    label(String(Math.floor(rnd() * 9e5) + 1e5), x + w / 2, y + h - 1, 7, '#111', 'center');
  };
  const types = ['switch', 'locker', 'locker', 'vent', 'velcro', 'conn', 'switch', 'locker', 'caution'];
  for (let k = 0; k < COLS * ROWS; k++) {
    const X = (k % COLS) * CW,
      Y = Math.floor(k / COLS) * CH,
      tone = 196 + Math.floor(rnd() * 22);
    g.fillStyle = `rgb(${tone},${tone - 2},${tone - 10})`;
    g.fillRect(X, Y, CW, CH);
    // the rack's own side posts
    g.fillStyle = '#9b9a93';
    g.fillRect(X, Y, 10, CH);
    g.fillRect(X + CW - 10, Y, 10, CH);
    for (let y = Y + 20; y < Y + CH; y += 40) (screw(X + 5, y), screw(X + CW - 5, y));
    let y = Y + 6;
    while (y < Y + CH - 40) {
      const h = Math.min(Y + CH - 6 - y, pick([70, 90, 110, 140, 170, 200])),
        x0 = X + 14,
        w = CW - 28,
        t = pick(types),
        sh = 186 + Math.floor(rnd() * 34);
      g.fillStyle = `rgb(${sh},${sh - 2},${sh - 9})`;
      g.fillRect(x0, y, w, h - 4);
      g.fillStyle = '#5d5b55';
      g.fillRect(x0, y + h - 5, w, 2);
      g.fillStyle = 'rgba(255,255,250,.5)';
      g.fillRect(x0, y, w, 1);
      for (const [a, b] of [
        [x0 + 7, y + 7],
        [x0 + w - 7, y + 7],
        [x0 + 7, y + h - 12],
        [x0 + w - 7, y + h - 12],
      ])
        screw(a, b);
      const name = pick(NAMES);
      if (t === 'switch') {
        label(name, x0 + 16, y + 22);
        const n = 2 + Math.floor(rnd() * 3);
        for (let i = 0; i < n; i++) {
          const cx = x0 + 30 + (i * (w - 50)) / Math.max(1, n - 1),
            cy = y + h / 2 + 8;
          g.strokeStyle = '#3c3b37';
          g.lineWidth = 2;
          g.strokeRect(cx - 12, cy - 16, 24, 32);
          g.fillStyle = '#2b2b29';
          g.beginPath();
          g.arc(cx, cy, 7, 0, 7);
          g.fill();
          g.fillStyle = '#d8d8d4';
          g.fillRect(cx - 2, cy - (rnd() < 0.5 ? 14 : 0), 4, 14);
          label(rnd() < 0.5 ? 'ON' : 'ARM', cx, cy - 20, 8, '#222', 'center');
          label('OFF', cx, cy + 28, 8, '#222', 'center');
        }
      } else if (t === 'locker') {
        for (const fx of [x0 + 22, x0 + w - 22]) {
          g.fillStyle = '#7c7a73';
          g.beginPath();
          g.arc(fx, y + h / 2, 9, 0, 7);
          g.fill();
          g.fillStyle = '#2a2a28';
          g.fillRect(fx - 7, y + h / 2 - 1.5, 14, 3);
        }
        g.fillStyle = '#f2f1ea';
        g.fillRect(x0 + w / 2 - 50, y + 12, 100, 20);
        label(
          'STOWAGE ' +
            pick(['L', 'O', 'D', 'P']) +
            Math.floor(1 + rnd() * 6) +
            '-' +
            String(Math.floor(rnd() * 30)).padStart(2, '0'),
          x0 + w / 2,
          y + 27,
          11,
          '#1a1a18',
          'center',
        );
        if (rnd() < 0.7) barcode(x0 + w / 2 - 36, y + h - 44, 72, 26);
      } else if (t === 'vent') {
        label(name, x0 + 16, y + 20, 10);
        g.fillStyle = '#3a3935';
        for (let v = y + 30; v < y + h - 14; v += 9) g.fillRect(x0 + 20, v, w - 40, 4);
      } else if (t === 'velcro') {
        for (let i = 0; i < 2 + Math.floor(rnd() * 4); i++) {
          const vx = x0 + 14 + rnd() * (w - 60),
            vy = y + 10 + rnd() * Math.max(1, h - 50);
          g.fillStyle = '#4b4a47';
          g.fillRect(vx, vy, 26 + rnd() * 20, 22 + rnd() * 12);
        }
        if (rnd() < 0.5) barcode(x0 + w - 86, y + 10, 70, 24);
      } else if (t === 'conn') {
        label(name, x0 + 16, y + 20, 10);
        const n = 3 + Math.floor(rnd() * 3);
        for (let i = 0; i < n; i++) {
          const cx = x0 + 28 + (i * (w - 56)) / (n - 1),
            cy = y + h / 2 + 6;
          g.fillStyle = '#5f5e58';
          g.beginPath();
          g.arc(cx, cy, 11, 0, 7);
          g.fill();
          g.fillStyle = '#1f1f1d';
          g.beginPath();
          g.arc(cx, cy, 6, 0, 7);
          g.fill();
          label('J' + (i + 1), cx, cy + 24, 9, '#222', 'center');
        }
      } else {
        // a caution band, and a fire port
        g.save();
        g.beginPath();
        g.rect(x0 + 10, y + 12, w - 20, 16);
        g.clip();
        for (let s = -20; s < w; s += 16) {
          g.fillStyle = '#e1b82a';
          g.fillRect(x0 + s, y + 12, 8, 16);
        }
        g.globalCompositeOperation = 'destination-over';
        g.fillStyle = '#1b1b1b';
        g.fillRect(x0 + 10, y + 12, w - 20, 16);
        g.restore();
        label('CAUTION  ' + pick(['HOT SURFACE', 'PINCH POINT', 'HIGH PRESSURE']), x0 + 14, y + 46, 11);
        g.strokeStyle = '#b3261e';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(x0 + w - 36, y + h / 2 + 12, 14, 0, 7);
        g.stroke();
        g.fillStyle = '#1b1b1b';
        g.beginPath();
        g.arc(x0 + w - 36, y + h / 2 + 12, 5, 0, 7);
        g.fill();
        label('FIRE PORT', x0 + w - 36, y + h / 2 + 40, 9, '#b3261e', 'center');
      }
      y += h;
    }
    // handling marks and scuffs
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(${rnd() < 0.5 ? '40,38,34' : '255,255,250'},${rnd() * 0.07})`;
      g.fillRect(X + rnd() * CW, Y + rnd() * CH, 1 + rnd() * 5, 1 + rnd() * 5);
    }
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function cabin(room, weld) {
  const pos = [],
    uv = [],
    nor = [];
  // a rack face: centre c, half-vectors u (across) and v (up the face), painted as cell k
  const face = (c, u, v, k, flip = false) => {
    const x0 = ((k % COLS) * CW) / (CW * COLS),
      x1 = x0 + 1 / COLS,
      y1 = 1 - (Math.floor(k / COLS) * CH) / (CH * ROWS),
      y0 = y1 - 1 / ROWS,
      P = (a, b) => [c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b, c[2] + u[2] * a + v[2] * b],
      n = new T.Vector3(...u)
        .cross(new T.Vector3(...v))
        .normalize()
        .multiplyScalar(flip ? -1 : 1);
    const q = [
      [P(-1, -1), [x0, y0]],
      [P(1, -1), [x1, y0]],
      [P(1, 1), [x1, y1]],
      [P(-1, -1), [x0, y0]],
      [P(1, 1), [x1, y1]],
      [P(-1, 1), [x0, y1]],
    ];
    for (const [p, t] of q) (pos.push(...p), uv.push(...t), nor.push(n.x, n.y, n.z));
  };
  const POST = [0.6, 0.6, 0.58],
    RAIL = [0.36, 0.47, 0.62],
    BAG = [0.78, 0.76, 0.69],
    STRAP = [0.32, 0.34, 0.38],
    GREY = [0.5, 0.505, 0.5];
  const Z = [-1.25, -0.7, -0.15, 0.4, 0.95, 1.5, 1.85];
  let k = 0;
  for (let i = 0; i < Z.length - 1; i++) {
    const zc = (Z[i] + Z[i + 1]) / 2,
      hz = (Z[i + 1] - Z[i]) / 2 - 0.012;
    // walls: the face looks inwards
    face([-0.98, 0.03, zc], [0, 0, -hz], [0, 0.69, 0], k++ % 16, true);
    face([0.98, 0.03, zc], [0, 0, hz], [0, 0.69, 0], k++ % 16, true);
    // ceiling and floor
    face([0, 1.0, zc], [-0.7, 0, 0], [0, 0, -hz], k++ % 16, true);
    face([0, -0.95, zc], [0.7, 0, 0], [0, 0, -hz], k++ % 16, true);
    // a post between bays, standing proud, on every face
    for (const z of [Z[i]]) {
      weld.box(null, -0.965, 0.03, z, 0.04, 1.4, 0.03, POST);
      weld.box(null, 0.965, 0.03, z, 0.04, 1.4, 0.03, POST);
      weld.box(null, 0, 0.985, z, 1.42, 0.04, 0.03, POST);
      weld.box(null, 0, -0.935, z, 1.42, 0.04, 0.03, POST);
    }
    // handrails on both walls and the ceiling
    if (i > 0 && i < 5)
      for (const [x, y, ax] of [
        [-0.93, 0.4, 0],
        [0.93, 0.4, 0],
        [-0.93, -0.36, 0],
        [0.93, -0.36, 0],
        [-0.38, 0.95, 1],
        [0.38, 0.95, 1],
      ]) {
        const L = Math.min(0.4, hz * 1.4);
        weld.box(null, x, y, zc, 0.026, 0.026, L, RAIL);
        for (const s of [-1, 1]) {
          const out = ax ? [0, 0.025] : [Math.sign(x) * 0.025, 0];
          weld.box(null, x + out[0], y + out[1], zc + (s * L) / 2.4, ax ? 0.02 : 0.05, ax ? 0.05 : 0.02, 0.02, RAIL);
        }
      }
  }
  // the bulkheads: racks across the front, and round the hatch at the back
  for (let i = 0; i < 4; i++) face([-0.735 + i * 0.49, 0.03, -1.245], [0.235, 0, 0], [0, 0.69, 0], (k++ + 5) % 16);
  for (const x of [-0.74, 0.74]) face([x, 0.03, 1.845], [-0.22, 0, 0], [0, 0.69, 0], k++ % 16);
  // plain bulkhead behind everything, so no corner shows through
  weld.box(null, 0, 0.03, -1.265, 2.0, 2.0, 0.01, GREY);
  weld.box(null, 0, 0.03, 1.865, 2.0, 2.0, 0.01, GREY);
  weld.box(null, 0, 0.84, 1.845, 1.0, 0.32, 0.02, GREY);
  weld.box(null, 0, -0.8, 1.845, 1.0, 0.3, 0.02, GREY);
  // the hatch: square, rounded, with its handle and pressure gauge
  for (const [x, y, w, h] of [
    [0, 0.6, 0.98, 0.1],
    [0, -0.56, 0.98, 0.1],
    [-0.46, 0.02, 0.1, 1.2],
    [0.46, 0.02, 0.1, 1.2],
  ])
    weld.box(null, x, y, 1.82, w, h, 0.06, [0.72, 0.71, 0.67]);
  weld.box(null, 0, 0.02, 1.835, 0.82, 1.06, 0.02, [0.62, 0.62, 0.6]);
  weld.box(null, 0.3, -0.25, 1.8, 0.05, 0.22, 0.05, [0.2, 0.2, 0.21]);
  // the corners, cut off at 45 degrees, carrying cables and the lights
  const LED = [];
  for (const [sx, sy] of [
    [-1, 1],
    [1, 1],
    [-1, -1],
    [1, -1],
  ]) {
    const cx = sx * 0.84,
      cy = sy > 0 ? 0.86 : -0.81;
    weld.box(null, cx, cy, 0.3, 0.4, 0.02, 3.1, [0.44, 0.445, 0.44], 0, -sx * sy * (Math.PI / 4));
    if (sy > 0) {
      const m = new T.Mesh(new T.BoxGeometry(0.06, 0.008, 2.6), new T.MeshBasicMaterial({ color: 0xfff4e4 }));
      m.position.set(cx - sx * 0.035, cy - 0.035, 0.35);
      m.rotation.z = -sx * sy * (Math.PI / 4);
      room.add(m);
      LED.push(m);
    }
    // a bundle of cables down each corner, tied, sagging a little between ties
    const cols = [
      [0.1, 0.1, 0.11],
      [0.55, 0.55, 0.53],
      [0.85, 0.84, 0.8],
      [0.15, 0.17, 0.22],
      [0.62, 0.36, 0.12],
    ];
    for (let j = 0; j < 5; j++) {
      const off = (j - 2) * 0.016,
        pts = [];
      for (let z = -1.2; z <= 1.81; z += 0.25) {
        const sag = Math.sin(z * 9 + j) * 0.008;
        pts.push([cx - sx * 0.05 + off * 0.7 * sy, cy - sy * 0.05 + off * 0.7 * -sx + sag, z]);
      }
      hose(weld, pts, 0.007, cols[j], 0, 0);
    }
    for (let z = -1.05; z < 1.8; z += 0.5)
      weld.box(null, cx - sx * 0.05, cy - sy * 0.05, z, 0.1, 0.012, 0.012, [0.1, 0.1, 0.1], 0, -sx * sy * (Math.PI / 4));
  }
  // cargo bags, strapped where they fit
  for (const [x, y, z, w, h, d, r] of [
    [-0.32, 0.86, 1.25, 0.44, 0.2, 0.38, 0.05],
    [0.3, 0.87, 1.55, 0.4, 0.18, 0.4, -0.04],
    [-0.83, -0.25, 1.25, 0.22, 0.42, 0.5, 0],
    [0.82, -0.45, 1.05, 0.24, 0.36, 0.42, 0.04],
    [0.42, -0.84, 1.3, 0.4, 0.18, 0.5, 0.02],
    [0.85, 0.5, 1.4, 0.2, 0.3, 0.36, -0.05],
  ]) {
    weld.box(null, x, y, z, w, h, d, [BAG[0] - r, BAG[1] - r, BAG[2] - r]);
    weld.box(null, x, y, z - d * 0.25, w + 0.01, h + 0.01, 0.03, STRAP);
    weld.box(null, x, y, z + d * 0.25, w + 0.01, h + 0.01, 0.03, STRAP);
  }
  // kit you would find in any module: an extinguisher, a first-aid box, a closed laptop on velcro
  weld.tube(null, -0.88, -0.5, -1.02, 0.045, 0.32, [0.62, 0.08, 0.07], 12);
  weld.box(null, -0.92, -0.18, -0.55, 0.08, 0.2, 0.3, [0.9, 0.89, 0.86]);
  weld.box(null, -0.875, -0.18, -0.55, 0.012, 0.03, 0.12, [0.75, 0.08, 0.06]);
  weld.box(null, -0.875, -0.18, -0.55, 0.012, 0.11, 0.035, [0.75, 0.08, 0.06]);
  weld.box(null, 0.93, 0.32, 0.35, 0.03, 0.24, 0.34, [0.12, 0.12, 0.13]);
  // the seat: a moulded liner on a frame, with straps
  const SEAT = [0.28, 0.3, 0.34];
  weld.box(null, 0, -0.78, 0.14, 0.5, 0.08, 0.52, SEAT);
  weld.box(null, 0, -0.3, 0.36, 0.5, 0.9, 0.08, SEAT, -0.12);
  weld.box(null, 0, 0.2, 0.43, 0.3, 0.2, 0.08, SEAT, -0.12);
  for (const m of [-1, 1]) {
    weld.box(null, m * 0.27, -0.6, 0.12, 0.05, 0.14, 0.46, [0.22, 0.23, 0.26]);
    weld.box(null, m * 0.12, -0.3, 0.31, 0.05, 0.85, 0.012, [0.12, 0.13, 0.16], -0.12);
  }
  weld.box(null, 0, -0.9, 0.25, 0.6, 0.06, 0.7, [0.3, 0.31, 0.3]);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  const racks = new T.Mesh(g, new T.MeshLambertMaterial({ map: paint(), side: T.DoubleSide }));
  room.add(racks);
  return { LED };
}
