// The parts bin: lines, letters, and metal.
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const FONT = '"Share Tech Mono",ui-monospace,monospace';
// lines with real width, all in one draw
function Lines(n, parent) {
  const a = new Float32Array(n * 3),
    b = new Float32Array(n * 3),
    c = new Float32Array(n * 4),
    d = new Float32Array(n),
    g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const A = [
    ['p', a, 3],
    ['q', b, 3],
    ['col', c, 4],
    ['wd', d, 1],
  ].map(([k, x, s]) => {
    const t = new T.InstancedBufferAttribute(x, s).setUsage(T.DynamicDrawUsage);
    g.setAttribute(k, t);
    return t;
  });
  const m = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      vertexShader:
        'attribute vec3 p,q;attribute vec4 col;attribute float wd;varying vec4 c;void main(){vec3 a=(modelViewMatrix*vec4(p,1.)).xyz,b=(modelViewMatrix*vec4(q,1.)).xyz,v=mix(a,b,position.x),s=cross(b-a,v);float l=length(s);s=l>1e-9?s/l:vec3(0.,1.,0.);v+=s*position.y*.5*max(wd,-v.z*.0009);c=col;gl_Position=projectionMatrix*vec4(v,1.);}',
      fragmentShader: 'varying vec4 c;void main(){gl_FragColor=c;}',
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 4;
  parent.add(m);
  let i = 0;
  return {
    start: () => (i = 0),
    add(u, v, k, al = 1, w = 0.001) {
      if (i >= n || al <= 0) return;
      a.set(u, i * 3);
      b.set(v, i * 3);
      c.set(k, i * 4);
      c[i * 4 + 3] = al;
      d[i++] = w;
    },
    end() {
      g.instanceCount = i;
      for (const t of A) {
        t.clearUpdateRanges();
        t.addUpdateRange(0, i * t.itemSize);
        t.needsUpdate = true;
      }
    },
  };
}
// letters: one texture of the whole alphabet, each letter a small card lying on whatever surface it is written on
let atlas = null;
function letters() {
  if (atlas) return atlas;
  const e = document.createElement('canvas'),
    W = 40,
    H = 72;
  e.width = W * 16;
  e.height = H * 6;
  const g = e.getContext('2d');
  g.font = '64px ' + FONT;
  g.fillStyle = '#fff';
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  for (let i = 0; i < 96; i++)
    g.fillText(i === 95 ? '°' : String.fromCharCode(32 + i), (i % 16) * W + W / 2, ((i / 16) | 0) * H + H / 2 + 2);
  atlas = new T.CanvasTexture(e);
  atlas.flipY = false;
  atlas.generateMipmaps = true;
  atlas.minFilter = T.LinearMipmapLinearFilter;
  atlas.anisotropy = 4;
  return atlas;
}
function Glyphs(n, parent, glow) {
  const o = new Float32Array(n * 3),
    r = new Float32Array(n * 3),
    u = new Float32Array(n * 3),
    k = new Float32Array(n),
    c = new Float32Array(n * 4),
    g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const A = [
    ['o', o, 3],
    ['r', r, 3],
    ['u', u, 3],
    ['k', k, 1],
    ['col', c, 4],
  ].map(([name, x, s]) => {
    const t = new T.InstancedBufferAttribute(x, s).setUsage(T.DynamicDrawUsage);
    g.setAttribute(name, t);
    return t;
  });
  const m = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: glow ? T.AdditiveBlending : T.NormalBlending,
      uniforms: { t: { value: letters() }, lit: { value: 1 } },
      vertexShader:
        'attribute vec3 o,r,u;attribute float k;attribute vec4 col;varying vec2 v;varying vec4 c;void main(){c=col;v=(vec2(mod(k,16.),floor(k/16.))+vec2(position.x,1.-position.y))/vec2(16.,6.);gl_Position=projectionMatrix*modelViewMatrix*vec4(o+r*position.x+u*position.y,1.);}',
      fragmentShader:
        'uniform sampler2D t;uniform float lit;varying vec2 v;varying vec4 c;void main(){float a=texture2D(t,v).a*c.a;if(a<.02)discard;gl_FragColor=vec4(c.rgb*lit,a);}',
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 4;
  parent.add(m);
  let i = 0;
  return {
    m,
    start: () => (i = 0),
    // P: a surface (see Panel). h: height of the letters in metres. align: 0 left, .5 middle, 1 right
    write(P, text, x, y, h, col, al = 1, align = 0, z = 0.0015) {
      const t = String(text),
        w = h * 0.556;
      x -= t.length * w * align;
      for (const ch of t) {
        const q = ch === '°' ? 95 : ch.charCodeAt(0) - 32;
        if (q > 0 && q < 96 && i < n) {
          o.set(P.at(x, y - h, z), i * 3); // y is the top of the letters
          r.set([P.X[0] * w, P.X[1] * w, P.X[2] * w], i * 3);
          u.set([P.Y[0] * h, P.Y[1] * h, P.Y[2] * h], i * 3);
          k[i] = q;
          c.set(col, i * 4);
          c[i * 4 + 3] = al;
          i++;
        }
        x += w;
      }
    },
    end() {
      g.instanceCount = i;
      for (const t of A) {
        t.clearUpdateRanges();
        t.addUpdateRange(0, i * t.itemSize);
        t.needsUpdate = true;
      }
    },
  };
}
// a flat surface somewhere in the room: x to the right, y up it, z out towards you
function Panel(pos, pitch, yaw) {
  const q = new T.Quaternion().setFromEuler(new T.Euler(pitch, yaw, 0, 'YXZ')),
    v = (x, y, z) => new T.Vector3(x, y, z).applyQuaternion(q).toArray(),
    X = v(1, 0, 0),
    Y = v(0, 1, 0),
    Z = v(0, 0, 1),
    m = new T.Matrix4().compose(new T.Vector3(...pos), q, new T.Vector3(1, 1, 1));
  return {
    X,
    Y,
    Z,
    q,
    m,
    pos,
    at: (x, y, z = 0) => [0, 1, 2].map((i) => pos[i] + X[i] * x + Y[i] * y + Z[i] * z),
    // a point in the room, as this surface sees it
    to: (p) => {
      const d = [p[0] - pos[0], p[1] - pos[1], p[2] - pos[2]];
      return [X, Y, Z].map((a) => a[0] * d[0] + a[1] * d[1] + a[2] * d[2]);
    },
  };
}
// metal: everything that never moves is welded into one mesh
function Weld() {
  const parts = [],
    put = (g, col, M) => {
      g = g.index ? g.toNonIndexed() : g;
      g.deleteAttribute('uv');
      const n = g.attributes.position.count,
        c = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) c.set(col, i * 3);
      g.setAttribute('color', new T.BufferAttribute(c, 3));
      if (M) g.applyMatrix4(M);
      parts.push(g);
    };
  const mat = (P, x, y, z, rx = 0, rz = 0) =>
    (P ? P.m.clone() : new T.Matrix4()).multiply(
      new T.Matrix4().compose(
        new T.Vector3(x, y, z),
        new T.Quaternion().setFromEuler(new T.Euler(rx, 0, rz)),
        new T.Vector3(1, 1, 1),
      ),
    );
  return {
    put,
    box: (P, x, y, z, w, h, d, col, rx, rz) => put(new T.BoxGeometry(w, h, d), col, mat(P, x, y, z, rx, rz)),
    tube: (P, x, y, z, r, d, col, seg = 20, r2 = r) =>
      put(new T.CylinderGeometry(r2, r, d, seg), col, mat(P, x, y, z, Math.PI / 2)),
    // a plate with rounded corners, a bevel, and any number of rectangular holes
    plate(P, w, h, d, col, holes = [], r = 0.014, x0 = 0, y0 = 0, z0 = 0) {
      const s = new T.Shape(),
        round = (s, x, y, w, h, r) => {
          s.moveTo(x + r, y);
          s.lineTo(x + w - r, y);
          s.quadraticCurveTo(x + w, y, x + w, y + r);
          s.lineTo(x + w, y + h - r);
          s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
          s.lineTo(x + r, y + h);
          s.quadraticCurveTo(x, y + h, x, y + h - r);
          s.lineTo(x, y + r);
          s.quadraticCurveTo(x, y, x + r, y);
        };
      round(s, -w / 2, -h / 2, w, h, r);
      for (const [hx, hy, hw, hh] of holes) {
        const p = new T.Path();
        round(p, hx - hw / 2, hy - hh / 2, hw, hh, 0.008);
        s.holes.push(p);
      }
      put(
        new T.ExtrudeGeometry(s, {
          depth: d,
          bevelEnabled: true,
          bevelSize: 0.0025,
          bevelThickness: 0.0025,
          bevelSegments: 2,
          curveSegments: 5,
        }),
        col,
        mat(P, x0, y0, z0 - d - 0.0025),
      );
    },
    done(parent, material) {
      const g = mergeGeometries(parts);
      const m = new T.Mesh(g, material);
      m.frustumCulled = false;
      parent.add(m);
      return m;
    },
  };
}
export { T, FONT, Lines, Glyphs, Panel, Weld };
