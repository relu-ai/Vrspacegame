// What makes it a place somebody works in: ribbed hoses, crumpled foil, a rail to hold, lamps, scuffed paint.
import { T } from './kit.js';
const TAU = Math.PI * 2;
// scuffs and grime, worked out from where each bit of metal is, so there are no pictures to load
let grain = null;
function speckle() {
  if (grain) return grain;
  const N = 128,
    d = new Uint8Array(N * N * 4);
  let s = 5;
  for (let i = 0; i < d.length; i++) d[i] = ((s = (s * 16807) % 2147483647) / 2147483647) * 255;
  grain = new T.DataTexture(d, N, N);
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.magFilter = T.LinearFilter;
  grain.minFilter = T.LinearMipmapLinearFilter;
  grain.generateMipmaps = true;
  grain.needsUpdate = true;
  return grain;
}
export function worn(material, depth = 1) {
  material.onBeforeCompile = (s) => {
    s.uniforms.grain = { value: speckle() };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vAt;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvec2 at=position.xy+position.z*vec2(.83,.37);vAt=vec4(at*.075,at*vec2(1.25,.3));',
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vAt;uniform sampler2D grain;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
{float a=texture2D(grain,vAt.xy).r,b=texture2D(grain,vAt.zw).g;
diffuseColor.rgb*=mix(1.,.5+.7*a+.2*b,${depth.toFixed(2)});
diffuseColor.rgb+=.09*smoothstep(.82,.9,b)*smoothstep(.5,.75,a);}`,
      );
  };
  return material;
}
// a hose with ribs, hung through some points
export function hose(weld, pts, r, col, rib = 0.012, deep = 0.16) {
  const path = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))),
    len = path.getLength(),
    n = Math.round(rib ? (len / rib) * 2 : 28),
    g = new T.TubeGeometry(path, n, r, 9, false),
    P = g.attributes.position,
    c = new T.Vector3();
  if (rib)
    for (let i = 0; i <= n; i++) {
      path.getPointAt(i / n, c);
      const k = i % 2 ? 1 - deep : 1;
      for (let j = 0; j <= 9; j++) {
        const q = i * 10 + j;
        P.setXYZ(q, c.x + (P.getX(q) - c.x) * k, c.y + (P.getY(q) - c.y) * k, c.z + (P.getZ(q) - c.z) * k);
      }
    }
  const f = g.toNonIndexed();
  if (rib) f.computeVertexNormals();
  weld.put(f, col);
}
// insulation: a crumpled sheet that glitters as you move your head
export function foil(parent, sheets) {
  const A = [];
  let s = 11;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const { o, u, v, nu, nv, lump = 0.016 } of sheets) {
    const at = [];
    const N = new T.Vector3(...u).cross(new T.Vector3(...v)).normalize();
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const a = (i + (r() - 0.5) * 0.8) / nu,
          b = (j + (r() - 0.5) * 0.8) / nv,
          h = (r() - 0.5) * 2 * lump;
        at.push([0, 1, 2].map((k) => o[k] + u[k] * a + v[k] * b + N.getComponent(k) * h));
      }
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const q = j * (nu + 1) + i;
        for (const k of [q, q + 1, q + nu + 2, q, q + nu + 2, q + nu + 1]) A.push(...at[k]);
      }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(A, 3));
  g.computeVertexNormals();
  const m = new T.Mesh(
    g,
    new T.MeshPhongMaterial({ color: 0x160f07, specular: 0x8a6a34, shininess: 30, side: T.DoubleSide, flatShading: true }),
  );
  m.frustumCulled = false;
  m.renderOrder = 1; // last of the solid things, so what is hidden costs nothing
  parent.add(m);
}
// little lit windows. All of them are one draw, and every one of them means something
export function Keys(parent, list) {
  const m = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial(), list.length),
    M = new T.Matrix4(),
    c = new T.Color();
  list.forEach(([P, x, y, w, h, z = 0.003], i) => {
    M.compose(new T.Vector3(...P.at(x, y, z)), P.q, new T.Vector3(w, h, 0.006));
    m.setMatrixAt(i, M);
    m.setColorAt(i, c.setRGB(0, 0, 0));
  });
  m.frustumCulled = false;
  parent.add(m);
  return {
    set: (i, k, a) => m.setColorAt(i, c.setRGB(k[0] * a, k[1] * a, k[2] * a)),
    end: () => (m.instanceColor.needsUpdate = true),
  };
}
// the fittings themselves
export function dress(weld, parent, F, { HULL, STEEL, KNOB }) {
  const RUBBER = [0.055, 0.055, 0.06],
    CANVAS = [0.3, 0.29, 0.27],
    RUST = [0.2, 0.09, 0.045];
  // the rail. It is bolted to the frame behind, clear of the keys
  hose(
    weld,
    [
      [-0.44, 0.4, -0.86],
      [-0.435, 0.385, -0.66],
      [-0.39, 0.378, -0.6],
      [0, 0.376, -0.59],
      [0.39, 0.378, -0.6],
      [0.435, 0.385, -0.66],
      [0.44, 0.4, -0.86],
    ],
    0.0125,
    STEEL,
    0,
  );
  for (const m of [-1, 1]) {
    // hoses: they come out of the dark, pass between the panels, and go somewhere
    hose(
      weld,
      [
        [m * 1.0, 0.5, 0.1],
        [m * 0.92, 0.28, -0.3],
        [m * 0.74, 0.22, -0.62],
        [m * 0.6, 0.06, -0.86],
        [m * 0.5, -0.2, -0.95],
      ],
      0.036,
      RUBBER,
    );
    hose(
      weld,
      [
        [m * 1.05, 0.2, 0.3],
        [m * 0.95, 0.3, -0.15],
        [m * 0.8, 0.34, -0.52],
        [m * 0.63, 0.3, -0.8],
        [m * 0.5, 0.36, -1.1],
      ],
      0.024,
      RUST,
      0.009,
    );
    hose(
      weld,
      [
        [m * 0.95, -0.62, 0.3],
        [m * 0.76, -0.56, -0.1],
        [m * 0.5, -0.47, -0.4],
        [m * 0.44, -0.3, -0.66],
        [m * 0.6, -0.12, -0.95],
      ],
      0.03,
      m > 0 ? CANVAS : RUBBER,
      0.014,
      0.1,
    );
    for (let i = 0; i < 4; i++)
      hose(
        weld,
        [
          [m * (0.42 + i * 0.03), 0.62, -0.75],
          [m * (0.5 + i * 0.022), 0.46 - i * 0.02, -0.7],
          [m * (0.565 + i * 0.012), 0.3, -0.73 + i * 0.01],
          [m * (0.6 + i * 0.01), -0.3 - i * 0.04, -0.82],
        ],
        0.0055,
        i === 1 ? RUST : i === 2 ? CANVAS : RUBBER,
        0,
      );
    // the lamp housings
    weld.box(F, m * 0.572, 0.02, -0.004, 0.034, 0.36, 0.02, KNOB);
    for (const y of [-0.16, 0.2]) weld.box(F, m * 0.572, y, 0.006, 0.04, 0.02, 0.022, STEEL);
  }
  hose(
    weld,
    [
      [-0.5, -0.5, -0.75],
      [-0.2, -0.28, -0.72],
      [0.15, -0.3, -0.73],
      [0.5, -0.55, -0.75],
    ],
    0.02,
    RUBBER,
    0.01,
  );
  foil(parent, [
    { o: [-1.0, -0.75, -1.02], u: [2.0, 0, 0], v: [0, 1.5, 0.05], nu: 92, nv: 66, lump: 0.011 },
    { o: [-0.62, -0.62, -0.62], u: [1.24, 0, 0], v: [0, 0.3, -0.3], nu: 62, nv: 18, lump: 0.009 },
    { o: [-0.98, -0.8, 0.3], u: [0.02, 0, -1.35], v: [0, 1.15, 0], nu: 62, nv: 52, lump: 0.011 },
    { o: [0.98, -0.8, 0.3], u: [-0.02, 0, -1.35], v: [0, 1.15, 0], nu: 62, nv: 52, lump: 0.011 },
  ]);
}
