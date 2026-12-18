import * as T from 'three';
import {
  tgo,
  GAIN,
  MODES,
  fly,
  launch,
  nextD,
  KM,
  G,
  K,
  L3,
  dot3,
  sub,
  mad,
  mul,
  push,
  len,
  make,
  revive,
  step,
  clear,
  ray,
  helm,
  brakes,
  QUIET,
  haze,
  DUST,
  BLAST,
  seenFrom,
  burst,
  fill,
  HULLS,
  burn,
  aspect,
} from './sim.js';
import { arrive, hunt, FOE, carries } from './enemy.js';
import { GUN } from './guns.js';
import { brief, job, threat, JOB } from './mission.js';
import { SEAT, pilot, leverFor } from './cockpit.js';
import { apply, now as tuned } from './tune.js';
// the numbers you have changed on the tuning page, if any. It can be open in another tab while you play
apply(tuned().set);
addEventListener('storage', () => apply(tuned().set));
// Two games are built from this file: the one you hold in your hands, and (FPV) the one you sit inside
const FPV = __FPV__;
const TAU = Math.PI * 2,
  V = (a) => new T.Vector3(a[0], a[1], a[2]),
  fib = (n) =>
    Array.from({ length: n }, (_, i) => {
      const y = 1 - (2 * (i + 0.5)) / n,
        r = Math.sqrt(1 - y * y),
        a = i * 2.39996;
      return [Math.cos(a) * r, y, Math.sin(a) * r];
    });
// Rocks are grey, you and your instruments are orange, hunters and everything they send are RED, and the job is GREEN
const INK = [1, 0.6, 0.16],
  DIM = [0.72, 0.36, 0.08],
  PALE = [0.95, 0.5, 0.12],
  WARN = [1, 0.86, 0.58],
  RED = [1, 0.13, 0.1],
  GREEN = [0.25, 1, 0.45];
// ---------- scene
const ren = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
ren.setClearColor(0x05040b);
ren.xr.enabled = true;
ren.xr.setReferenceSpaceType('local');
ren.xr.setFramebufferScaleFactor(1.4);
document.body.prepend(ren.domElement);
const el = ren.domElement;
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(62, 1, FPV ? 0.05 : 0.02, FPV ? 2600 : 60);
scene.add(cam);
const SHIP = FPV ? new T.Vector3() : new T.Vector3(0, -0.12, -0.68),
  RAD = FPV ? 2600 : 7.4,
  NK = FPV ? '.00003' : '2.2', // how a flash fades with distance in metres
  RING = 0.12,
  EX = 1.6,
  FULL = RING / Math.pow(0.4, 1 / EX); // metres: display centre and size, 4 g ring, 10 g pull
const pit = new T.Group(),
  tank = new T.Group();
scene.add(pit);
pit.add(tank);
tank.position.copy(SHIP);
let zoom = FPV ? 4 : 0.0155;
const MYSIZE = HULLS.you.size, // length, width and height in world units: about 200 m long
  FOESIZE = HULLS.hunter.size; // about 2 km long
tank.scale.setScalar(zoom); // metres per km
const centre = new T.Vector3();
// ---------- shaders
const clip = { uC: { value: centre }, uR: { value: RAD } };
const FADE = 'uniform vec3 uC;uniform float uR;float edge(vec3 w){return uR>0.?(1.-smoothstep(uR*.72,uR,distance(w,uC))):1.;}';
const ROWS = 512,
  FMAX = 512,
  NEVER = 1e6,
  seenAt = new Float32Array(FMAX * ROWS).fill(NEVER),
  seenTex = new T.DataTexture(seenAt, FMAX, ROWS, T.RedFormat, T.FloatType);
seenTex.needsUpdate = true;
const RNG = (s) => () => {
  s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5) | 0;
  s ^= s >>> 13;
  return (s >>> 0) / 4294967296;
};
const LOOK = [
  [0.31, 0.32, 0.34],
  [0.8, 0.82, 0.87],
  [0.56, 0.58, 0.62],
  [0.66, 0.68, 0.72],
  [0.4, 0.41, 0.44],
]; // rock greys: dull, bright, and three between
const shapes = Array.from({ length: 9 }, (_, n) => {
  const R = RNG(n * 7919 + 11);
  for (let i = 0; i < 5; i++) R();
  const geo = new T.IcosahedronGeometry(1, 4),
    P = geo.attributes.position,
    q = [R() * 6, R() * 6, R() * 6, R() * 6],
    cuts = Array.from({ length: 11 }, () => {
      const y = R() * 2 - 1,
        a = R() * TAU,
        k = Math.sqrt(1 - y * y);
      return [Math.cos(a) * k, y, Math.sin(a) * k, 0.66 + R() * 0.22];
    }),
    st = [1 + R() * 0.12, 0.72 + R() * 0.3, 0.82 + R() * 0.2];
  for (let i = 0; i < P.count; i++) {
    const l = len(P.getX(i), P.getY(i), P.getZ(i)),
      x = P.getX(i) / l,
      y = P.getY(i) / l,
      z = P.getZ(i) / l;
    let d =
      1 +
      0.17 * Math.sin(2.6 * x + q[0]) * Math.cos(2.3 * y + q[1]) +
      0.1 * Math.sin(4.4 * z + q[2] + 2 * x) +
      0.05 * Math.sin(8 * y + 6 * x + q[3]);
    for (const c of cuts) {
      const k = x * c[0] + y * c[1] + z * c[2];
      if (k > 0.2) d = Math.min(d, c[3] / k);
    }
    P.setXYZ(i, x * d * st[0], y * d * st[1], z * d * st[2]);
  }
  const F = P.count / 3,
    v = (i) => [P.getX(i), P.getY(i), P.getZ(i)],
    faces = [],
    fid = new Float32Array(P.count),
    shade = new Float32Array(P.count);
  let area = 0;
  for (let f = 0; f < F; f++) {
    const a = v(f * 3),
      b = v(f * 3 + 1),
      c = v(f * 3 + 2),
      u = sub(b, a),
      w = sub(c, a);
    let m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const A = L3(m) / 2;
    m = mul(m, 1 / (2 * A || 1));
    const o = mul([a[0] + b[0] + c[0], a[1] + b[1] + c[1], a[2] + b[2] + c[2]], 1 / 3);
    faces.push({ a, b, c, n: m, o, A });
    area += A;
    for (let i = 0; i < 3; i++) {
      fid[f * 3 + i] = f;
      shade[f * 3 + i] = 0.5 + 0.3 * m[1] + 0.2 * m[0];
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', P);
  g.setAttribute('f', new T.BufferAttribute(fid, 1));
  g.setAttribute('h', new T.BufferAttribute(shade, 1));
  // what it is made of, in patches
  const t0 = R() * 9,
    warm = n % 4 !== 3,
    hue = (p) => {
      const a = Math.sin(p[0] * 2.3 + t0) + Math.sin(p[1] * 3.1 + t0 * 1.7) + Math.sin(p[2] * 2.7 + t0 * 0.6),
        b = Math.sin(p[0] * 5 + p[1] * 4 + t0 * 2.2);
      return a > 0.35 && warm ? (b > -0.1 ? 2 : 3) : a < -1.55 ? 4 : b > 0.6 ? 1 : 0;
    };
  const lp = [],
    lf = [],
    lc = [],
    add = (a, b, f, c, k) => {
      lp.push(...a, ...b);
      lf.push(f, f);
      for (let i = 0; i < 2; i++) lc.push(c[0] * k, c[1] * k, c[2] * k);
    };
  // folds between facets
  const E = new Map(),
    key = (p) => p.map((x) => Math.round(x * 1e3)).join();
  faces.forEach((f, i) => {
    for (const [a, b] of [
      [f.a, f.b],
      [f.b, f.c],
      [f.c, f.a],
    ]) {
      const ka = key(a),
        kb = key(b),
        k = ka < kb ? ka + '|' + kb : kb + '|' + ka,
        o = E.get(k);
      if (!o) E.set(k, [i, a, b]);
      else {
        const d = dot3(f.n, faces[o[0]].n);
        if (d < 0.985) add(o[1], o[2], i, LOOK[hue(o[1]) > 1 ? hue(o[1]) : 1], Math.min(0.85, 0.16 + (1 - d) * 2.6));
      }
    }
  });
  const folds = lp.length / 3;
  // dashes laid along level scan lines
  const cum = [];
  let t = 0;
  for (const f of faces) {
    t += f.A / area;
    cum.push(t);
  }
  const N = 15000,
    DY = 1 / 58;
  for (let i = 0; i < N; i++) {
    const z = R();
    let lo = 0,
      hi = F - 1;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      cum[m] < z ? (lo = m + 1) : (hi = m);
    }
    const f = faces[lo],
      ys = [f.a[1], f.b[1], f.c[1]],
      y0 = Math.min(...ys),
      y1 = Math.max(...ys);
    let y = (Math.round((y0 + R() * (y1 - y0)) / DY) + 0.5) * DY;
    if (y <= y0 || y >= y1) y = y0 + R() * (y1 - y0);
    const X = [];
    for (const [a, b] of [
      [f.a, f.b],
      [f.b, f.c],
      [f.c, f.a],
    ])
      if ((a[1] - y) * (b[1] - y) < 0) X.push(mad(a, sub(b, a), (y - a[1]) / (b[1] - a[1])));
    if (X.length < 2) continue;
    const d = sub(X[1], X[0]),
      L = L3(d);
    if (L < 1e-4) continue;
    const dl = Math.min(L, 0.014 + R() * 0.024),
      s0 = R() * (L - dl),
      a = mad(X[0], d, s0 / L),
      b = mad(X[0], d, (s0 + dl) / L),
      c = hue(a),
      k = (0.3 + 0.7 * R() * R()) * (c === 0 ? 0.75 : 1) * (0.62 + 0.38 * (0.5 + 0.5 * f.n[1])) * (R() > 0.97 ? 1.6 : 1);
    add(mad(a, f.n, 0.004), mad(b, f.n, 0.004), lo, LOOK[c], k);
  }
  const L = new T.BufferGeometry();
  L.setAttribute('position', new T.Float32BufferAttribute(lp, 3));
  L.setAttribute('f', new T.Float32BufferAttribute(lf, 1));
  L.setAttribute('c', new T.Float32BufferAttribute(lc, 3));
  return { g, L, faces, folds, total: lp.length / 3 };
});
for (const [n, s] of shapes.entries()) {
  const R = RNG(n * 7919 + 11);
  for (let i = 0; i < 5; i++) R();
  const geo = new T.IcosahedronGeometry(1, 2),
    P = geo.attributes.position,
    q = [R() * 6, R() * 6, R() * 6, R() * 6],
    cuts = Array.from({ length: 11 }, () => {
      const y = R() * 2 - 1,
        a = R() * TAU,
        k = Math.sqrt(1 - y * y);
      return [Math.cos(a) * k, y, Math.sin(a) * k, 0.66 + R() * 0.22];
    }),
    st = [1 + R() * 0.12, 0.72 + R() * 0.3, 0.82 + R() * 0.2];
  for (let i = 0; i < P.count; i++) {
    const l = len(P.getX(i), P.getY(i), P.getZ(i)),
      x = P.getX(i) / l,
      y = P.getY(i) / l,
      z = P.getZ(i) / l;
    let d =
      1 +
      0.17 * Math.sin(2.6 * x + q[0]) * Math.cos(2.3 * y + q[1]) +
      0.1 * Math.sin(4.4 * z + q[2] + 2 * x) +
      0.05 * Math.sin(8 * y + 6 * x + q[3]);
    for (const c of cuts) {
      const k = x * c[0] + y * c[1] + z * c[2];
      if (k > 0.2) d = Math.min(d, c[3] / k);
    }
    P.setXYZ(i, x * d * st[0], y * d * st[1], z * d * st[2]);
  }
  const v = (i) => [P.getX(i), P.getY(i), P.getZ(i)],
    F = P.count / 3,
    shade = new Float32Array(P.count),
    E = new Map(),
    key = (p) => p.map((x) => Math.round(x * 1e3)).join();
  for (let f = 0; f < F; f++) {
    const a = v(f * 3),
      b = v(f * 3 + 1),
      c = v(f * 3 + 2),
      u = sub(b, a),
      w = sub(c, a);
    let m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    m = mul(m, 1 / (L3(m) || 1));
    for (let i = 0; i < 3; i++) shade[f * 3 + i] = 0.5 + 0.3 * m[1] + 0.2 * m[0];
    for (const [x, y] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      const ka = key(x),
        kb = key(y),
        k = ka < kb ? ka + '|' + kb : kb + '|' + ka,
        o = E.get(k);
      if (o) o.n2 = m;
      else E.set(k, { x, y, n1: m, n2: m });
    }
  }
  s.far = new T.BufferGeometry();
  s.far.setAttribute('position', P);
  s.far.setAttribute('f', new T.BufferAttribute(new Float32Array(P.count), 1));
  s.far.setAttribute('h', new T.BufferAttribute(shade, 1));
  const p = [],
    n1 = [],
    n2 = [];
  for (const e of E.values()) {
    p.push(...e.x, ...e.y);
    n1.push(...e.n1, ...e.n1);
    n2.push(...e.n2, ...e.n2);
  }
  const L = (s.rim = new T.BufferGeometry());
  L.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  L.setAttribute('f', new T.BufferAttribute(new Float32Array(p.length / 3), 1));
  L.setAttribute('n1', new T.Float32BufferAttribute(n1, 3));
  L.setAttribute('n2', new T.Float32BufferAttribute(n2, 3));
}
const RU = {
    uEye: { value: new T.Vector3() },
    uFoe: { value: new T.Vector4(0, 0, 0, -1) },
    uNuke: { value: new T.Vector4() },
    uBeam: { value: new T.Vector4() },
    modelMatrixF: { value: tank.matrixWorld },
    uBeamD: { value: new T.Vector4(0, 0, 1, 1) },
    uOcc: { value: Array.from({ length: 8 }, () => new T.Vector4()) },
    ...clip,
    uSeen: { value: seenTex },
    uFront: { value: 0 },
    uCycle: { value: 0 },
    uDim: { value: 1 },
    uOld: { value: 0 },
    uLit: { value: 0 },
  },
  INST = `uniform vec4 uFoe;varying vec3 tp;varying float fgone;uniform sampler2D uSeen;uniform float uFront,uCycle,uLit,uOld;varying float lum;float lamp(float d,float k){float L=d<uFront?k:uOld;return mix(mix(.24,.17,smoothstep(15.,250.,d)),1.5,L);}attribute float f;attribute vec3 iP;attribute vec4 iQ;attribute vec4 iK;varying vec3 wp;varying float d,vis,hot,far;
 vec3 place(){vec3 v=position*iK.x;v+=2.*cross(iQ.xyz,cross(iQ.xyz,v)+iQ.w*v);vec3 p=v+iP;tp=p;d=length(p);lum=lamp(d,uLit);fgone=uFoe.w>0.?uFoe.w-distance(p,uFoe.xyz):-999.;float s=iK.y<0.?-iK.y:texelFetch(uSeen,ivec2(int(f+.5),int(iK.y+.5)),0).r;vis=s<uCycle-.5||(s<uCycle+.5&&d<uFront)?1.:0.;hot=iK.z;far=(1.-smoothstep(360.,470.,d))*mix(.13,1.,exp(-max(0.,d-45.)/75.));wp=(modelMatrix*vec4(p,1.)).xyz;return wp;}`;
// a closed dark hull, so you never see the inside or the far side
const solid = new T.ShaderMaterial({
  uniforms: RU,
  side: T.FrontSide,
  polygonOffset: true,
  polygonOffsetFactor: 1.5,
  polygonOffsetUnits: 2,
  vertexShader:
    INST +
    'attribute float h;varying float k,born;void main(){k=h;born=iK.w;gl_Position=projectionMatrix*viewMatrix*vec4(place(),1.);}',
  fragmentShader:
    FADE +
    `uniform vec4 uNuke,uBeam,uBeamD,uOcc[8];varying vec3 tp;uniform mat4 modelMatrixF;varying float fgone;uniform float uFront,uDim;varying vec3 wp;varying float lum,d,vis,hot,far,k,born;float uFoeD(float g){float f=fract(g*1.1);return smoothstep(.5,.72,f)*(1.-smoothstep(.85,1.,f));}void main(){float e=edge(wp)*smoothstep(0.,.06,far),nearEye=length(wp-cameraPosition);if((born>.5&&d>uFront)||e<.02||nearEye<.2+.16*fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5))discard;
    vec3 n=normalize(cross(dFdx(wp),dFdy(wp)));float lit=step(0.,dot(n,uC-wp)),gone=uFront-d;vec3 c=mix(vec3(.024,.025,.027),vec3(.088,.091,.097),clamp(k,0.,1.)*vis)*(.42+1.15*lum);
    // the front: a hard bright edge, then contour lines trailing behind it
    float lead=exp(-abs(gone)*1.7),tail=gone>0.?exp(-gone/11.):0.,lines=smoothstep(.55,.75,fract(d*1.35))*(1.-smoothstep(.85,1.,fract(d*1.35)));c+=lit*(vec3(1.,.78,.45)*lead*.9+vec3(.9,.42,.08)*tail*(.16+.75*lines));
    if(fgone>-4.&&fgone<70.){float d2=uFoeD(fgone),L2=exp(-abs(fgone)*1.2),T2=fgone>0.?exp(-fgone/12.):0.;c+=vec3(1.,.5,.14)*L2*.95+vec3(.9,.36,.06)*T2*(.2+.8*d2);}
    // its searchlight where it lands on rock, shadowed by whatever stands in front
    if(uBeam.w>0.){vec3 q=tp-uBeam.xyz;float m=length(q);q/=m;float a=acos(clamp(dot(q,uBeamD.xyz),-1.,1.))/uBeamD.w;if(a<1.&&m<uBeam.w){float on=1.;for(int i=0;i<8;i++){vec4 o=uOcc[i];vec3 e=o.xyz-uBeam.xyz;float t=dot(e,q);if(o.w>0.&&t>0.&&t<m&&distance(tp,o.xyz)>o.w*1.35&&length(e-q*t)<o.w*.97)on=0.;}
      vec3 l=normalize((modelMatrixF*vec4(uBeam.xyz,1.)).xyz-wp),nn=dot(n,cameraPosition-wp)<0.?-n:n;float g=max(0.,dot(nn,l));c+=on*smoothstep(0.,.12,g)*vec3(1.,.13,.08)*(.28+.5*g+.75*smoothstep(.82,.97,a))*(1.-.5*m/uBeam.w);}}
    if(uNuke.w>.004){vec3 q=uNuke.xyz-wp;float m=length(q),s=dot(n,uC-wp)<0.&&dot(n,cameraPosition-wp)<0.?-1.:1.;if(dot(n,cameraPosition-wp)<0.)n=-n;c+=vec3(1.,.96,.9)*uNuke.w*max(0.,dot(n,q/m))/(1.+m*m*${NK});}
    gl_FragColor=vec4((c+vec3(.2,.062,.01)*hot)*e+vec3(.016,.013,.03),1.);}`,
});
const wire = new T.ShaderMaterial({
  uniforms: RU,
  transparent: true,
  depthWrite: false,
  blending: T.AdditiveBlending,
  vertexShader:
    INST +
    'uniform float uDim;attribute vec3 c;attribute float edg;varying vec4 col;void main(){vec3 w=place();float gone=uFront-d,flare=gone>0.?exp(-gone/12.):0.,bare=(1.-vis)*edg*((iK.w<.5||d<uFront)?1.:0.);vec3 k=mix(c,vec3(1.,.6,.22)*length(c),min(hot,1.)*.8);col=vec4(k*(lum+hot*.4)*mix(vec3(1.),vec3(1.12,.93,.7),smoothstep(.35,1.,lum))+(vec3(1.,.55,.14)*.6+c)*flare*1.1+vec3(1.,.5,.14)*(fgone>0.?exp(-fgone/13.):0.)*1.2,max(vis,bare*.3)*far*(1.-smoothstep(112.,146.,d))*smoothstep(.22,.5,length(w-cameraPosition)));gl_Position=vis+bare>0.?projectionMatrix*viewMatrix*vec4(w,1.):vec4(2.,2.,2.,1.);}',
  fragmentShader: FADE + 'varying vec4 col;varying vec3 wp;void main(){gl_FragColor=vec4(col.rgb,col.a*edge(wp));}',
});
// outline: an edge counts when one side of it faces you and the other does not. Worked out from between the eyes, so both see the same line
const outline = new T.ShaderMaterial({
  uniforms: RU,
  transparent: true,
  depthWrite: false,
  blending: T.AdditiveBlending,
  vertexShader:
    INST +
    'uniform float uDim;uniform vec3 uEye;attribute vec3 n1,n2;varying vec4 col;vec3 spin(vec3 v){return v+2.*cross(iQ.xyz,cross(iQ.xyz,v)+iQ.w*v);}void main(){vec3 w=place(),e=spin(position*iK.x)+iP-uEye;float on=dot(spin(n1),e)*dot(spin(n2),e)<0.&&(iK.w<.5||d<uFront)?1.:0.,gone=uFront-d,flare=gone>0.?exp(-gone/16.):0.;vec3 k=mix(vec3(.46,.48,.52),vec3(1.,.6,.22),min(hot,1.)*.8);col=vec4(k*(lum+hot*.4)+vec3(1.,.6,.2)*flare*1.6+vec3(1.,.5,.14)*(fgone>0.?exp(-fgone/17.):0.)*1.9,on*(1.-smoothstep(370.,470.,d))*mix(.3,.8,exp(-max(0.,d-120.)/90.))*smoothstep(112.,146.,d));gl_Position=on>0.?projectionMatrix*viewMatrix*vec4(w,1.):vec4(2.,2.,2.,1.);}',
  fragmentShader: FADE + 'varying vec4 col;varying vec3 wp;void main(){gl_FragColor=vec4(col.rgb,col.a*edge(wp));}',
});
function Batch(geo, mat, cap, count, order) {
  const g = new T.InstancedBufferGeometry();
  for (const n in geo.attributes) g.setAttribute(n, geo.attributes[n]);
  const data = new Float32Array(cap * 11),
    b = new T.InstancedInterleavedBuffer(data, 11).setUsage(T.DynamicDrawUsage);
  g.setAttribute('iP', new T.InterleavedBufferAttribute(b, 3, 0));
  g.setAttribute('iQ', new T.InterleavedBufferAttribute(b, 4, 3));
  g.setAttribute('iK', new T.InterleavedBufferAttribute(b, 4, 7));
  if (count) g.setDrawRange(0, count);
  const o = mat !== solid ? new T.LineSegments(g, mat) : new T.Mesh(g, mat);
  o.frustumCulled = false;
  o.renderOrder = order;
  tank.add(o);
  let n = 0;
  return {
    start() {
      n = 0;
    },
    add(k, p) {
      if (n >= cap) return;
      const i = n++ * 11,
        q = k.rot;
      data[i] = p[0];
      data[i + 1] = p[1];
      data[i + 2] = p[2];
      data[i + 3] = q.x;
      data[i + 4] = q.y;
      data[i + 5] = q.z;
      data[i + 6] = q.w;
      data[i + 7] = k.R;
      data[i + 8] = k.row < 0 ? -k.all : k.row;
      data[i + 9] =
        k.hotAt !== undefined
          ? Math.max(danger && danger.k === k ? 1 : 0, (k.heat || 1) * Math.exp(-(w.time - k.hotAt) / 22))
          : danger && danger.k === k
            ? 1
            : 0;
      data[i + 10] = k.born === cycle ? 1 : 0;
    },
    end() {
      g.instanceCount = n;
      o.visible = n > 0;
      b.clearUpdateRanges();
      b.addUpdateRange(0, n * 11);
      b.needsUpdate = true;
    },
  };
}
for (const s of shapes) {
  const ed = new Float32Array(s.L.getAttribute('position').count);
  ed.fill(1, 0, s.folds);
  s.L.setAttribute('edg', new T.BufferAttribute(ed, 1));
  s.hull = Batch(s.g, solid, 200, 0, 0);
  s.lod = [
    [14000, 12],
    [3600, 50],
    [520, 60],
  ].map(([n, cap]) => Batch(s.L, wire, cap, Math.min(s.total, s.folds + 2 * n), 1));
  s.lod.push(Batch(s.far, solid, 420, 0, 0), Batch(s.rim, outline, 440, 0, 1));
}
// the hunter's searchlight: a thin cone of light, each ray cut short by the first rock it meets
const Lamp = () => {
  const N = 48,
    P = new Float32Array((N + 1) * 3 * 3),
    U = new Float32Array((N + 1) * 3 * 2),
    I = [],
    J = [];
  // per ray: apex, where it stops, and the rim again for the bright line
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    I.push(i * 2, i * 2 + 1, j * 2 + 1);
    if (i % 6 === 0) J.push(i * 2, i * 2 + 1);
    J.push(i * 2 + 1, j * 2 + 1);
  }
  const at = new T.BufferAttribute(P, 3).setUsage(T.DynamicDrawUsage),
    au2 = new T.BufferAttribute(U, 2).setUsage(T.DynamicDrawUsage),
    Un = { ...clip, uA: { value: 0 }, uT: { value: 0 }, uK: { value: 0 } };
  const mk = (ix, line, Cls) => {
    const g = new T.BufferGeometry();
    g.setAttribute('position', at);
    g.setAttribute('q', au2);
    g.setIndex(ix);
    const o = new Cls(
      g,
      new T.ShaderMaterial({
        uniforms: Un,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.AdditiveBlending,
        vertexShader:
          'attribute vec2 q;varying vec2 k;varying vec3 wp;void main(){k=q;vec4 w=modelMatrix*vec4(position,1.);wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
        fragmentShader:
          FADE +
          `uniform float uA,uT,uK;varying vec2 k;varying vec3 wp;void main(){float run=smoothstep(.0,.5,fract(k.x*.055-uT*1.6))*(1.-smoothstep(.5,1.,fract(k.x*.055-uT*1.6))),f=1.-.75*k.x/${FOE.sight}.;
          float a=${line ? '.62' : '(.085+.07*run+.12*uK)'}*f*uA*smoothstep(.15,.5,length(wp-cameraPosition))*edge(wp);gl_FragColor=vec4(mix(vec3(1.,.12,.07),vec3(1.,.5,.4),uK*.6+${line ? '.25' : '0.'}),a);}`,
      }),
    );
    o.frustumCulled = false;
    o.renderOrder = 2;
    o.visible = false;
    tank.add(o);
    return o;
  };
  const fan = mk(I, false, T.Mesh),
    rim = mk(J, true, T.LineSegments),
    one = mk([0, 1], true, T.LineSegments);
  const half = FOE.half;
  return {
    hide() {
      fan.visible = rim.visible = one.visible = false;
    },
    // `main`: the one whose light also falls on the rocks
    draw(e, dt, main) {
      const rel = (p) => sub(p, w.s.p);
      const on = !!e && !w.over && !!e.light && L3(rel(e.p)) < 900;
      fan.visible = rim.visible = on && !e.lock;
      one.visible = on && !!e.lock;
      if (!on) return;
      // it has you: the cone goes, and a single ray runs from it to you, or to the rock you just put in the way
      if (e.lock) {
        const d = sub(w.s.p, e.p),
          R = L3(d) || 1,
          u = mul(d, 1 / R),
          a = rel(e.p),
          m = ray(w, e.p, u, R);
        P.set(a, 0);
        P.set(mad(a, u, m), 3);
        U[0] = 0;
        U[2] = m;
        at.needsUpdate = au2.needsUpdate = true;
        Un.uA.value = 1.6;
        return;
      }
      const n = e.look,
        o = rel(e.p),
        A = unit3(cross3(n, Math.abs(n[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0])),
        B = cross3(n, A),
        near = [];
      const lit = (k) => {
        const d = sub(k.p, e.p),
          m = L3(d);
        return (
          m < FOE.sight + k.r && dot3(d, n) > 0 && Math.acos(Math.min(1, dot3(d, n) / m)) < half + Math.asin(Math.min(1, k.r / m))
        );
      };
      const loose = (w.loose || []).filter(lit);
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2,
          u = unit3(mad(mad(n, A, Math.cos(a) * Math.tan(half)), B, Math.sin(a) * Math.tan(half))),
          m = ray(w, e.p, u, FOE.sight, loose);
        P.set(o, i * 6);
        P.set(mad(o, u, m), i * 6 + 3);
        U[i * 4] = 0;
        U[i * 4 + 2] = m;
      }
      at.needsUpdate = au2.needsUpdate = true;
      Un.uT.value = (Un.uT.value + dt) % 1000;
      const up = (e.warm ?? FOE.warm) / FOE.warm;
      Un.uA.value = up < 1 ? up * up * (Math.random() < 0.3 ? 0.3 : 0.8) : 1; // flickers as it comes up
      if (!main) return;
      for (const k of w.rocks) if (lit(k)) near.push(k);
      near.sort((a, b) => L3(sub(a.p, e.p)) - L3(sub(b.p, e.p)));
      RU.uOcc.value.forEach((v, i) => (near[i] ? v.set(...rel(near[i].p), near[i].r) : v.set(0, 0, 0, 0)));
      RU.uBeam.value.set(o[0], o[1], o[2], e.beamOn ? FOE.sight : 0);
      RU.uBeamD.value.set(n[0], n[1], n[2], half);
    },
  };
};
const uPx = { value: 1 };
function Dots(n, parent) {
  const p = new Float32Array(n * 3),
    c = new Float32Array(n * 4),
    z = new Float32Array(n),
    g = new T.BufferGeometry();
  const A = [
    ['position', p, 3],
    ['col', c, 4],
    ['size', z, 1],
  ].map(([k, a, s]) => {
    const b = new T.BufferAttribute(a, s).setUsage(T.DynamicDrawUsage);
    g.setAttribute(k, b);
    return b;
  });
  const m = new T.Points(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { ...clip, uPx },
      vertexShader:
        FADE +
        'attribute vec4 col;attribute float size;uniform float uPx;varying vec4 c;void main(){vec4 w=modelMatrix*vec4(position,1.),v=viewMatrix*w;c=col;c.a*=edge(w.xyz);gl_Position=projectionMatrix*v;gl_PointSize=uPx*size*clamp(.8/max(-v.z,.1),.6,2.);}',
      fragmentShader: 'varying vec4 c;void main(){if(length(gl_PointCoord-.5)>.5)discard;gl_FragColor=c;}',
    }),
  );
  m.frustumCulled = false;
  parent.add(m);
  let i = 0;
  return {
    start() {
      i = 0;
    },
    add(q, k, a, s = 1) {
      if (i >= n) return;
      p[i * 3] = q[0];
      p[i * 3 + 1] = q[1];
      p[i * 3 + 2] = q[2];
      c[i * 4] = k[0];
      c[i * 4 + 1] = k[1];
      c[i * 4 + 2] = k[2];
      c[i * 4 + 3] = a;
      z[i++] = s;
    },
    end() {
      g.setDrawRange(0, i);
      for (const b of A) {
        b.clearUpdateRanges();
        b.addUpdateRange(0, i * b.itemSize);
        b.needsUpdate = true;
      }
    },
  };
}
// lines with real width, so they hold up in a headset
function Lines(n, parent, clipped) {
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
      depthTest: clipped === 2,
      side: T.DoubleSide,
      uniforms: clipped ? clip : { uC: clip.uC, uR: { value: -1 } },
      vertexShader:
        FADE +
        'attribute vec3 p,q;attribute vec4 col;attribute float wd;varying vec4 c;varying vec3 wp;void main(){vec4 A=modelMatrix*vec4(p,1.),B=modelMatrix*vec4(q,1.);vec4 w=mix(A,B,position.x);wp=w.xyz;vec3 a=(viewMatrix*A).xyz,b=(viewMatrix*B).xyz,v=mix(a,b,position.x),s=cross(b-a,v);float l=length(s);s=l>1e-7?s/l:vec3(0.,1.,0.);v+=s*position.y*.5*' +
        (FPV ? 'max(wd*.001,-v.z*.0008*wd)' : 'max(wd*.001,-v.z*.0009)') +
        ';c=col;gl_Position=projectionMatrix*vec4(v,1.);}',
      fragmentShader: FADE + 'varying vec4 c;varying vec3 wp;void main(){gl_FragColor=vec4(c.rgb,c.a*edge(wp));}',
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = clipped === 2 ? 2 : 5;
  parent.add(m);
  let i = 0;
  return {
    start() {
      i = 0;
    },
    add(u, v, k, al = 1, w = 1) {
      if (i >= n) return;
      a.set(u, i * 3);
      b.set(v, i * 3);
      c[i * 4] = k[0];
      c[i * 4 + 1] = k[1];
      c[i * 4 + 2] = k[2];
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
const ink = Lines(4200, tank, true),
  streak = Lines(900, tank, 2),
  hud = Lines(400, scene, false),
  dust = Dots(7000, tank),
  shards = Lines(1400, tank, 2);
// heat
const gc = document.createElement('canvas');
gc.width = gc.height = 128;
{
  const g = gc.getContext('2d'),
    r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,240,220,1)');
  r.addColorStop(0.07, 'rgba(255,170,110,.85)');
  r.addColorStop(0.3, 'rgba(255,90,62,.3)');
  r.addColorStop(1, 'rgba(255,60,40,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
}
const heat = new T.Sprite(
  new T.SpriteMaterial({
    map: new T.CanvasTexture(gc),
    blending: T.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    transparent: true,
  }),
);
pit.add(heat);
const heats = [heat, ...Array.from({ length: 5 }, () => new T.Sprite(heat.material.clone()))];
pit.add(...heats.slice(1));
// your own engine: the same soft glow, in orange
const bloom = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d'),
    q = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  q.addColorStop(0, 'rgba(255,225,170,1)');
  q.addColorStop(0.07, 'rgba(255,130,30,.8)');
  q.addColorStop(0.22, 'rgba(255,80,4,.26)');
  q.addColorStop(0.5, 'rgba(255,62,0,.06)');
  q.addColorStop(1, 'rgba(255,50,0,0)');
  g.fillStyle = q;
  g.fillRect(0, 0, 128, 128);
  const m = heat.material.clone();
  m.map = new T.CanvasTexture(c);
  const b = new T.Sprite(m);
  b.visible = false;
  pit.add(b);
  return b;
})();
let glowing = 0;
const sc = document.createElement('canvas');
sc.width = sc.height = 128;
{
  const g = sc.getContext('2d'),
    q = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (let i = 0; i <= 8; i++) {
    const u = i / 8;
    q.addColorStop(u, `rgba(255,255,255,${(0.5 * (1 - u * u) ** 2).toFixed(3)})`);
  }
  g.fillStyle = q;
  g.fillRect(0, 0, 128, 128);
}
const st = new T.CanvasTexture(sc),
  puffs = Array.from({ length: 24 }, () => {
    const m = new T.Sprite(new T.SpriteMaterial({ map: st, blending: T.AdditiveBlending, depthWrite: false, transparent: true }));
    m.visible = false;
    m.renderOrder = 3;
    pit.add(m);
    return m;
  });
const nc = document.createElement('canvas');
nc.width = nc.height = 256;
{
  const g = nc.getContext('2d'),
    q = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [u, a] of [
    [0, 1],
    [0.12, 1],
    [0.2, 0.82],
    [0.34, 0.4],
    [0.55, 0.14],
    [0.8, 0.03],
    [1, 0],
  ])
    q.addColorStop(u, `rgba(255,255,255,${a})`);
  g.fillStyle = q;
  g.fillRect(0, 0, 256, 256);
}
const nt = new T.CanvasTexture(nc),
  nuke = [0, 1].map((i) => {
    const m = new T.Sprite(
      new T.SpriteMaterial({ map: nt, blending: T.AdditiveBlending, depthWrite: false, depthTest: i === 0, transparent: true }),
    );
    m.visible = false;
    m.renderOrder = 4;
    pit.add(m);
    return m;
  });
const white = new T.Mesh(
  new T.SphereGeometry(0.28, 12, 8),
  new T.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    side: T.BackSide,
    depthTest: false,
    depthWrite: false,
  }),
);
white.renderOrder = 98;
white.visible = false;
white.frustumCulled = false;
cam.add(white);
const Hull = () => {
  const g = new T.BoxGeometry(...FOESIZE),
    e = new T.EdgesGeometry(g);
  const U = {
      uNuke: RU.uNuke,
      uA: { value: 1 },
      uL: { value: 1 },
      uS: { value: 9 },
      uT: { value: new T.Vector3(1, 0.16, 0.1) },
      uD: { value: new T.Vector3(1, 0, 0) },
    },
    m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        uniforms: U,
        side: T.DoubleSide,
        vertexShader:
          'varying vec3 wp,lp;void main(){lp=position;vec4 w=modelMatrix*vec4(position,1.);wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
        fragmentShader:
          'uniform vec4 uNuke;uniform float uA,uS,uL;uniform vec3 uT,uD;varying vec3 wp,lp;void main(){if(uA<.99&&fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5)>uA)discard;vec3 n=normalize(cross(dFdx(wp),dFdy(wp)));if(dot(n,cameraPosition-wp)<0.)n=-n;vec3 b=vec3(.52,.13,.11);if(lp.x<-3.93)b*=.45;float l=.3+.75*max(0.,dot(n,normalize(vec3(.35,.8,.45))))+.25*max(0.,dot(n,normalize(vec3(-.6,-.2,.5))));vec3 c=b*l*(.3+.3*uL);if(uNuke.w>.004){vec3 q=uNuke.xyz-wp;float d=length(q);c+=vec3(1.,.96,.9)*uNuke.w*max(0.,dot(n,q/d))/(1.+d*d*' +
          NK +
          ');}if(uS<6.){float x=dot(lp,uD)/4.*.5+.5,e=uS/.75-x*1.15,ln=fract(x*16.);float L=exp(-abs(e)*16.),tail=e>0.?exp(-uS*2.2):0.;c=mix(c,c*.35,tail*.8);c+=mix(uT,vec3(1.),.55)*L*1.4+uT*tail*(.16+1.05*smoothstep(.5,.7,ln)*(1.-smoothstep(.85,1.,ln)));}gl_FragColor=vec4(c,1.);}',
      }),
    );
  const l = new T.LineSegments(e, new T.LineBasicMaterial({ color: 0xff7fb4, transparent: true, depthWrite: false }));
  m.add(l);
  m.matrixAutoUpdate = false;
  m.frustumCulled = l.frustumCulled = false;
  m.visible = false;
  tank.add(m);
  return { m, l, U };
};
// your ship: a plain solid block, long side forward
const me = (() => {
  const g = new T.BoxGeometry(...MYSIZE),
    U = { uT: { value: new T.Vector3() } },
    m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        uniforms: U,
        vertexShader:
          'varying vec3 wp,ln;void main(){ln=normal;vec4 w=modelMatrix*vec4(position,1.);wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
        // the front face is brightest, the engine face darkest
        fragmentShader:
          'uniform vec3 uT;varying vec3 wp,ln;void main(){vec3 n=normalize(cross(dFdx(wp),dFdy(wp)));float l=.3+.35*max(0.,dot(n,normalize(vec3(.35,.8,.45))))+.15*max(0.,dot(n,normalize(vec3(-.6,-.2,.5))));if(ln.x>.5)l=1.;if(ln.x<-.5)l=.16;gl_FragColor=vec4(uT*l,1.);}',
      }),
    ),
    l = new T.LineSegments(
      new T.EdgesGeometry(g),
      new T.LineBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false }),
    );
  m.add(l);
  m.matrixAutoUpdate = false;
  m.frustumCulled = l.frustumCulled = false;
  tank.add(m);
  return { m, l, U };
})();
const FAR = 3;
// what is needed to draw one hunter. Made as they arrive and used again
const crew = [],
  Body = () => {
    const flare = new T.Sprite(heat.material.clone());
    flare.visible = false;
    flare.material.depthTest = true;
    pit.add(flare);
    return { hull: Hull(), lamp: Lamp(), flare, e: null, rung: 0, at: -99, echo: -99 };
  },
  bodyOf = (e) => {
    let b = crew.find((b) => b.e === e);
    if (!b) {
      b = crew.find((b) => !b.e);
      if (!b) crew.push((b = Body()));
      Object.assign(b, { e, rung: 0, at: -99, echo: -99 });
    }
    return b;
  };
// text
const FONT = '"Share Tech Mono",ui-monospace,monospace',
  texts = new Map();
function textTex(t, c) {
  const k = t + c;
  let o = texts.get(k);
  if (!o) {
    if (texts.size > 160) {
      for (const v of texts.values()) v.t.dispose();
      texts.clear();
    }
    const e = document.createElement('canvas'),
      g = e.getContext('2d');
    g.font = '44px ' + FONT;
    e.width = Math.ceil(g.measureText(t).width) + 12;
    e.height = 56;
    g.font = '44px ' + FONT;
    g.fillStyle = c;
    g.textBaseline = 'middle';
    g.fillText(t, 6, 29);
    const x = new T.CanvasTexture(e);
    x.minFilter = T.LinearFilter;
    x.generateMipmaps = false;
    x.colorSpace = T.SRGBColorSpace;
    o = { t: x, r: e.width / 56 };
    texts.set(k, o);
  }
  return o;
}
const pool = Array.from({ length: 8 }, () => {
  const s = new T.Sprite(new T.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false }));
  s.center.set(0, 0.5);
  s.visible = false;
  pit.add(s);
  return s;
});
let used = 0;
function label(t, km, c = '#ff9a2e', h = 0.019) {
  const s = pool[used++];
  if (!s) return;
  const o = textTex(t, c);
  if (s.material.map !== o.t) {
    s.material.map = o.t;
    s.material.needsUpdate = true;
  }
  s.scale.set(h * o.r, h, 1);
  s.position.fromArray(km).multiplyScalar(zoom).applyQuaternion(tank.quaternion).add(SHIP);
  s.visible = s.position.distanceTo(SHIP) < RAD;
}
const board = (w, h) => {
  const e = document.createElement('canvas');
  e.width = w * 2000;
  e.height = h * 2000;
  const x = new T.CanvasTexture(e);
  x.colorSpace = T.SRGBColorSpace;
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: x, transparent: true, depthWrite: false }));
  m.userData.set = (A) => {
    const g = e.getContext('2d');
    g.clearRect(0, 0, e.width, e.height);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let y = e.height / 2 - (A.reduce((n, a) => n + a[1], 0) * 1.35) / 2;
    for (const [t, z, c] of A) {
      g.font = z + 'px ' + FONT;
      g.fillStyle = c;
      y += (z * 1.35) / 2;
      g.fillText(t, e.width / 2, y);
      y += (z * 1.35) / 2;
    }
    x.needsUpdate = true;
  };
  return m;
};
// ---------- floating text
const heatL = new T.PointLight(0xff5a3c, 0, 2, 1.6),
  msg = board(0.7, 0.16);
msg.position.set(0, FPV ? 0.24 : 0.3, FPV ? -1.1 : -0.8);
msg.rotation.x = 0.2;
pit.add(msg);
// the pilot's eyes
const lids = new T.Mesh(
  new T.SphereGeometry(0.3, 24, 16),
  new T.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: T.BackSide,
    uniforms: { k: { value: 0 }, r: { value: 3 } },
    vertexShader:
      'varying vec3 v;void main(){v=(modelViewMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*vec4(v,1.);}',
    fragmentShader:
      'uniform float k,r;varying vec3 v;void main(){float a=acos(clamp(-normalize(v).z,-1.,1.));gl_FragColor=vec4(0.,0.,0.,k*smoothstep(r*.4,r,a));}',
  }),
);
lids.renderOrder = 99;
lids.frustumCulled = false;
cam.add(lids);
// ---------- state
let w,
  run = false,
  clock = 0,
  sclock = 0,
  pace = 1,
  mix = 'True',
  aimAt = [0, 0, -1],
  thr = 0,
  stop = 0,
  nose = [0, 0, -1],
  trailAt = -9,
  tt = [],
  boom = null,
  blast = null,
  downAt = 0,
  toast = 0,
  danger = null,
  fixAt = 0,
  bias = 0.7,
  hint = true,
  free = Array.from({ length: ROWS }, (_, i) => ROWS - 1 - i),
  seenDirty = false,
  sentAt = 0,
  cycle = 1,
  front = 0,
  mark = null,
  neutral = null;
// ---------- lidar
const RANGE = 470, // your scan
  EYE = 144, // visual range: rocks are textured inside this, outlines beyond
  NEAR = 165,
  SWEEP = 2,
  FAST = 230, // speed of a scan front, units per real second
  spin = new T.Quaternion(),
  hold = new T.Vector3();
function shape(k) {
  if (k.s) return;
  k.s = shapes[Math.floor(k.q[0] * 97) % shapes.length];
  k.rot = new T.Quaternion().setFromEuler(new T.Euler(k.q[1], k.q[2], k.q[3]));
  k.R = k.r * 1.04;
  k.n = 0;
  k.born = cycle;
  k.row = -1;
  k.all = 0;
  k.seen = null;
}
function dress(k) {
  shape(k);
  if (k.row >= 0) return true;
  if (!free.length) return false;
  const F = k.s.faces.length;
  k.row = free.pop();
  k.seen = new Uint8Array(F);
  seenAt.fill(k.all || NEVER, k.row * FMAX, (k.row + 1) * FMAX);
  if (k.all) {
    k.seen.fill(1);
    k.n = F;
  }
  seenDirty = true;
  return true;
}
function undress(k) {
  free.push(k.row);
  k.row = -1;
  k.seen = null;
  k.all = k.n ? Math.max(1, cycle - 1) : 0;
  k.n = k.all ? k.s.faces.length : 0;
}
function drop(k) {
  k.gone = true;
  if (!k.s) return;
  if (k.row >= 0) free.push(k.row);
  k.row = -1;
  k.s = null;
  k.n = 0;
}
let close = [];
// which facets can the ship see right now? Those facing it, with no other rock in the way
function look(k, eye) {
  const S = w.s.p,
    c = sub(S, k.p),
    D = L3(c);
  if (D - k.r > RANGE) return false;
  if (D > NEAR) {
    shape(k);
    if (!k.n && clear(w, S, mad(k.p, c, (k.r + 0.3) / D))) {
      k.all = eye ? Math.max(1, cycle - 1) : cycle;
      if (eye) k.born = cycle - 1;
      k.n = k.s.faces.length;
    }
    return k.n > 0;
  }
  if (!dress(k)) {
    if (!k.n) {
      k.all = eye ? Math.max(1, cycle - 1) : cycle;
      k.n = k.s.faces.length;
      if (eye) k.born = cycle - 1;
    }
    return true;
  }
  if (eye && k.born === cycle && !k.n) k.born = cycle - 1;
  spin.copy(k.rot).invert();
  hold
    .set(c[0], c[1], c[2])
    .applyQuaternion(spin)
    .multiplyScalar(1 / k.R);
  const v = [hold.x, hold.y, hold.z],
    block = [];
  for (const o of close) {
    if (o === k) continue;
    const e = sub(o.p, S),
      al = -dot3(e, c) / D;
    if (al > 0 && al < D && L3(mad(e, c, al / D)) < o.r + k.r * 1.2) block.push([e, (o.r * 0.88) ** 2]);
  }
  let fresh = 0;
  const row = k.row * FMAX;
  k.s.faces.forEach((f, i) => {
    if (dot3(f.n, sub(v, f.o)) <= 0) return;
    if (block.length) {
      hold.set(f.o[0], f.o[1], f.o[2]).multiplyScalar(k.R).applyQuaternion(k.rot);
      const p = [hold.x - c[0], hold.y - c[1], hold.z - c[2]],
        L = L3(p),
        u = mul(p, 1 / L);
      for (const [e, r2] of block) {
        const al = dot3(e, u);
        if (al > 0 && al < L && dot3(e, e) - al * al < r2) return;
      }
    }
    if (!k.seen[i]) {
      k.seen[i] = 1;
      k.n++;
      fresh++;
      seenAt[row + i] = eye ? cycle - 1 : cycle;
    } else if (eye && seenAt[row + i] === cycle) {
      seenAt[row + i] = cycle - 1;
      fresh++;
    }
  });
  if (fresh) seenDirty = true;
  return fresh > 0;
}
const eyeP = new T.Vector3(),
  eyeD = new T.Vector3(),
  inv = new T.Matrix4();
let det = 1,
  fms = 13,
  fAt = 0,
  rate = false,
  rateAt = 0;
function flush() {
  const now = performance.now();
  if (fAt && now - fAt < 200) fms += (now - fAt - fms) * 0.05;
  fAt = now;
  if (fms > 16.5) det = Math.max(0.35, det * 0.994);
  else if (fms < 14.8) det = Math.min(1, det * 1.0015);
  const s = w.s.p;
  for (const h of shapes) {
    h.hull.start();
    for (const l of h.lod) l.start();
  }
  cam.getWorldPosition(eyeP);
  cam.getWorldDirection(eyeD);
  inv.copy(tank.matrixWorld).invert();
  eyeP.applyMatrix4(inv);
  eyeD.transformDirection(inv);
  RU.uEye.value.copy(eyeP);
  const e = [eyeP.x, eyeP.y, eyeP.z],
    f = [eyeD.x, eyeD.y, eyeD.z];
  for (const k of w.rocks) {
    if (!k.s || !k.n) continue;
    const p = sub(k.p, s),
      D = L3(p);
    if (D - k.r > RANGE || (D - k.r) * zoom > RAD || (det < 0.75 && D > RANGE * (0.35 + 0.8 * det))) continue;
    if (D > 250 && k.r < D * 0.0085) continue; // too small to make out
    const v = sub(p, e),
      m = L3(v);
    if (m > k.r * 2 && dot3(v, f) < m * 0.18 - k.r * 1.3) continue;
    if (D - k.r < EYE) {
      k.s.hull.add(k, p);
      k.s.lod[m - k.r < 26 * det ? 0 : m - k.r < 72 * det ? 1 : 2].add(k, p);
    } else k.s.lod[3].add(k, p);
    if (D + k.r > 108) k.s.lod[4].add(k, p);
  }
  for (const h of shapes) {
    h.hull.end();
    for (const l of h.lod) l.end();
  }
  RU.uFront.value = front;
  RU.uCycle.value = cycle;
  RU.uLit.value = w.over ? 0 : lightAt(clock);
  RU.uOld.value = w.over ? 0 : oldLight;
  if (seenDirty && clock - sentAt > 0.07) {
    seenDirty = false;
    sentAt = clock;
    seenTex.needsUpdate = true;
  }
}
const inRange = () =>
  w.rocks
    .map((k) => {
      const d = sub(k.p, w.s.p);
      return [k, ...d];
    })
    .filter((o) => len(o[1], o[2], o[3]) < RANGE + o[0].r);
// a front leaves the ship every two seconds. Rocks are worked out just before it reaches them, and it clicks as it lands
// how brightly your last pulse still lights the field: full for a moment, then fading
const lightAt = (t) => Math.exp(-Math.max(0, t - sentPulse - 2.5) / 4);
let fire = true,
  oldLight = 0,
  sentPulse = -99,
  pulses = [], // hunters' pulses on their way to you
  marks = []; // where the ones that have reached you came from
const tq = new T.Quaternion(),
  ta = new T.Vector3();
function tumble(h) {
  for (const k of close) {
    if (!k.rot) continue;
    if (k.w) {
      const z = 1 / (1 + Math.max(0, w.time - k.age - 20) * 0.02);
      ta.set(k.w[0] * z, k.w[1] * z, k.w[2] * z);
    } else {
      if (!k.ax) {
        const a = k.q[1],
          b = Math.cos(k.q[2]);
        k.ax = [Math.cos(a) * Math.sqrt(1 - b * b), b, Math.sin(a) * Math.sqrt(1 - b * b)].map(
          (v) => v * (0.006 + 0.02 * (k.q[3] / 6)) * Math.min(1, 4 / k.r),
        );
      }
      ta.set(k.ax[0], k.ax[1], k.ax[2]);
    }
    const a = ta.length() * h;
    if (a < 1e-6) continue;
    k.rot.premultiply(tq.setFromAxisAngle(ta.normalize(), a)).normalize();
  }
}
function watch() {
  close = [];
  for (const k of w.rocks) {
    if (k.row < 0 && Math.abs(k.p[0] - w.s.p[0]) > NEAR + 15) continue;
    const D = L3(sub(k.p, w.s.p));
    if (D < NEAR + 15) close.push(k);
    else if (k.row >= 0 && D > NEAR + 30) undress(k);
  }
  for (let i = 0; i < 3; i++) watch1();
  // the cameras make out dark shapes as far as a scan reaches, a few new rocks each frame
  let n = 0;
  for (const k of w.rocks) {
    if (k.n || clock < (k.peek ?? 0)) continue;
    if (L3(sub(k.p, w.s.p)) - k.r > RANGE) continue;
    k.peek = clock + 0.6 + Math.random() * 0.5;
    look(k, true);
    if (++n > 14) break;
  }
}
function watch1() {
  let best = null;
  for (const k of close) {
    const D = L3(sub(k.p, w.s.p)) - k.r;
    if (D > NEAR) continue;
    const t = k.eyed ?? -1;
    if (!best || t < best.t) best = { k, t };
  }
  if (best && clock - best.t > 0.15) {
    best.k.eyed = clock;
    look(best.k, true);
  }
}
function theirs() {
  RU.uFoe.value.w = -1; // set to (place, radius) of a pulse to draw its wave on the rocks
  pulses = pulses.filter((f) => {
    const q = sub(f.p, w.s.p),
      D = L3(q);
    if ((clock - f.t) * FAST < D) return true;
    if (!w.over) {
      marks.push({ u: mul(q, 1 / (D || 1)), t: clock });
      pulse({ p: f.p, R: D });
    }
    return false;
  });
  marks = marks.filter((m) => clock - m.t < 1.8);
}
function scan(dt) {
  theirs();
  watch();
  tumble(dt * 3.6);
  front += FAST * dt;
  oldLight *= Math.exp(-dt / 4);
  if (fire && !w.over) {
    fire = false;
    oldLight = lightAt(clock);
    sentPulse = clock;
    w.pulsed = w.time;
    front = 0;
    cycle++;
    ring();
  }
  w.lidar = w.time - (w.pulsed ?? -99) < 3;
  if (!w.blind) fixAt = w.time;
  for (const b of crew) if (b.e && !(w.foes || []).includes(b.e)) b.e = null;
  for (const e of w.foes || []) {
    const b = bodyOf(e),
      D = L3(sub(e.p, w.s.p));
    if (b.rung !== cycle && front > D) {
      b.rung = cycle;
      if (D < K.heard && w.time > 1 && front - D < 45) {
        b.echo = clock;
        if (au && !(w.out > 0)) {
          au.tinks = (au.tinks || 0) + 1;
          tone(2300, 0.05, 0.1, au.vol, 'sine', 1900);
          tone(3450, 0.09, 0.05, au.vol, 'sine');
        }
      }
    }
    if (D < RANGE) b.at = clock;
  }
  if (front < RANGE + 30)
    for (const k of w.rocks) {
      if (k.looked === cycle && k.rung === cycle) continue;
      const D = L3(sub(k.p, w.s.p)) - k.r;
      if (k.looked !== cycle && front + 24 > D) {
        k.looked = cycle;
        look(k);
      }
      if (k.looked === cycle && k.rung !== cycle && front > D) {
        k.rung = cycle;
        if (k.n && D < 85) click(k, D);
      }
    }
}
// ---------- actions
function say(a = '', b = '', hold = 0) {
  toast = hold ? clock + hold : 0;
  msg.userData.set(a ? [[a, 64, '#ff9a2e'], ...(b ? [[b, 38, '#b8691c']] : [])] : []);
  document.getElementById('say').textContent = [a, b].filter(Boolean).join('. ');
}
let nextRun = 0;
const tell = (a, b, t = 5) => {
  say(a, b);
  toast = clock + t;
};
// a new box to find. Each delivery makes it harder: threat() says how
function assign(n) {
  brief(w, n);
  const h = threat(n),
    fixed = new URLSearchParams(location.search).get('hunters');
  w.want = Math.max(0, Math.min(6, fixed === null ? h.hunters : +fixed || 0));
  // the last lot are gone, and the new ones are already on patrol round the new box
  w.foes = [];
  w.foe = w.spot = null;
  w.foeAt = w.time + 3;
  tell('Run ' + n + '. Find the box', 'Ping, and it pings back', 7);
}
function event(x) {
  const t = w.t,
    e = w.foe;
  if (x === 'zip') {
    if (au && clock > (au.zipAt || 0)) {
      au.zipAt = clock + 0.03;
      puff(2200 + Math.random() * 2600, 0.07, 0.8, 'bandpass', 4);
    }
    buzz(0.45, 22);
    return;
  }
  if (x === 'answer') {
    const a = w.job.answer,
      near = 1 - Math.min(1, a.R / 560),
      out = au?.c.createStereoPanner?.();
    marks.push({ u: a.u, t: clock, c: GREEN });
    buzz(0.25, 60);
    if (out) {
      vt.fromArray(a.u).applyQuaternion(tank.quaternion);
      out.pan.value = Math.max(-0.9, Math.min(0.9, vt.x));
      out.connect(au.vol);
      // higher and louder the closer you are
      for (const i of [0, 1])
        setTimeout(() => au && tone(520 + 700 * near + 180 * i, 0.16, 0.12 + 0.25 * near, out, 'triangle'), i * 130);
    }
    return;
  }
  if (x === 'found') {
    buzz(0.6, 120);
    if (au) for (let i = 0; i < 4; i++) setTimeout(() => au && tone(1200 + 180 * i, 0.16, 0.3, au.vol, 'triangle'), i * 130);
    if (!w.job.told) tell('There it is', 'Stop inside the sphere');
    w.job.told = true;
    return;
  }
  if (x === 'taken') {
    tell('Aboard. It is heavy', 'Take it to the next sphere');
    buzz(0.7, 160);
    // it locks home: only you hear this
    if (au) {
      puff(180, 0.3, 0.9);
      tone(82, 0.25, 0.4, au.vol, 'sine', 55);
    }
    return;
  }
  if (x === 'delivered') {
    const j = w.job;
    tell('Delivered', Math.round((w.time - j.t0) / 3.6 / 6) / 10 + ' minutes, ' + j.pings + ' pings', 6);
    nextRun = clock + 6.5;
    if (au) [392, 523, 784].forEach((f, i) => setTimeout(() => au && tone(f, 0.5, 0.3, au.vol, 'triangle'), i * 170));
    return;
  }
  if (x === 'burst') {
    const P = w.clouds?.at(-1)?.p;
    if (!P) return;
    const D = L3(sub(P, w.s.p)),
      open = clear(w, P, w.s.p),
      n = 1 / (1 + (D / 55) ** 2);
    blast = { p: [...P], t: clock, white: open ? Math.min(0.72, 1.1 * n) : 0.08 * n };
    buzz(Math.min(1, 0.25 + n), 200 + 500 * n);
    if (au) {
      puff(5200, 0.16, 1.5 * n + 0.1, 'highpass', 0.5);
      puff(170, 2.6, 0.5 + 1.9 * n);
      puff(70, 6.5, 0.5 + 2 * n);
      setTimeout(() => au && puff(110, 3.5, 0.9 * n), 420);
      setTimeout(() => au && puff(85, 4, 0.7 * n), 1100);
      tone(58, 1.5, 0.2 + 0.5 * n, au.vol, 'sine', 24);
    }
    return;
  }
  if (x === 'shatter') {
    const D = w.broken ? L3(sub(w.broken.p, w.s.p)) : 99;
    if (au && D < 110) puff(700, 0.45, 0.9 * (1 - D / 120), 'bandpass', 0.7);
    return;
  }
  if (x === 'ding') {
    for (const h of w.hits || []) ding(h);
    w.hits = [];
    return;
  }
  if (x === 'foeping') {
    for (const e of w.foes || [])
      if (e.told1 !== e.pinged && w.time - e.pinged < 1) {
        e.told1 = e.pinged;
        if (e.R < K.heard) pulses.push({ p: [...e.p], t: clock });
      }
    return;
  }
  // a searchlight has touched you: half a second to be somewhere else
  if (x === 'lit') {
    buzz(0.5, 70);
    if (au) puff(3400, 0.25, 0.35, 'bandpass', 6);
    return;
  }
  // it has you
  if (x === 'spotted') {
    buzz(1, 350);
    if (au) {
      puff(120, 0.5, 2);
      tone(64, 0.5, 0.7, au.vol, 'sine', 30);
    }
  }
  // caught moving as its pulse went over you
  if (x === 'heard' && au) tone(210, 0.35, 0.35, au.vol, 'square', 95);
  if (x === 'paint') return;
  if (x === 'armed') {
    const q = w.armT || t;
    if (L3(sub(q.p, w.s.p)) < 150) countdown(q.armed / 3.6);
    return;
  }
  if (x === 'launch' && w.blind) return;
  if (x === 'lost') return;
  if (au) {
    if (x === 'bump') {
      // the hull rings: the harder the knock, the longer. Every hunter in range hears this too
      const L = w.clang?.loud ?? 0.3;
      puff(160, 0.35 + 0.5 * L, 1.6);
      tone(90, 0.18 + 0.5 * L, 0.5, au.vol, 'sine', 45);
      tone(208, 0.6 + 1.6 * L, 0.1 + 0.2 * L, au.vol, 'triangle', 196);
      tone(337, 0.4 + 1.1 * L, 0.05 + 0.12 * L, au.vol, 'triangle', 322);
    }
    if (x === 'hit') {
      puff(240, 1.6, 1.7);
      tone(70, 0.9, 0.55, au.vol, 'sine', 28);
    }
    if (x === 'launch') au.beepAt = 0;
    if (x === 'pass') {
      puff(700, 0.7, 1.1, 'bandpass', 0.8);
      tone(420, 0.55, 0.22, au.pan, 'triangle', 130);
    }
  }
  if (x === 'pass') {
    buzz(0.6, 140);
    return;
  }
  if (x === 'launch') buzz(0.3, 60);
  if (x === 'bump') {
    boom = { p: [...w.s.p], t: clock - 1.2, k: 0.35 };
    buzz(Math.min(1, 0.3 + w.impact * 0.1), 160);
  }
  if (x === 'hit' || x === 'wreck') {
    boom = { p: [...w.s.p], t: clock, k: 2 };
    thr = stop = 0;
    say();
    if (x === 'wreck' && au) puff(300, 1.4, 1.6);
    downAt = clock;
    buzz(1, 500);
    for (const h of hands) h.mode = null;
    mouse = null;
  }
}
const carry = () => {
  if (clock - (boom?.t ?? 0) < 0.7) return;
  revive(w);
  w.foe = w.spot = null;
  w.foes = [];
  w.foeAt = null;
  pulses = [];
  marks = [];
  mark = null;
  fire = true;
  trailAt = -9;
  tt = [];
  thr = stop = 0;
  Object.assign(yoke, { lever: 0, cut: false });
  held = plan = null;
  if (scheme) aimAt = [...nose];
  nextRun = 0;
  assign(w.job?.run ?? 1);
};
function torpedo() {
  if (w.over || w.t.state === 'live') return;
  launch(w, nextD(w));
  event('launch');
}
function mode() {
  const n = Object.keys(MODES);
  mix = n[(n.indexOf(mix) + 1) % n.length];
  say(
    'Flight: ' + mix.toLowerCase(),
    {
      Real: 'You keep drifting until you burn the other way',
      Mixed: 'Thrust bends your drift towards your nose',
      Arcade: 'You go where you point, and slow down when you let go',
    }[mix],
    3,
  );
}
function dark() {
  if (w.over || clock - sentPulse < 2.5) return;
  fire = true;
  buzz(
    0.45,
    45,
    hands.find((h) => !h.right && h.src),
  );
}
const qi = new T.Quaternion(),
  vt = new T.Vector3();
// steer: a direction in the seat's frame becomes where the nose should point
function steer(d) {
  if (FPV) return;
  vt.copy(d).normalize().applyQuaternion(qi.copy(tank.quaternion).invert());
  aimAt = [vt.x, vt.y, vt.z];
}
// your resting hand is 'straight ahead'. From there the ship points exactly along the line drawn from your hand
const ease = new T.Quaternion(),
  soft = new T.Vector3(0, 0, -1),
  handDir = new T.Vector3(0, 0, -1);
function wrist(d, dt) {
  if (!neutral) {
    neutral = d.clone();
    ease.setFromUnitVectors(neutral, new T.Vector3(0, 0, -1));
  }
  vt.copy(d).applyQuaternion(ease);
  soft.lerp(vt, 1 - Math.exp(-dt * 18)).normalize();
  handDir.copy(soft);
  steer(soft);
}
// follow: the view swings round behind the way you are moving, and slowly levels itself
const FWD = new T.Vector3(0, -0.04, -1).normalize(),
  fv = new T.Vector3(),
  fq = new T.Quaternion(),
  fe = new T.Quaternion(),
  upv = new T.Vector3();
let swing = 0;
const heading = () => {
  const V = L3(w.s.v),
    m = Math.min(1, V / 3);
  const d = mad(mul(nose, 1 - m * 0.75), w.s.v, V > 0.01 ? (m * 0.75) / V : 0);
  fv.set(d[0], d[1], d[2]).normalize().applyQuaternion(tank.quaternion);
  return Math.round(fv.angleTo(FWD) * 57.3);
};
function follow(dt, held) {
  if (FPV) return;
  const moving = !held && !w.over && !(w.out > 0) && thr > 0.02;
  swing += ((moving ? 1 : 0) - swing) * (1 - Math.exp(-dt * (moving ? 2.2 : 7)));
  if (swing < 0.01) return;
  heading();
  const ang = fv.angleTo(FWD);
  if (ang > 1e-3) {
    fq.setFromUnitVectors(fv, FWD);
    const rate = Math.min(1.5, Math.max(0, ang - 0.02) * 2.1) * swing;
    fe.identity().slerp(fq, Math.min(1, (rate * dt) / ang));
    tank.quaternion.premultiply(fe);
  }
  upv.set(0, 1, 0).applyQuaternion(tank.quaternion);
  const flat = 1 - Math.abs(upv.z);
  if (flat > 0.1) {
    const roll = Math.atan2(upv.x, upv.y);
    fe.setFromAxisAngle(FWD, 0);
    fe.setFromAxisAngle(new T.Vector3(0, 0, 1), roll * Math.min(1, dt * 0.9 * flat * swing));
    tank.quaternion.premultiply(fe);
  }
  tank.quaternion.normalize();
}
function turn(q, z) {
  if (FPV) return;
  tank.quaternion.premultiply(q).normalize();
  zoom = Math.max(0.0035, Math.min(0.06, zoom * z));
}
// ---------- hands
const hands = [0, 1].map((i) => {
  const c = ren.xr.getController(i),
    g = ren.xr.getControllerGrip(i),
    h = ren.xr.getHand(i);
  scene.add(c, g, h);
  const o = {
    i,
    c,
    g,
    h,
    src: null,
    p: new T.Vector3(),
    q: new T.Quaternion(),
    tip: new T.Vector3(),
    dir: new T.Vector3(),
    from: new T.Vector3(),
    mode: null,
    held: 0,
    live: false,
    btn: [],
  };
  c.addEventListener('connected', (e) => {
    o.src = e.data;
    o.right = e.data.handedness !== 'left';
  });
  c.addEventListener('disconnected', () => {
    o.src = null;
    drop1(o);
  });
  for (const n of ['select', 'squeeze']) {
    c.addEventListener(n + 'start', () => {
      o.held++;
      grab(o, n);
    });
    c.addEventListener(n + 'end', () => {
      o.held = Math.max(0, o.held - 1);
      if (n === 'squeeze' || o.src?.hand) drop1(o);
      if (n === 'select') o.busy = false;
    });
  }
  return o;
});
const buzz = (a, ms, o) => {
  for (const h of o ? [o] : hands)
    try {
      h.src?.gamepad?.hapticActuators?.[0]?.pulse(a, ms);
    } catch {}
};
function track() {
  let any = false;
  for (const o of hands) {
    o.live = false;
    if (!o.src) continue;
    const j = o.src.hand && o.h.joints,
      a = j?.['index-finger-tip'],
      b = j?.['thumb-tip'];
    if (a && b && a.visible) {
      o.p.copy(a.position).add(b.position).multiplyScalar(0.5);
      o.tip.copy(a.position);
      o.q.copy(o.c.quaternion);
      o.live = true;
    } else if (!o.src.hand && o.g.visible) {
      o.p.copy(o.g.position);
      o.q.copy(o.g.quaternion);
      o.live = true;
    }
    o.from.copy(o.c.position);
    o.dir.set(0, 0, -1).applyQuaternion(o.c.quaternion);
    if (!o.src.hand) o.tip.copy(o.p).addScaledVector(o.dir, 0.06);
    // into the seat's frame
    for (const v of [o.p, o.tip, o.from]) pit.worldToLocal(v);
    o.dir.applyQuaternion(qi.copy(pit.quaternion).invert());
    o.q.premultiply(qi);
    any ||= o.live;
    const b2 = o.src.gamepad?.buttons || [],
      hit = (n) => {
        const d = !!b2[n]?.pressed,
          r = d && !o.btn[n];
        o.btn[n] = d;
        return r;
      };
    if (!o.src.hand) {
      if (hit(4)) o.right ? (FPV ? swapStick() : nextScheme()) : dark();
      if (FPV && o.right) cutButton(hit(5), o.btn[5]);
      if (hit(5) && !o.right) {
        rate = !rate;
        say();
      }
      if (hit(3)) recentre();
    }
    o.squeeze = o.src.hand ? 0 : b2[1]?.value || 0;
    o.trig = o.src.hand ? (o.held && o.mode !== 'view' ? 0.84 : 0) : b2[0]?.value || 0;
  }
  return any;
}
// grips hold the display, triggers fly. With bare hands, one pinch flies and two pinches hold the display
function grab(o, n) {
  track();
  if (w.over) {
    o.busy = true;
    carry();
    return;
  }
  if (FPV) return;
  if (!o.live) return;
  if (n === 'select' && !o.src.hand) return;
  if (o.src.hand) {
    const q = hands[1 - o.i];
    if (q.held && q.src?.hand) {
      o.mode = q.mode = 'view';
      pair = null;
    }
    return;
  }
  o.mode = 'view';
  pair = null;
  buzz(0.3, 25, o);
}
function drop1(o) {
  o.mode = null;
  pair = null;
}
// ---------- ways to fly. A on the right controller goes to the next one
const SCHEMES = [
  ['Classic', 'Point to aim, trigger burns'],
  ['Point and burn', 'Squeeze, then turn your wrist to steer'],
  ['Draw the burn', 'Half squeeze and pull to plan. Full squeeze burns'],
  ['Thumbsticks', 'Left stick turns, trigger burns'],
];
const ORDER = [2, 1, 0, 3]; // Draw the burn comes first
let scheme = 2,
  held = null, // the squeeze in progress: where the hand was, and what it is doing
  plan = null; // Draw the burn: { dir, thr, len, on }
try {
  const i = +(localStorage.getItem('fly') ?? 2);
  if (ORDER.includes(i)) scheme = i;
} catch {}
function setScheme(i) {
  scheme = i;
  held = plan = neutral = null;
  aimAt = [...nose];
  try {
    localStorage.setItem('fly', i);
  } catch {}
}
function nextScheme() {
  setScheme(ORDER[(ORDER.indexOf(scheme) + 1) % ORDER.length]);
  say(...SCHEMES[scheme]);
  toast = clock + 4;
  buzz(0.5, 60);
}
// a direction or offset in the seat's frame, as the ship's world sees it
const toSpace = (v) => vt.copy(v).applyQuaternion(qi.copy(tank.quaternion).invert()).toArray();
function pointAndBurn(o) {
  // every squeeze starts from where the ship points now, so a still hand flies straight
  held ??= { from: o.dir.clone(), base: [...nose] };
  const q = new T.Quaternion().setFromUnitVectors(held.from, o.dir),
    a = 2 * Math.acos(Math.min(1, Math.abs(q.w))),
    x = new T.Vector3(q.x, q.y, q.z);
  const d = new T.Vector3(...held.base).applyQuaternion(tank.quaternion);
  if (a > 0.01) d.applyAxisAngle(x.normalize(), Math.min(3, Math.max(0, a - 0.03) * 1.9));
  steer(d);
  thr = Math.max(0, (o.trig - 0.06) / 0.94);
}
function drawTheBurn(o) {
  held ??= { from: o.p.clone() };
  const d = o.p.clone().sub(held.from),
    len = d.length(),
    on = len > 0.025 && (o.src.hand || o.trig > (plan?.on ? 0.6 : 0.82));
  if (on !== !!plan?.on) buzz(on ? 0.7 : 0.25, 40, o);
  plan = {
    dir: len > 0.025 ? unit3(toSpace(d)) : (plan?.dir ?? [...nose]),
    thr: Math.min(1, Math.max(0, (len - 0.025) / 0.2)),
    len,
    on,
  };
  aimAt = plan.dir;
  if (on) thr = Math.max(0.08, plan.thr);
}
function letGo() {
  held = plan = null;
}
function controls(dt) {
  if (FPV) return seat(dt);
  thr = stop = 0;
  const R = hands.find((h) => h.right && h.live),
    squeezed = R && !viewing() && !R.busy && !R.mode && !w.over && R.trig > 0.08;
  if (scheme && !squeezed) letGo();
  if (viewing()) return;
  for (const o of hands) {
    if (!o.live) continue;
    if (o.right) {
      if (!scheme) {
        if (!o.mode && (neutral || o.trig > 0.03)) wrist(o.dir, dt);
        if (!o.busy && !o.mode) thr = Math.max(0, (o.trig - 0.06) / 0.94);
      } else if (scheme === 3) {
        if (squeezed) thr = Math.max(0, (o.trig - 0.06) / 0.94);
      } else if (squeezed) [pointAndBurn, drawTheBurn][scheme - 1](o);
      else if (scheme < 3) aimAt = [...nose];
      const ax = o.src.gamepad?.axes || [],
        x = ax[2] || 0,
        y = ax[3] || 0;
      if (Math.hypot(x, y) > 0.15) {
        looking = clock;
        turn(new T.Quaternion().setFromEuler(new T.Euler(-y * dt * 1.6, x * dt * 2, 0)), 1);
      }
    } else {
      if (!o.busy && !o.mode) {
        // a tap in the hand as you squeeze past silent
        if (o.trig > QUIET && stop <= QUIET) buzz(0.5, 35);
        stop = o.trig;
      }
      const ax = o.src.gamepad?.axes || [],
        x = ax[2] || 0,
        y = ax[3] || 0,
        m = Math.hypot(x, y);
      if (scheme === 3 && m > 0.15) {
        // stick up is nose up, as you see it
        const e = new T.Vector3(...aimAt).applyQuaternion(tank.quaternion);
        e.applyAxisAngle(new T.Vector3(0, 1, 0), -x * m * dt * 1.9);
        const side = new T.Vector3().crossVectors(e, new T.Vector3(0, 1, 0));
        if (side.lengthSq() > 0.02 || y * e.y > 0) e.applyAxisAngle(side.normalize(), -y * m * dt * 1.6);
        steer(e);
      }
    }
  }
  if (thr < 0.04) thr = 0;
  if (stop < 0.04) stop = 0;
}
let pair = null,
  looking = -9;
const viewing = () => hands[0].mode === 'view' && hands[1].mode === 'view';
// both hands hold the display like a ball: their line turns it, their spread zooms it, and moving both together rolls it any way you push
function twoHands() {
  if (!viewing()) {
    pair = null;
    return;
  }
  const a = hands[0],
    b = hands[1],
    d = b.p.clone().sub(a.p),
    m = a.p.clone().add(b.p).multiplyScalar(0.5).sub(SHIP),
    now = { d, m, qa: a.q.clone(), qb: b.q.clone() };
  if (pair && d.length() > 0.04 && pair.d.length() > 0.04) {
    const u0 = pair.d.clone().normalize(),
      u = d.clone().normalize(),
      sw = new T.Quaternion().setFromUnitVectors(u0, u);
    const tw = (q0, q1) => {
        const r = q1.clone().multiply(q0.clone().invert());
        if (r.w < 0) r.set(-r.x, -r.y, -r.z, -r.w);
        return 2 * Math.atan2(r.x * u.x + r.y * u.y + r.z * u.z, r.w);
      },
      wrist = (tw(pair.qa, a.q) + tw(pair.qb, b.q)) / 2;
    const mv = m.clone().sub(pair.m),
      roll = new T.Vector3(-mv.y, mv.x, 0).multiplyScalar(1 / 0.3),
      rl = roll.length(),
      q = new T.Quaternion().setFromAxisAngle(u, a.src?.hand ? 0 : wrist * 0.8).multiply(sw);
    if (rl > 1e-6) q.premultiply(new T.Quaternion().setFromAxisAngle(roll.multiplyScalar(1 / rl), rl));
    turn(q, d.length() / pair.d.length());
  }
  pair = now;
}
function recentre() {
  const p = new T.Vector3(),
    d = new T.Vector3();
  cam.getWorldPosition(p);
  cam.getWorldDirection(d);
  neutral = null;
  pit.position.copy(p);
  pit.rotation.set(0, Math.atan2(-d.x, -d.z), 0);
  pit.updateMatrixWorld(true);
}
// ---------- drawing
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  unit3 = (a) => mul(a, 1 / (L3(a) || 1));
const rim = fib(900);
function forecast(T1, dt) {
  const A = [[0, 0, 0]];
  if (FPV) {
    for (let u = dt; u < T1; u += dt) A.push(mul(w.s.v, u));
    return A;
  }
  let p = [0, 0, 0],
    v = [...w.s.v],
    n = [...nose];
  const acc = L3(w.s.a);
  for (let u = 0; u < T1; u += dt) {
    v = fly(v, n, acc > 0.001 ? Math.max(thr, 0.05) : 0, mix, dt);
    v = mad(v, n, acc * dt);
    if (stop) {
      const V = L3(v);
      v = V > 0 ? mul(v, Math.max(0, 1 - (brakes(mix) * stop * dt) / V)) : v;
    }
    p = mad(p, v, dt);
    A.push(p);
  }
  return A;
}
// arrows that run along a path, at the speed you are really moving
let flow = 0;
function arrows(A, c, al, eye, big = 1) {
  const gap = 0.062 / zoom,
    z = (0.0105 * big) / zoom;
  let left = (flow % 1) * gap,
    gone = 0;
  const all = A.reduce((n, p, i) => n + (i ? L3(sub(p, A[i - 1])) : 0), 0);
  for (let i = 1; i < A.length; i++) {
    const d = sub(A[i], A[i - 1]),
      L = L3(d);
    if (L < 1e-6) continue;
    const u = mul(d, 1 / L);
    while (left <= L) {
      const p = mad(A[i - 1], u, left),
        at = (gone + left) / (all || 1),
        f = al * Math.min(1, at * 12) * (1 - at) ** 0.4;
      let x = cross3(u, eye);
      // pointing straight at you or away: the arrow turns into a small diamond
      if (L3(x) < 0.15) {
        const a = unit3(cross3(eye, [0, 1, 0.01])),
          b = cross3(eye, a);
        const q = [mad(p, a, z), mad(p, b, z), mad(p, a, -z), mad(p, b, -z)];
        for (let k = 0; k < 4; k++) ink.add(q[k], q[(k + 1) % 4], c, f, 1.5 * big);
      } else {
        x = unit3(x);
        const b = mad(p, u, -z * 1.3);
        ink.add(mad(b, x, z), p, c, f, 2.8 * big);
        ink.add(mad(b, x, -z), p, c, f, 2.8 * big);
      }
      left += gap;
    }
    left -= L;
    gone += L;
  }
}
// where a burn would take you: the burn itself, then the drift after it
// returns the drift after the burn, for the arrows
function preview(dir, t, eye) {
  const o = {
      p: [0, 0, 0],
      v: [...w.s.v],
      a: [...w.s.a],
      nose: [...nose],
      up: [...(w.s.up ?? [0, 1, 0])],
      om: [...(w.s.om ?? [0, 0, 0])],
      mass: w.s.mass,
    },
    h = 0.12,
    A = [];
  let was = o.p;
  for (let i = 0; i * h < 26; i++) {
    const on = i * h < 5.4;
    helm(o, h, on ? dir : null, on ? t : 0, 0, mix);
    o.p = mad(o.p, o.v, h);
    if (i % 3 !== 2) continue;
    const at = mad(w.s.p, o.p, 1),
      hit = close.some((k) => L3(sub(at, k.p)) < k.r * 1.04 + 0.4);
    if (on) ink.add(was, o.p, hit ? RED : INK, 0.9, 1.8);
    else {
      if (!A.length) A.push(was);
      A.push(o.p);
    }
    was = o.p;
    if (hit) {
      const X = unit3(cross3(Math.abs(eye[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0], eye));
      circle(o.p, 0.02 / zoom, RED, 1, X, cross3(eye, X));
      break;
    }
  }
  arrows(A, WARN, 1, eye, 1.15);
}
function circle(c, r, col, al = 1, A = [1, 0, 0], B = [0, 0, 1]) {
  for (let i = 0; i < 24; i++) {
    const g = (i / 24) * TAU,
      g2 = ((i + 1) / 24) * TAU;
    ink.add(
      mad(mad(c, A, Math.cos(g) * r), B, Math.sin(g) * r),
      mad(mad(c, A, Math.cos(g2) * r), B, Math.sin(g2) * r),
      col,
      al,
      1.6,
    );
  }
}
// a place to go: its height over your own level is drawn, because depth alone is hard to judge
function marker(P, fast, al, r0) {
  // the display fades out at its edge, so a far target waits just inside it, in the right direction
  const p0 = sub(P, w.s.p),
    p = FPV ? p0 : mul(p0, Math.min(1, 4.2 / zoom / (L3(p0) || 1))),
    f = [p[0], 0, p[2]],
    c = fast ? WARN : GREEN,
    n = 14,
    r = Math.max(r0, FPV ? 0.025 * L3(p0) : 0.035 / zoom); // never too small to find
  globe(p, r, w.job, L3(p0) < r0, al);
  if (FPV) return;
  circle(f, 0.01 / zoom, DIM, al);
  ink.add(f, p, DIM, al, 1.2);
  for (let i = 0; i < n; i++) ink.add(mul(p, i / n), mul(p, (i + 0.5) / n), c, al, 1.5);
}
function chevrons(d, r, st, n, c, eye) {
  const e = mul(d, 1 / L3(d));
  let s = [e[1] * eye[2] - e[2] * eye[1], e[2] * eye[0] - e[0] * eye[2], e[0] * eye[1] - e[1] * eye[0]];
  const l = L3(s);
  if (l < 0.02) return;
  s = mul(s, 1 / l);
  const k = 1 / zoom;
  for (let i = 0; i < n; i++) {
    const t = mul(e, (r + st * i) * k),
      b = mad(t, e, -0.011 * k);
    ink.add(mad(b, s, 0.009 * k), t, c, 1, 1.6);
    ink.add(t, mad(b, s, -0.009 * k), c, 1, 1.6);
  }
}
// the box, what it has told you, and where to take it
const box = (() => {
  const g = new T.BoxGeometry(1.3, 0.9, 0.9),
    U = { uT: { value: new T.Vector3() } },
    m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        uniforms: U,
        vertexShader: me.m.material.vertexShader,
        fragmentShader: me.m.material.fragmentShader,
      }),
    ),
    l = new T.LineSegments(new T.EdgesGeometry(g), new T.LineBasicMaterial({ transparent: true, depthWrite: false }));
  m.add(l);
  m.matrixAutoUpdate = false;
  m.frustumCulled = l.frustumCulled = false;
  tank.add(m);
  const lamp = new T.Sprite(heat.material.clone());
  lamp.material.color.setRGB(0.25, 1.4, 0.9);
  lamp.material.depthTest = true;
  lamp.visible = false;
  pit.add(lamp);
  return { m, l, U, lamp };
})();
// a target you fly into: a hairline globe at its real size. While you hold still inside, it fills from the bottom up
function globe(c, r, j, inside, al) {
  const slow = L3(w.s.v) < JOB.slow,
    col = inside && !slow ? RED : GREEN,
    k = (j.hold || 0) / JOB.hold,
    F = inside ? 1 : 0.55,
    x = [1, 0, 0],
    y = [0, 1, 0],
    z = [0, 0, 1];
  circle(c, r, col, al * F, x, y);
  circle(c, r, col, al * F, z, y);
  circle(c, r, col, al * F, x, z);
  circle(c, r, col, al * F * 0.6, [0.707, 0, 0.707], y);
  circle(c, r, col, al * F * 0.6, [0.707, 0, -0.707], y);
  for (let i = 0; i < 12; i++) {
    const h = (i + 0.5) / 6 - 1;
    if ((i + 0.5) / 12 < k) circle([c[0], c[1] + h * r, c[2]], r * Math.sqrt(1 - h * h), WARN, 1, x, z);
  }
  if ((k * 10) | 0 && ((k * 10) | 0) !== j.click) {
    buzz(0.3, 25);
    if (au) puff(900 + 900 * k, 0.05, 0.5, 'bandpass', 3);
  }
  j.click = (k * 10) | 0;
}
function mission(eye) {
  const j = w.job;
  box.m.visible = box.lamp.visible = false;
  box.l.visible = true;
  if (!j || w.over) return;
  const put = (p, n, glow) => {
    const A = unit3(cross3(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])),
      B = cross3(n, A);
    box.m.visible = true;
    // prettier-ignore
    box.m.matrix.set(n[0], A[0], B[0], p[0], n[1], A[1], B[1], p[1], n[2], A[2], B[2], p[2], 0, 0, 0, 1);
    box.m.matrixWorldNeedsUpdate = true;
    box.U.uT.value.set(0.3, 1, 0.5).multiplyScalar(0.12 + 0.75 * glow);
    box.l.material.color.setRGB(0.3, 1, 0.5);
    box.l.material.opacity = 0.15 + 0.85 * glow;
  };
  if (j.state === 'find') {
    const rel = sub(j.box.p, w.s.p),
      D = L3(rel),
      far = D * zoom;
    // the box is simply there, dark, with a dim light that blinks. Rocks hide both
    if (far < RAD * 0.85) {
      put(rel, [0.8, 0.1, 0.6], 0);
      box.l.visible = D < JOB.show;
      const on = (clock % 1.5) / 0.3;
      if (on < 1) {
        box.lamp.visible = true;
        box.lamp.position.copy(V(rel)).multiplyScalar(zoom).applyQuaternion(tank.quaternion).add(SHIP);
        box.lamp.scale.setScalar(0.06 + 0.03 * far);
        box.lamp.material.opacity = JOB.lamp * Math.sin(Math.PI * on);
      }
    }
    if (D < JOB.show) globe(rel, JOB.grab, j, D < JOB.grab, Math.min(1, (JOB.show - D) / 8));
  } else {
    if (j.state === 'carry') {
      put(mul(nose, -(MYSIZE[0] / 2 + 0.85)), nose, 0.35 + 0.25 * Math.sin(clock * 5));
      const d = sub(j.drop.p, w.s.p),
        D = L3(d);
      marker(j.drop.p, false, 1, JOB.drop);
    }
  }
}
// rounds in flight, and what they do to rock
let chipAt = 0;
function battle() {
  for (const b of w.rounds || []) {
    const p = rel2(b.p),
      u = mul(b.v, 1 / L3(b.v));
    ink.add(mad(p, u, -2.6), p, [1, 0.5, 0.22], 1, 2);
    if (L3(p) < 120) ink.add(mad(p, u, -5.5), mad(p, u, -2.6), [0.8, 0.2, 0.08], 0.6, 1.2);
  }
  for (const c of w.chips || []) {
    const a = (w.time - c.t) / 3.6;
    if (a > 0.45) continue;
    if (!c.s)
      c.s = Array.from({ length: 7 }, () =>
        unit3([c.n[0] + Math.random() * 1.8 - 0.9, c.n[1] + Math.random() * 1.8 - 0.9, c.n[2] + Math.random() * 1.8 - 0.9]),
      );
    const p = rel2(c.p);
    if (a < 0.07) dust.add(p, [1, 0.9, 0.7], 1, 7);
    for (const [i, d] of c.s.entries()) dust.add(mad(p, d, a * (6 + i * 2)), [1, 0.62, 0.28], 1 - a / 0.45, 2.2);
    if (!c.heard && au && clock > chipAt) {
      c.heard = true;
      chipAt = clock + 0.035;
      const D = L3(p);
      if (D < 60) puff(900 + Math.random() * 1500, 0.07, 0.35 / (1 + (D / 14) ** 2), 'bandpass', 2);
    }
  }
  for (const b of crew) {
    const e = b.e;
    if (!e?.firing || Math.random() < 0.3) continue;
    const p = mad(rel2(e.p), e.nose, (e.shot % 2 ? 1 : -1) * 2.6);
    dust.add(p, [1, 0.75, 0.45], 1, 9);
    ink.add(p, mad(p, e.gdir, 3), [1, 0.7, 0.35], 1, 3);
  }
}
const rel2 = (p) => sub(p, w.s.p);
// puffs from the small thrusters at each end of a hull, on whichever faces are pushing just now
function jets(o, at, [L, W, H], slide, c, al) {
  const n = o.nose,
    A = unit3(cross3(n, o.up ?? [0, 1, 0])),
    B = cross3(n, A);
  for (const e of [1, -1]) {
    const f = cross3(o.al ?? [0, 0, 0], mul(n, e)),
      x = slide ? mad(f, slide, 1) : f;
    for (const [d, half] of [
      [A, W / 2],
      [B, H / 2],
    ]) {
      const k = dot3(x, d);
      if (Math.abs(k) < 0.12) continue;
      const out = k > 0 ? -1 : 1,
        m = Math.min(1, Math.abs(k)) * (0.8 + 0.4 * Math.random()),
        p = mad(mad(at, n, e * L * 0.42), d, out * half);
      for (const g of [-0.12, 0, 0.12])
        ink.add(
          mad(p, n, g * W),
          mad(mad(p, d, out * (0.25 + 0.75 * m) * L * 0.34), n, g * 3.5 * W * m),
          c,
          al * (0.35 + 0.65 * m) * (g ? 0.55 : 1),
          g ? 1.4 : 2.2,
        );
    }
  }
}
// ---------- first person: the seat, the stick, the lever, and a small map of everything round you
const yoke = { pitch: 0, yaw: 0, roll: 0, lever: 0, cut: false, sim: false }, // what the pilot is asking for
  grips = { stick: null, lever: null };
let reach = 200, // how far the map shows, in units: 50 km
  cutAt = 0;
try {
  yoke.sim = localStorage.getItem('stick') === 'sim';
} catch {}
// a dead spot in the middle, then gentle, then strong
const bend = (x, dead) => Math.sign(x) * Math.min(1, Math.max(0, (Math.abs(x) - dead) / (1 - dead))) ** 1.6;
function swapStick() {
  yoke.sim = !yoke.sim;
  try {
    localStorage.setItem('stick', yoke.sim ? 'sim' : 'easy');
  } catch {}
  tell(yoke.sim ? 'Pilot stick' : 'Easy stick', yoke.sim ? 'Tilt rolls, twist turns' : 'Tilt turns, twist rolls', 4);
  buzz(0.5, 60);
}
function setCut(on) {
  if (yoke.cut === on) return;
  yoke.cut = on;
  buzz(on ? 0.6 : 0.4, on ? 90 : 45);
  if (au) tone(on ? 220 : 330, 0.18, 0.2, au.vol, 'sine', on ? 110 : 440);
}
// tap to switch, or hold for as long as you want to drift
function cutButton(pressed, down) {
  if (pressed) {
    cutAt = clock;
    setCut(!yoke.cut);
  } else if (!down && cutAt) {
    if (clock - cutAt > 0.5) setCut(false);
    cutAt = 0;
  }
}
function setLever(x) {
  const c = SEAT.click,
    was = yoke.lever;
  x = Math.max(0, Math.min(1, x));
  yoke.lever = x;
  if ((was <= c && x > c) || (was > c && x <= c)) {
    buzz(
      0.9,
      35,
      hands.find((h) => !h.right && h.src),
    );
    if (au) puff(1900, 0.03, 0.5, 'bandpass', 3);
  } else if ((was > 0 && x === 0) || (was < 1 && x === 1))
    buzz(
      0.5,
      30,
      hands.find((h) => !h.right && h.src),
    );
}
function seat() {
  stop = thr = 0;
  let steering = false;
  for (const o of hands) {
    if (!o.live || w.over) continue;
    const hand = !!o.src.hand,
      ax = o.src.gamepad?.axes || [],
      on = hand ? o.held > 0 : o.squeeze > 0.5 || (o.right && o.trig > 0.5);
    if (o.busy) continue;
    if (o.right) {
      if (!on) continue;
      steering = true;
      // wherever your wrist is when you take hold is the middle
      if (!grips.stick) {
        grips.stick = { q: o.q.clone() };
        buzz(0.35, 25, o);
      }
      const d = o.q.clone().multiply(grips.stick.q.clone().invert());
      if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
      const a = 2 * Math.acos(Math.min(1, d.w)),
        z = a > 1e-4 ? a / Math.sin(a / 2) / 0.56 : 0, // right over at 32 degrees
        tilt = bend(-d.z * z, 0.12),
        twist = bend(-d.y * z, 0.16);
      yoke.pitch = bend(d.x * z, 0.12);
      yoke.yaw = yoke.sim ? twist : tilt;
      yoke.roll = yoke.sim ? tilt : twist;
    } else {
      if (!on) grips.lever = null;
      else {
        if (!grips.lever) {
          grips.lever = { z: o.p.z, at: yoke.lever };
          buzz(0.35, 25, o);
        }
        const g = grips.lever,
          c = SEAT.click;
        let x = g.at + (g.z - o.p.z) / 0.24;
        // the click holds the lever for the first centimetre or so past it
        if (g.at <= c && x > c) x = Math.max(c, x - 0.06);
        if (g.at > c && x < c) x = Math.min(c, x + 0.06);
        setLever(x);
      }
      if (!hand) {
        if (o.trig > QUIET && stop <= QUIET && !grips.hard) buzz(0.5, 35, o);
        grips.hard = o.trig > QUIET;
        stop = o.trig < 0.04 ? 0 : o.trig;
      }
      const y = ax[3] || 0;
      if (Math.abs(y) > 0.3) reach = Math.max(70, Math.min(450, reach * Math.exp(y * 0.025)));
    }
  }
  if (!steering) {
    grips.stick = null;
    yoke.pitch = yoke.yaw = yoke.roll = 0;
  }
}
function flatKeys(k, down) {
  if (k === 'b' && down) setCut(!yoke.cut);
  else if (k === 'w' && down) setLever(yoke.lever + 0.05);
  else if (k === 's' && down) setLever(yoke.lever - 0.05);
  else if (k === 'q') yoke.roll = down ? -0.8 : 0;
  else if (k === 'e') yoke.roll = down ? 0.8 : 0;
  else return false;
  return true;
}
// turn the world so that the nose is always straight ahead of the seat
const basis = new T.Matrix4();
function facing() {
  const n = w.s.nose ?? nose,
    u = w.s.up ?? [0, 1, 0];
  basis.makeBasis(V(cross3(n, u)), V(u), V(mul(n, -1)));
  tank.quaternion.setFromRotationMatrix(basis).invert();
}
const map = FPV && {
    g: new T.Group(),
    at: new T.Vector3(0, -0.36, -0.62),
    size: 0.19, // radius in metres
  },
  seatInk = FPV && Lines(500, pit, false);
if (FPV) {
  pit.add(map.g);
  map.g.position.copy(map.at);
  map.ink = Lines(2400, map.g, false);
  map.rocks = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 1),
    new T.ShaderMaterial({
      vertexShader:
        'varying vec3 p;void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader:
        'varying vec3 p;void main(){vec3 n=normalize(cross(dFdx(p),dFdy(p))),e=normalize(cameraPosition-p);float f=abs(dot(n,e));gl_FragColor=vec4(vec3(.1,.104,.115)*(.5+.6*max(0.,n.y))+vec3(.42,.44,.48)*pow(1.-f,2.5),1.);}',
    }),
    1100,
  );
  map.rocks.frustumCulled = false;
  map.g.add(map.rocks);
  // a dark bowl behind it, so the world outside does not show through
  const bowl = new T.Mesh(
    new T.SphereGeometry(map.size * 1.02, 40, 24),
    new T.MeshBasicMaterial({ color: 0x05040b, side: T.BackSide }),
  );
  bowl.position.copy(map.at);
  pit.add(bowl);
  for (const [t, y, c] of [
    ['quiet', 0.028, '#ff9a2e'],
    ['loud', 0.115, '#ff4a34'],
  ]) {
    const b = board(0.1, 0.03);
    b.userData.set([[t, 34, c]]);
    b.position.set(-0.41, -0.45 + y, -0.6);
    b.rotation.set(-0.35, 0.35, 0);
    pit.add(b);
  }
}
const rockAt = new T.Matrix4();
// what is inside: the frame, the lever, the stick, where you point and where you are really going, and the map
function inside(air, HC) {
  const I = seatInk,
    s = w.s,
    seen = (v) => vt.fromArray(v).applyQuaternion(tank.quaternion).toArray(),
    v = L3(s.v);
  I.start();
  // a few lines of frame that never move. They give your eyes something to hold on to, and redden as the hull goes
  const F = [
    [-0.5, 0.46, -0.95],
    [0.5, 0.46, -0.95],
    [0.86, -0.08, -0.85],
    [0.52, -0.56, -0.72],
    [-0.52, -0.56, -0.72],
    [-0.86, -0.08, -0.85],
  ];
  F.forEach((a, i) => I.add(a, F[(i + 1) % 6], HC, 0.5, 1.6));
  for (const [i, b] of [
    [0, [-0.45, 0.7, 0.3]],
    [1, [0.45, 0.7, 0.3]],
    [2, [1, -0.08, 0.4]],
    [5, [-1, -0.08, 0.4]],
  ])
    I.add(F[i], b, HC, 0.35, 1.6);
  // the lever: how fast you want to go on the left, how fast you are going on the right. Red while anyone could hear you
  const heard = s.sig > FOE.hush,
    base = [-0.34, -0.45, -0.6],
    H = 0.16,
    y = (l) => [base[0], base[1] + H * l, base[2]],
    side = (p, d) => [p[0] + d, p[1], p[2]];
  I.add(y(0), y(SEAT.click), heard ? RED : INK, 0.9, 2);
  I.add(y(SEAT.click), y(1), RED, heard ? 1 : 0.45, 2);
  for (const [l, d] of [
    [0, 0.012],
    [SEAT.click, 0.022],
    [1, 0.012],
  ])
    I.add(side(y(l), -d), side(y(l), d), l > SEAT.click ? RED : INK, 0.9, 2);
  {
    const l = y(yoke.lever),
      c = yoke.cut ? DIM : yoke.lever > SEAT.click ? RED : WARN,
      a = [l[0] - 0.03, l[1] + 0.009, l[2]],
      b = [l[0] - 0.03, l[1] - 0.009, l[2]],
      q = y(leverFor(v));
    I.add(a, side(l, -0.004), c, 1, 3);
    I.add(b, side(l, -0.004), c, 1, 3);
    I.add(a, b, c, 1, 3);
    I.add(side(q, 0.006), side(q, 0.03), WARN, 1, 4);
  }
  // the stick
  {
    const c = [0.34, -0.38, -0.6],
      z = 0.042,
      on = !!grips.stick || !!mouse,
      al = on ? 1 : 0.4;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU,
        b = ((i + 1) / 24) * TAU;
      I.add(
        [c[0] + Math.cos(a) * z, c[1] + Math.sin(a) * z, c[2]],
        [c[0] + Math.cos(b) * z, c[1] + Math.sin(b) * z, c[2]],
        INK,
        0.6 * al,
        1.4,
      );
    }
    const x = yoke.sim ? yoke.roll : yoke.yaw,
      p = [c[0] + x * z, c[1] - yoke.pitch * z, c[2]],
      t = -(yoke.sim ? yoke.yaw : yoke.roll) * 0.9,
      q = [Math.cos(t) * 0.014, Math.sin(t) * 0.014];
    I.add(c, p, INK, al, 1.6);
    I.add([p[0] - q[0], p[1] - q[1], p[2]], [p[0] + q[0], p[1] + q[1], p[2]], WARN, al, 3.4);
  }
  if (!w.over) {
    // a small gap-cross where the nose points, and a ring with ears where you are really heading
    const far = 4;
    for (const [x, q] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ])
      I.add([x * 0.012 * far, q * 0.012 * far, -far], [x * 0.034 * far, q * 0.034 * far, -far], WARN, 1, 2.4);
    if (v > 0.25) {
      const d = seen(mul(s.v, 1 / v)),
        warn = danger && (clock * 6) % 1 < 0.6,
        c = warn ? RED : yoke.cut ? PALE : WARN,
        A = unit3(cross3(d, Math.abs(d[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0])),
        B = cross3(A, d),
        at = (x, q) => mul(mad(mad(d, A, x), B, q), far),
        z = 0.017;
      for (let i = 0; i < 20; i++) {
        if (yoke.cut && i % 4 > 1) continue;
        const a = (i / 20) * TAU,
          b = ((i + 1) / 20) * TAU;
        I.add(at(Math.cos(a) * z, Math.sin(a) * z), at(Math.cos(b) * z, Math.sin(b) * z), c, 1, 2.2);
      }
      I.add(at(z, 0), at(z * 2.1, 0), c, 1, 2.2);
      I.add(at(-z, 0), at(-z * 2.1, 0), c, 1, 2.2);
      I.add(at(0, z), at(0, z * 1.8), c, 1, 2.2);
    }
  }
  I.end();
  chart(air);
}
// the map: you in the middle, nose forward, everything in its true direction
function chart(air) {
  const M = map.ink,
    s = w.s,
    R = reach,
    K1 = map.size / R,
    px = 1 / K1, // one metre, in map units
    n = s.nose,
    up = s.up ?? [0, 1, 0],
    rt = cross3(n, up),
    rel = (p) => sub(p, s.p);
  map.g.scale.setScalar(K1);
  map.g.quaternion.copy(tank.quaternion);
  M.start();
  const ring = (c, r, A, B, col, al, wd = 1.2, seg = 40) => {
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * TAU,
        b = ((i + 1) / seg) * TAU;
      M.add(
        mad(mad(c, A, Math.cos(a) * r), B, Math.sin(a) * r),
        mad(mad(c, A, Math.cos(b) * r), B, Math.sin(b) * r),
        col,
        al,
        wd,
      );
    }
  };
  ring([0, 0, 0], R, rt, n, DIM, 0.8);
  ring([0, 0, 0], R / 2, rt, n, DIM, 0.35);
  ring([0, 0, 0], R, up, n, DIM, 0.22);
  ring([0, 0, 0], R, up, rt, DIM, 0.22);
  // rocks you have seen
  let i = 0;
  for (const k of w.rocks) {
    if (!k.n || !k.s || i >= 1100) continue;
    const p = rel(k.p),
      D = L3(p);
    if (D > R || k.r < R * 0.006) continue;
    const z = k.r * Math.min(1, (R - D) / (R * 0.06));
    rockAt.makeScale(z, z, z).setPosition(p[0], p[1], p[2]);
    map.rocks.setMatrixAt(i++, rockAt);
  }
  map.rocks.count = i;
  map.rocks.instanceMatrix.needsUpdate = true;
  if (!w.over) {
    // you
    const z = 0.011 * px,
      tip = mul(n, z * 1.3),
      l = mad(mul(n, -z), rt, -z * 0.7),
      r = mad(mul(n, -z), rt, z * 0.7);
    M.add(tip, l, WARN, 1, 2.4);
    M.add(tip, r, WARN, 1, 2.4);
    M.add(l, r, WARN, 1, 2.4);
    // where you will be over the next few seconds if nothing changes
    for (let t = 0; t < 10; t++) M.add(mul(s.v, t * 2.4), mul(s.v, t * 2.4 + 1.4), danger ? RED : INK, 1 - t / 11, 2);
    // something with a place: its spot, and its height over your level
    const put = (P, c, z, al = 1, wd = 2.4) => {
      const D = L3(P),
        out = D > R,
        p = out ? mul(P, R / D) : P,
        e = z * px * (out ? 0.7 : 1),
        q = [mad(p, rt, e), mad(p, up, e), mad(p, rt, -e), mad(p, up, -e)];
      for (let j = 0; j < 4; j++) M.add(q[j], q[(j + 1) % 4], c, al, wd);
      if (!out) M.add(p, mad(p, up, -dot3(p, up)), c, 0.4 * al, 1.2);
      return p;
    };
    const inside = (a, u, m) => {
      // the part of a ray that crosses the map
      const b = dot3(a, u),
        c = dot3(a, a) - R * R,
        q = b * b - c;
      if (q <= 0) return null;
      const t0 = Math.max(0, -b - Math.sqrt(q)),
        t1 = Math.min(m, -b + Math.sqrt(q));
      return t1 > t0 ? [mad(a, u, t0), mad(a, u, t1)] : null;
    };
    for (const e of w.foes || []) {
      const P = rel(e.p),
        D = L3(P);
      // a hunter is on the map only while you could see it out of the window
      if (e.open && D < RANGE) {
        const p = put(P, RED, 0.008, 1, 3);
        if (D <= R) M.add(p, mad(p, e.nose, 0.02 * px), RED, 1, 2.4);
      }
      if (e.light) {
        const A = unit3(cross3(e.look, Math.abs(e.look[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0])),
          B = cross3(e.look, A),
          t = Math.tan(FOE.half);
        for (let j = 0; j < (e.lock ? 1 : 6); j++) {
          const a = (j / 6) * TAU,
            u = e.lock ? mul(P, -1 / (D || 1)) : unit3(mad(mad(e.look, A, Math.cos(a) * t), B, Math.sin(a) * t)),
            x = inside(P, u, e.lock ? D : FOE.sight);
          if (x) M.add(x[0], x[1], RED, e.lock ? 1 : 0.5, e.lock ? 2.6 : 1.2);
        }
      }
    }
    for (const q of air) if (q.mark) put(rel(q.mark), RED, 0.005, (clock * 8) % 1 < 0.6 ? 1 : 0.3, 4);
    const j = w.job;
    if (j?.state === 'carry') {
      const p = put(rel(j.drop.p), GREEN, 0.009);
      M.add([0, 0, 0], p, GREEN, 0.4, 1.2);
    } else if (j?.state === 'find' && L3(rel(j.box.p)) < JOB.show) put(rel(j.box.p), GREEN, 0.007);
    arcs(M, R);
  }
  M.end();
}
function arcs(L, R) {
  for (const { u, t, c = RED } of marks) {
    const pa = (clock - t) / 1.8,
      a = unit3(cross3(u, Math.abs(u[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0])),
      b = cross3(a, u);
    for (let i = 0; i < 4; i++) {
      const th = 0.05 + 0.5 * (1 - (1 - pa) ** 2) - i * 0.11;
      if (th < 0.04) continue;
      const f = (1 - pa) * (1 - i * 0.2),
        P = (g) => mul(mad(mad(mul(u, Math.cos(th)), a, Math.cos(g) * Math.sin(th)), b, Math.sin(g) * Math.sin(th)), R);
      for (let j = 0; j < 40; j++) L.add(P((j / 40) * TAU), P(((j + 1) / 40) * TAU), c, f, i ? 1.2 : 2);
    }
    L.add(mul(u, R * 0.82), mul(u, R * 1.08), c, 1 - pa, 2);
  }
}
function draw() {
  const { s, t } = w,
    live = t.state === 'live' && !w.over,
    k = 1 / zoom,
    rel = (p) => sub(p, s.p);
  ink.start();
  streak.start();
  hud.start();
  dust.start();
  used = 0;
  const v = L3(s.v),
    acc = L3(s.a),
    burning = acc > 0.0001,
    R = (FPV ? 3 : RING) * k;
  tank.scale.setScalar(zoom);
  pit.updateMatrixWorld(true);
  tank.getWorldPosition(centre);
  cam.getWorldPosition(vt);
  tank.worldToLocal(vt);
  const eye = mul([vt.x, vt.y, vt.z], 1 / (vt.length() || 1));
  const path = (A, c, a, wd) => {
    for (let i = 1; i < A.length; i++) ink.add(A[i - 1], A[i], c, a, wd);
  };
  if (FPV) {
    // dust to feel movement against
    const G0 = 19;
    for (let i = -4; i <= 4; i++)
      for (let j = -4; j <= 4; j++)
        for (let l = -4; l <= 4; l++) {
          const q = [
            (Math.round(s.p[0] / G0) + i) * G0 - s.p[0],
            (Math.round(s.p[1] / G0) + j) * G0 - s.p[1],
            (Math.round(s.p[2] / G0) + l) * G0 - s.p[2],
          ];
          if (v > 0.4) streak.add(q, mad(q, s.v, 0.35), DIM, Math.min(0.75, 0.3 + v * 0.06), 0.8);
          else dust.add(q, [0.5, 0.52, 0.56], 0.5, 0.8);
        }
  }
  for (const q of w.ts || []) {
    const tr = q.tr || [],
      n = tr.length;
    for (let i = 1; i < n; i++) {
      const f = i / n;
      ink.add(rel(tr[i - 1]), rel(tr[i]), [0.55 + 0.45 * f, 0.18 + 0.68 * f * f, 0.17 + 0.58 * f * f], 0.9, 1.2);
    }
  }
  if (!w.over && !FPV) {
    // where you are drifting right now. While you burn it shows where you would go if you let go this moment
    flow += Math.min(0.03, (v * 3.6) / 60 / (0.062 / zoom));
    if (v > 0.08) {
      const A = [];
      for (let i = 0; i <= 12; i++) A.push(mul(s.v, i * 1.6));
      arrows(A, burning ? WARN : INK, plan && !plan.on ? 0.4 : 0.95, eye);
    }
    for (let i = 0; i < 16; i++) {
      const a = (RING * 0.2 + i * 0.016) * k,
        f = 1 - i / 16;
      ink.add(mul(nose, a), mul(nose, a + 0.006 * k), burning ? WARN : PALE, 0.75 * f, 1);
    }
  }
  if (!FPV && !w.over && plan && plan.len > 0.025) {
    // the pull: a thin line with a mark at each quarter of the throttle, and a red one where it starts to shout
    const full = 0.225,
      L = Math.min(plan.len, full) / zoom,
      c = plan.on ? WARN : INK;
    let x = cross3(plan.dir, eye);
    x = L3(x) > 0.05 ? unit3(x) : [1, 0, 0];
    ink.add([0, 0, 0], mul(plan.dir, L), c, 1, plan.on ? 3 : 1.8);
    for (const q of [0.25, 0.5, 0.75, 0.85, 1]) {
      const at = mul(plan.dir, (0.025 + 0.2 * q) / zoom),
        z = (q === 0.85 ? 0.011 : 0.006) / zoom,
        past = plan.thr >= q;
      ink.add(mad(at, x, z), mad(at, x, -z), q >= 0.85 ? RED : c, past ? 1 : 0.35, 1.4);
    }
    chevrons(plan.dir, Math.min(plan.len, full), 0.012, 1, c, eye);
    if (!plan.on) preview(plan.dir, Math.max(0.08, plan.thr), eye);
  }
  mission(eye);
  battle();
  // heat
  for (const h of heats) h.visible = false;
  heatL.intensity = 0;
  mark = null;
  const air = w.over
    ? []
    : (w.ts?.length ? w.ts : live ? [t] : [])
        .slice()
        .sort((a, b) => (b === w.t) - (a === w.t))
        .slice(0, heats.length);
  air.forEach((q, i) => {
    const bl = q === w.t ? w.blind : q.c?.blind;
    if (!bl) q.mark = [...q.p];
    if (bl) return;
    const r = rel(q.p),
      D = L3(r) || 1,
      u = mul(r, 1 / D),
      m = Math.min(RAD * 0.9, D * zoom),
      h = heats[i];
    h.visible = true;
    h.position.copy(V(u)).multiplyScalar(m).applyQuaternion(tank.quaternion).add(SHIP);
    const b = L3(q.a) > 0 ? 1 : 0.45,
      fl = 1 + 1.6 * Math.max(0, 1 - (w.time - q.at) / 5),
      z = Math.min(0.5, 0.09 + 2.4 / (D * KM + 9)) * fl * (0.5 + m * 0.75);
    h.scale.set(z, z, 1);
    h.material.opacity = b;
    if (!i) {
      heatL.position.copy(h.position);
      heatL.intensity = 0.35 * b * fl;
    }
  });
  // the hunters, drawn where they really are, at their real size
  const awake = !(w.out > 0) && !w.over;
  RU.uBeam.value.w = 0;
  for (const b of crew) {
    const e = b.e,
      { hull, flare } = b;
    hull.m.visible = flare.visible = false;
    if (!e) {
      b.lamp.hide();
      continue;
    }
    b.lamp.draw(e, 1 / 72, e === w.foe);
    if (!awake) continue;
    const o = rel(e.p),
      D = L3(o),
      n = e.nose,
      al = Math.min(1, Math.max(0, 1 - (clock - b.at) / 1.5)),
      L = D < front ? RU.uLit.value : RU.uOld.value,
      dim = 0.24 - 0.07 * Math.min(1, Math.max(0, (D - 15) / 235));
    b.lit = L > 0.03 ? L : 0;
    if (al > 0) {
      const A = unit3(cross3(n, e.up ?? [0, 1, 0])),
        B = cross3(n, A),
        U = hull.U,
        d = unit3(o),
        since = clock - b.echo;
      hull.m.visible = true;
      // prettier-ignore
      hull.m.matrix.set(n[0], A[0], B[0], o[0], n[1], A[1], B[1], o[1], n[2], A[2], B[2], o[2], 0, 0, 0, 1);
      hull.m.matrixWorldNeedsUpdate = true;
      if (D < 360) jets(e, o, FOESIZE, e.slide, [1, 0.86, 0.68], 0.9);
      U.uA.value = al * (1 - Math.min(1, Math.max(0, (D - 410) / 60)));
      U.uL.value = dim + (1.5 - dim) * L;
      U.uS.value = since;
      U.uD.value.set(dot3(d, n), dot3(d, A), dot3(d, B));
      hull.l.visible = b.lit > 0;
      hull.l.material.opacity = 0.75 * Math.min(1, 1.75 - since / 4) * al * b.lit;
      hull.l.material.color.setRGB(1, 0.22, 0.16);
    }
    // its engine is seen as heat
    const facing = aspect(e, mul(o, -1 / (D || 1)));
    if (e.open && e.R < seenFrom(e.sig) * facing) {
      const heat = Math.min(1, e.sig * 1.5) * Math.min(1.3, facing),
        dd = Math.min(RAD * 0.9, D * zoom),
        back = mad(o, n, -0.5 * FOESIZE[0]),
        f = (0.05 + 1.2 / (D * KM + 9)) * (0.35 + 1.5 * heat) * (0.5 + dd * 0.75) * (0.95 + 0.1 * Math.random());
      flare.visible = true;
      flare.position
        .copy(V(unit3(back)))
        .multiplyScalar(Math.min(dd, L3(back) * zoom))
        .applyQuaternion(tank.quaternion)
        .add(SHIP);
      flare.scale.set(f, f, 1);
      flare.material.opacity = Math.min(1, 0.3 + 0.8 * heat);
    }
  }
  // proximity sphere
  if (awake) {
    // where its pulse came from: arcs spreading from that spot on the sphere as it hits you
    arcs(ink, R);
    const face = (u) => {
      let a = cross3(u, eye);
      const l = L3(a);
      a = l > 0.05 ? mul(a, 1 / l) : unit3([eye[2], 0, -eye[0]]);
      return [a, cross3(a, u), 0.55 + 0.45 * Math.max(0, Math.min(1, dot3(u, eye) * 2 + 1))];
    };
    for (const q of air) {
      if (!q.mark) continue;
      const ar = q.armed !== undefined,
        u = unit3(rel(q.mark)),
        old = (q === w.t ? w.blind : q.c?.blind) && !ar,
        [a, b, d] = face(u),
        al = (ar ? ((clock * 16) % 1 < 0.5 ? 1 : 0.15) : old ? 0.6 + 0.3 * Math.sin(clock * 7) : 1) * d,
        z = ar ? 0.14 + 0.16 * (q.armed / 3.6) : 0.14,
        on = (x, y) => mul(unit3(mad(mad(u, a, x), b, y)), R),
        c = [on(z, 0), on(0, z), on(-z, 0), on(0, -z)];
      // no laser on you, no guidance: it drops from a red alert to a faint mark
      if (q.dumb && !ar) {
        for (let i = 0; i < 4; i++) ink.add(c[i], c[(i + 1) % 4], DIM, 0.45 * d, 1.4);
        continue;
      }
      ink.add(mul(u, R * 0.8), mul(u, R), RED, al, old ? 1.6 : 2.6);
      for (let i = 0; i < 4; i++) ink.add(c[i], c[(i + 1) % 4], RED, al, 4);
      if (!old) dust.add(mul(u, R), RED, al, 6);
    }
  }
  if (!FPV && !w.over && !(w.out > 0) && scheme !== 2) {
    const c = mul(aimAt, 0.62 * k),
      e2 = [aimAt[1] * eye[2] - aimAt[2] * eye[1], aimAt[2] * eye[0] - aimAt[0] * eye[2], aimAt[0] * eye[1] - aimAt[1] * eye[0]],
      l2 = L3(e2),
      A2 =
        l2 > 0.05
          ? mul(e2, 1 / l2)
          : Math.abs(aimAt[1]) < 0.9
            ? mul([aimAt[2], 0, -aimAt[0]], 1 / Math.hypot(aimAt[2], aimAt[0]))
            : [1, 0, 0],
      B2 = [A2[1] * aimAt[2] - A2[2] * aimAt[1], A2[2] * aimAt[0] - A2[0] * aimAt[2], A2[0] * aimAt[1] - A2[1] * aimAt[0]],
      o = danger ? WARN : INK;
    for (let i = 0; i < 24; i++) {
      if (i % 6 === 5) continue;
      const g = ((i + 0.5) / 24) * TAU,
        g2 = ((i + 1.5) / 24) * TAU,
        r0 = 0.026 * k;
      ink.add(
        mad(mad(c, A2, Math.cos(g) * r0), B2, Math.sin(g) * r0),
        mad(mad(c, A2, Math.cos(g2) * r0), B2, Math.sin(g2) * r0),
        o,
        0.95,
        1.6,
      );
    }
  }
  // ship
  const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  let A = cr(nose, s.up ?? [0, 1, 0]);
  if (L3(A) < 0.1) A = cr(nose, Math.abs(nose[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]);
  A = mul(A, 1 / L3(A));
  const B = cr(nose, A),
    sa = w.over ? 0.35 : 1,
    hl = w.hull ?? 1,
    SHIPC = [1, 0.8, 0.46], // a shade brighter than the rocks, so you can always find yourself
    HC =
      hl > 0.85
        ? SHIPC
        : hl > 0.45
          ? INK.map((v, i) => v + ((SHIPC[i] - v) * (hl - 0.45)) / 0.4)
          : RED.map((v, i) => v + ((INK[i] - v) * hl) / 0.45),
    fk = hl < 0.5 && Math.random() < 0.25 * (1 - hl) ? 0.35 : 1;
  // prettier-ignore
  me.m.matrix.set(nose[0], A[0], B[0], 0, nose[1], A[1], B[1], 0, nose[2], A[2], B[2], 0, 0, 0, 0, 1);
  me.m.matrixWorldNeedsUpdate = true;
  me.U.uT.value.set(...HC).multiplyScalar(sa * fk);
  me.l.material.color.setRGB(...HC).multiplyScalar(sa * fk);
  {
    const n = w.over ? 0 : Math.min(1, (acc / K.sa) * 1.15) ** 0.6;
    glowing += (n - glowing) * (n > glowing ? 0.3 : 0.07);
    bloom.visible = !FPV && glowing > 0.02;
    if (bloom.visible) {
      const size = (0.012 + 0.07 * glowing) * Math.max(0.5, zoom / 0.0155) * (0.95 + 0.1 * Math.random());
      bloom.position
        .copy(V(mul(nose, -0.5 * MYSIZE[0])))
        .multiplyScalar(zoom)
        .applyQuaternion(tank.quaternion)
        .add(SHIP);
      bloom.scale.set(size, size, 1);
      bloom.material.opacity = Math.min(1, 0.25 + glowing);
    }
  }
  if (FPV) {
    me.m.visible = false;
    inside(air, HC);
  }
  if (!FPV && !w.over) jets({ ...s, nose }, [0, 0, 0], MYSIZE, null, PALE, 0.8);
  // braking: two short jets off the front corners
  if (!FPV && !w.over && stop)
    for (const m of [0.5, -0.5]) {
      const c = mad(mul(nose, MYSIZE[0] / 2), A, m * MYSIZE[1]);
      ink.add(
        c,
        mad(mad(c, nose, (0.2 + 0.9 * stop) * MYSIZE[0]), A, m * 0.5),
        stop > QUIET ? WARN : PALE,
        0.9,
        stop > QUIET ? 2.4 : 1.4,
      );
    }
  if (boom) {
    const u = clock - boom.t,
      d = Math.min(u * 0.12, 0.07 + u * 0.03) * boom.k * k,
      f = 1 - u / 3.5;
    if (f <= 0) boom = null;
    else {
      const o = rel(boom.p);
      for (let i = 0; i < 380; i++)
        dust.add(mad(o, rim[(i * 7) % 900], d * (0.5 + 0.5 * (((i * 37) % 100) / 100))), [1, 0.5, 0.37], f, 1.6);
    }
  }
  // dust clouds: a loose ball of grains you can fly into and hide behind
  let fog = 0;
  for (const m of puffs) m.visible = false;
  for (const c of w.clouds || []) {
    const h = haze(w, c);
    if (h < 0.5) continue;
    const a = w.time - c.at,
      o = rel(c.p),
      al = Math.min(1, a / 2) * Math.min(1, (DUST.life * 0.8 - a) / 30),
      hot = Math.max(0, 1 - a / DUST.flash),
      s = c.p[0] % 7;
    if (L3(o) * zoom > RAD) continue;
    for (let i = 0; i < 6 && fog < puffs.length; i++) {
      const g = rim[(i * 149 + 37) % 900],
        m = puffs[fog++],
        q = i ? h * 0.5 : 0;
      m.visible = true;
      m.position
        .set(o[0] + g[0] * q, o[1] + g[1] * q, o[2] + g[2] * q)
        .multiplyScalar(zoom)
        .applyQuaternion(tank.quaternion)
        .add(SHIP);
      const z = h * zoom * (i ? 1.9 : 2.5);
      m.scale.set(z, z, 1);
      m.material.opacity = al * (0.2 + 0.2 * hot);
      m.material.color.setRGB(0.6 + 0.4 * hot, 0.5 + 0.46 * hot, 0.44 + 0.48 * hot);
    }
  }
  nuke[0].visible = nuke[1].visible = white.visible = false;
  RU.uNuke.value.w = 0;
  if (blast) {
    const u = clock - blast.t;
    if (u > 7) blast = null;
    else {
      const o = rel(blast.p),
        at = V(o).multiplyScalar(zoom).applyQuaternion(tank.quaternion).add(SHIP),
        grow = 1 - Math.exp(-u * 14),
        glow = Math.exp(-Math.max(0, u - 0.12) / 1.7),
        snap = Math.exp(-u / 0.32);
      for (const [m, size, op] of [
        [nuke[0], 118 * (1 + 0.04 * u), glow],
        [nuke[1], 190, snap * 0.9],
      ]) {
        if (op < 0.004) continue;
        m.visible = true;
        m.position.copy(at);
        const z = size * zoom * (0.25 + 0.75 * grow);
        m.scale.set(z, z, 1);
        m.material.opacity = op;
        m.material.color.setRGB(1, 1 - 0.1 * (1 - glow), 1 - 0.22 * (1 - glow));
      }
      RU.uNuke.value.set(0, 0, 0, 0);
      ta.copy(at);
      pit.localToWorld(ta);
      RU.uNuke.value.set(ta.x, ta.y, ta.z, 2.6 * (0.35 * glow + 0.65 * Math.exp(-u / 0.5)));
      const r0 = Math.min(BLAST * 1.15, 122 * u),
        f = Math.max(0, 1 - u / 1.15) ** 1.3;
      if (f > 0)
        for (let i = 0; i < 900; i++) {
          const q = r0 * (i % 4 ? 1 - (0.05 * (i % 7)) / 7 : 0.55 + 0.4 * (((i * 37) % 100) / 100));
          dust.add(mad(o, rim[i], q), i % 4 ? [0.92, 0.95, 1] : [1, 0.93, 0.82], f * (i % 4 ? 0.75 : 0.95), i % 6 ? 1.8 : 3);
        }
      const wo = blast.white * Math.exp(-Math.max(0, u - 0.05) / 0.22);
      if (wo > 0.01 && !w.over) {
        white.visible = true;
        white.material.opacity = wo;
      }
    }
  }
  shards.start();
  for (const g of w.shrap || []) {
    const a = w.time - g.at,
      f = Math.min(1, (g.life - a) / 3),
      hot = g.hot ? Math.max(0, 1 - a / 7) : 0,
      V1 = L3(g.v);
    if (f <= 0) continue;
    const p = rel(g.p);
    shards.add(
      p,
      mad(p, g.v, -Math.min(0.16, 2.4 / V1)),
      [0.72 + 0.28 * hot, 0.62 + 0.3 * hot, 0.5 + 0.35 * hot],
      f * (0.45 + 0.55 * hot),
      1.1 + hot,
    );
  }
  shards.end();
  for (; used < pool.length; used++) pool[used].visible = false;
  // hands
  ink.end();
  streak.end();
  hud.end();
  dust.end();
  flush();
  const O = w.over ? 0 : w.out,
    S = w.over ? 0 : w.strain,
    q = O > 0 ? 1 : Math.max(0, (S - 0.12) / 0.88);
  lids.material.uniforms.k.value = O > 0 ? Math.min(1, 0.6 + O / 4) : Math.min(0.995, q * 2.6);
  lids.material.uniforms.r.value = O > 0 ? Math.max(0.02, 0.35 * (1 - O / K.out)) : 1.75 * (1 - q) ** 1.7 + 0.17;
  lids.visible = q > 0;
}
// ---------- sound, all made here
let au = null;
function sound() {
  if (au) {
    au.c.resume();
    return;
  }
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return;
  const c = new C(),
    out = c.createDynamicsCompressor(),
    ear = c.createBiquadFilter(),
    vol = c.createGain();
  vol.gain.value = 0.8;
  ear.type = 'lowpass';
  ear.frequency.value = 18000;
  vol.connect(ear).connect(out).connect(c.destination);
  const n = c.sampleRate * 3,
    buf = c.createBuffer(1, n, c.sampleRate),
    d = buf.getChannelData(0);
  let b = 0;
  for (let i = 0; i < n; i++) {
    b = (b + 0.04 * (Math.random() * 2 - 1)) / 1.02;
    d[i] = b * 5;
  }
  for (let i = 0; i < 4000; i++) {
    const k = i / 4000;
    d[i] = d[i] * k + d[n - 4000 + i] * (1 - k);
  } // brown noise that loops cleanly
  const loop = (type, f, q) => {
    const s = c.createBufferSource(),
      l = c.createBiquadFilter(),
      g = c.createGain();
    s.buffer = buf;
    s.loop = true;
    s.loopEnd = (n - 4000) / c.sampleRate;
    l.type = type;
    l.frequency.value = f;
    l.Q.value = q;
    g.gain.value = 0;
    s.connect(l).connect(g).connect(vol);
    s.start(0, Math.random());
    return { l, g };
  };
  const pan = c.createPanner();
  pan.panningModel = 'HRTF';
  pan.distanceModel = 'inverse';
  pan.refDistance = 1.6;
  pan.rolloffFactor = 0.35;
  pan.connect(vol);
  const an = c.createAnalyser();
  an.fftSize = 2048;
  out.connect(an);
  const body = c.createGain();
  body.gain.value = 0.9;
  body.connect(out);
  au = {
    c,
    body,
    vol,
    ear,
    buf,
    pan,
    an,
    eng: loop('lowpass', 120, 0.8),
    kick: loop('lowpass', 70, 4),
    jet: loop('bandpass', 1500, 0.7),
    beepAt: 0,
    beeps: 0,
    clicks: 0,
  };
  const hf = c.createBiquadFilter(),
    hg = c.createGain();
  hf.type = 'lowpass';
  hf.Q.value = 3;
  hf.frequency.value = 260;
  hg.gain.value = 0;
  hf.connect(hg).connect(pan);
  au.howl = hg;
  au.howlF = hf;
  au.howlO = [0, 1, 2].map((i) => {
    const o = c.createOscillator(),
      q = c.createGain();
    o.type = 'sawtooth';
    o.frequency.value = 60;
    q.gain.value = i === 2 ? 0.18 : 0.3;
    o.connect(q).connect(hf);
    o.start();
    return o;
  });
  // the searchlight: a mains-like rasp, from where the hunter is
  const zp = c.createPanner(),
    zf = c.createBiquadFilter(),
    za = c.createGain(),
    zg = c.createGain(),
    zm = c.createOscillator(),
    zd = c.createGain();
  zp.panningModel = 'HRTF';
  zp.rolloffFactor = 0;
  zf.type = 'lowpass';
  zf.Q.value = 2;
  zf.frequency.value = 300;
  za.gain.value = 0.6;
  zg.gain.value = 0;
  zm.type = 'square';
  zm.frequency.value = 12;
  zd.gain.value = 0.4;
  zm.connect(zd).connect(za.gain);
  zm.start();
  zf.connect(za).connect(zg).connect(zp).connect(vol);
  // the guns: a saw made of noise, chopped at the rate of fire, from where the hunter is
  {
    const pan = c.createPanner(),
      n = c.createBufferSource(),
      bp = c.createBiquadFilter(),
      chop = c.createGain(),
      lfo = c.createOscillator(),
      deep = c.createGain(),
      saw = c.createOscillator(),
      sg = c.createGain(),
      g = c.createGain(),
      whine = c.createOscillator(),
      wg = c.createGain();
    pan.panningModel = 'HRTF';
    pan.rolloffFactor = 0;
    n.buffer = au.buf;
    n.loop = true;
    bp.type = 'lowpass';
    bp.frequency.value = 2400;
    chop.gain.value = 0.5;
    lfo.type = 'square';
    lfo.frequency.value = 72;
    deep.gain.value = 0.5;
    lfo.connect(deep).connect(chop.gain);
    saw.type = 'sawtooth';
    saw.frequency.value = 72;
    sg.gain.value = 0.35;
    g.gain.value = 0;
    wg.gain.value = 0;
    whine.type = 'triangle';
    n.connect(bp).connect(chop).connect(g);
    saw.connect(sg).connect(g);
    g.connect(pan);
    whine.connect(wg).connect(pan);
    pan.connect(vol);
    for (const o of [n, lfo, saw, whine]) o.start();
    au.brr = { pan, g, f: bp, whine, wg };
  }
  au.zap = { pan: zp, f: zf, g: zg, m: zm };
  au.zap.o = [54, 54.8, 108.7].map((f) => {
    const o = c.createOscillator(),
      q = c.createGain();
    o.type = 'sawtooth';
    o.frequency.value = f;
    q.gain.value = 0.3;
    o.connect(q).connect(zf);
    o.start();
    return o;
  });
}
function tone(f, len, gain, to, type = 'sine', f2 = f) {
  const c = au.c,
    t = c.currentTime,
    o = c.createOscillator(),
    g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (f2 !== f) o.frequency.exponentialRampToValueAtTime(f2, t + len);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.004);
  g.gain.setValueAtTime(gain, t + len * 0.6);
  g.gain.linearRampToValueAtTime(0, t + len);
  o.connect(g).connect(to);
  o.start(t);
  o.stop(t + len + 0.02);
}
function puff(f, len, gain, type = 'lowpass', q = 1) {
  const c = au.c,
    t = c.currentTime,
    s = c.createBufferSource(),
    l = c.createBiquadFilter(),
    g = c.createGain();
  s.buffer = au.buf;
  l.type = type;
  l.frequency.value = f;
  l.Q.value = q;
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0005, t + len);
  s.connect(l).connect(g).connect(au.vol);
  s.start(t, Math.random() * 2);
  s.stop(t + len + 0.02);
}
let lastClick = 0;
function click(k, D) {
  if (!au || w.out > 0 || clock - lastClick < 0.045) return;
  lastClick = clock;
  au.clicks++;
  const c = au.c,
    t = c.currentTime,
    s = c.createBufferSource(),
    l = c.createBiquadFilter(),
    g = c.createGain(),
    n = 1 - D / 85;
  s.buffer = au.buf;
  l.type = 'bandpass';
  l.frequency.value = 1500 + 900 * n;
  l.Q.value = 2.2;
  g.gain.setValueAtTime(0.05 + 0.16 * n * n, t);
  g.gain.exponentialRampToValueAtTime(0.0005, t + 0.022);
  s.connect(l).connect(g);
  if (c.createStereoPanner) {
    const q = c.createStereoPanner();
    vt.fromArray(sub(k.p, w.s.p)).applyQuaternion(tank.quaternion).normalize();
    q.pan.value = vt.x * 0.8;
    g.connect(q).connect(au.vol);
  } else g.connect(au.vol);
  s.start(t, Math.random() * 2);
  s.stop(t + 0.04);
}
// rock ahead: a low, woody double knock, nothing like the torpedo's high beep
function knock(n) {
  if (!au) return;
  au.knocks = (au.knocks || 0) + 1;
  const c = au.c;
  for (const d of [0, 0.075]) {
    const t = c.currentTime + d,
      o = c.createOscillator(),
      g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(210 + 70 * n, t);
    o.frequency.exponentialRampToValueAtTime(120, t + 0.06);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.3 + 0.35 * n, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
    o.connect(g).connect(au.vol);
    o.start(t);
    o.stop(t + 0.08);
  }
  buzz(
    0.15 + 0.25 * n,
    25,
    hands.find((h) => h.right && h.src),
  );
}
let knockAt = 0,
  warned = null;
let tingle = 0;
function ding(h) {
  const c = au?.c;
  const n = Math.min(1, h.n / 0.12);
  buzz(0.25 + 0.6 * n, 35 + 60 * n);
  if (!c) return;
  let pan = 0;
  if (h.u) {
    vt.fromArray(h.u).applyQuaternion(tank.quaternion);
    pan = Math.max(-0.9, Math.min(0.9, vt.x));
  }
  const out = c.createStereoPanner?.() || c.createGain();
  if (out.pan) out.pan.value = pan;
  out.connect(au.vol);
  for (let i = 0; i < 2 + 3 * n; i++) {
    const t = c.currentTime + (i ? 0.012 + Math.random() * 0.1 : 0),
      s = c.createBufferSource(),
      l = c.createBiquadFilter(),
      g = c.createGain();
    s.buffer = au.buf;
    l.type = 'bandpass';
    l.frequency.value = 1700 + Math.random() * 4200;
    l.Q.value = 8;
    g.gain.setValueAtTime((i ? 0.4 + Math.random() * 0.5 : 1.4) * (0.5 + 0.7 * n), t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.03 + Math.random() * 0.05);
    s.connect(l).connect(g).connect(out);
    s.start(t, Math.random() * 2);
    s.stop(t + 0.1);
  }
  if (n > 0.45) {
    const t = c.currentTime,
      o = c.createOscillator(),
      g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(70, t + 0.12);
    g.gain.setValueAtTime(0.4 * n, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 0.18);
  }
  au.dings = (au.dings || 0) + 1;
}
function countdown(T) {
  if (!au) return;
  au.counts = (au.counts || 0) + 1;
  const c = au.c,
    n = Math.max(3, Math.round(T / 0.13));
  for (let i = 0; i < n; i++) {
    const t = c.currentTime + (T * i) / n,
      u = i / n,
      o = c.createOscillator(),
      h = c.createOscillator(),
      g = c.createGain();
    o.type = 'square';
    h.type = 'sine';
    o.frequency.value = h.frequency.value = 1250 + 950 * u;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.2 + 0.22 * u, t + 0.003);
    g.gain.setValueAtTime(0.2 + 0.22 * u, t + 0.038);
    g.gain.linearRampToValueAtTime(0, t + 0.055);
    const q = c.createGain();
    q.gain.value = 0.3;
    o.connect(q).connect(g);
    h.connect(g);
    g.connect(au.vol);
    o.start(t);
    h.start(t);
    o.stop(t + 0.06);
    h.stop(t + 0.06);
  }
  buzz(0.9, T * 1000);
}
// your own pulse going out
function ring() {
  if (!au) return;
  const c = au.c,
    t = c.currentTime;
  for (const [f, v, d] of [
    [1180, 0.16, 0.9],
    [1770, 0.05, 0.5],
  ]) {
    const o = c.createOscillator(),
      g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.94, t + d);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0005, t + d);
    o.connect(g).connect(au.vol);
    o.start(t);
    o.stop(t + d + 0.02);
  }
  au.rings = (au.rings || 0) + 1;
}
function whoop() {
  au.whoops = (au.whoops || 0) + 1;
  const c = au.c;
  for (let i = 0; i < 3; i++) {
    const t = c.currentTime + 0.02 + i * 0.36,
      l = c.createBiquadFilter(),
      g = c.createGain();
    l.type = 'lowpass';
    l.frequency.value = 2600;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.45, t + 0.03);
    g.gain.setValueAtTime(0.45, t + 0.22);
    g.gain.linearRampToValueAtTime(0, t + 0.3);
    l.connect(g).connect(au.vol);
    for (const [type, m, v] of [
      ['triangle', 1, 1],
      ['sawtooth', 1.006, 0.22],
    ]) {
      const o = c.createOscillator(),
        q = c.createGain();
      q.gain.value = v;
      o.type = type;
      o.frequency.setValueAtTime(330 * m, t);
      o.frequency.exponentialRampToValueAtTime(1150 * m, t + 0.27);
      o.connect(q).connect(l);
      o.start(t);
      o.stop(t + 0.32);
    }
  }
  au.beepAt = clock + 1.15;
  buzz(0.5, 200);
}
function pulse(e) {
  if (!au || w.out > 0) return;
  au.pulses = (au.pulses || 0) + 1;
  const c = au.c,
    t = c.currentTime,
    hit = e.R < 165,
    vol = Math.max(0.03, 0.75 / (1 + (e.R / 110) ** 2)),
    p = c.createPanner();
  p.panningModel = 'HRTF';
  p.refDistance = 9; // always placed at arm's length; `vol` does the distance
  p.connect(au.vol);
  vt.fromArray(unit3(sub(e.p, w.s.p)))
    .multiplyScalar(FAR)
    .applyQuaternion(tank.quaternion)
    .add(SHIP);
  pit.localToWorld(vt);
  if (p.positionX) {
    p.positionX.value = vt.x;
    p.positionY.value = vt.y;
    p.positionZ.value = vt.z;
  } else p.setPosition(vt.x, vt.y, vt.z);
  for (const [d, v] of [
    [0, 1],
    [0.5, 0.22],
    [0.95, 0.08],
  ])
    for (const [f, a, L] of [
      [690, 1, 1.7],
      [1385, 0.16, 0.6],
    ]) {
      const o = c.createOscillator(),
        g = c.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, t + d);
      o.frequency.exponentialRampToValueAtTime(f * 0.965, t + d + L);
      g.gain.setValueAtTime(0, t + d);
      g.gain.linearRampToValueAtTime(vol * v * a, t + d + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0005, t + d + L);
      o.connect(g).connect(p);
      o.start(t + d);
      o.stop(t + d + L + 0.03);
    }
  if (hit) buzz(0.35, 90);
}
// the sounds were mixed for a world a few metres across, so they are placed as if it still were
const ear = (v) =>
  FPV
    ? v
        .sub(pit.position)
        .multiplyScalar(0.0155 / zoom)
        .add(pit.position)
    : v;
function hear() {
  if (!au || au.c.state !== 'running') return;
  const c = au.c,
    t = c.currentTime,
    set = (p, v, k = 0.05) => p.setTargetAtTime(v, t, k),
    a = w.over ? 0 : L3(w.s.a) / K.sa,
    hard = Math.max(0, (a - 0.42) / 0.58);
  set(au.eng.g.gain, a > 0.003 ? 0.06 + 0.2 * Math.min(1, a * 1.8) : 0, 0.06);
  set(au.eng.l.frequency, 90 + 520 * Math.min(1, a * 1.6));
  set(au.jet.g.gain, stop && !w.over && L3(w.s.v) > 0.1 ? 0.28 * stop : 0, 0.04);
  set(au.kick.g.gain, Math.max(hard * 0.4, (w.s.retro || 0) * 1.3), 0.08);
  set(au.ear.frequency, w.over ? 1200 : w.out > 0 ? 220 : 18000 * Math.pow(0.03, Math.max(0, w.strain - 0.25) / 0.75), 0.1);
  // the listener is your head, the beep sits where the heat is
  const L = c.listener,
    p = new T.Vector3(),
    q = new T.Quaternion();
  (ren.xr.isPresenting ? ren.xr.getCamera() : cam).matrixWorld.decompose(p, q, new T.Vector3());
  const f = new T.Vector3(0, 0, -1).applyQuaternion(q),
    u = new T.Vector3(0, 1, 0).applyQuaternion(q);
  if (L.positionX) {
    for (const [n, v] of [
      ['position', p],
      ['forward', f],
      ['up', u],
    ])
      for (const x of ['X', 'Y', 'Z']) L[n + x].value = v[x.toLowerCase()];
  } else {
    L.setPosition(p.x, p.y, p.z);
    L.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z);
  }
  {
    const b = au.brr,
      e = (w.foes || []).filter((e) => e.firing || e.wind > 0).sort((a, q) => a.R - q.R)[0],
      on = e && !w.over,
      near = on ? 1 / (1 + (e.R / 95) ** 2) : 0,
      turn = on ? Math.min(1, e.wind / GUN.wind) : 0;
    set(b.g.gain, on && e.firing ? 0.25 + 1.15 * near : 0, on && e.firing ? 0.008 : 0.05);
    set(b.f.frequency, on && e.open ? 2600 : 700, 0.05);
    set(b.wg.gain, on ? 0.16 * turn * (0.3 + 0.7 * near) : 0, 0.05);
    set(b.whine.frequency, 140 + 900 * turn * turn, 0.05);
    if (on) {
      const h = ear(tank.localToWorld(V(sub(e.p, w.s.p))));
      if (b.pan.positionX) {
        b.pan.positionX.value = h.x;
        b.pan.positionY.value = h.y;
        b.pan.positionZ.value = h.z;
      } else b.pan.setPosition(h.x, h.y, h.z);
      if (e.firing && near > 0.2) buzz(0.12 + 0.2 * near, 30);
    }
  }
  // its searchlight: a buzz that swells and climbs as the beam swings toward you, dulled when a rock is in the way
  {
    const e = w.foe,
      z = au.zap,
      on = e && !w.over && e.light && e.R < FOE.sight * 1.4,
      n = on ? (e.lock ? 1 : Math.pow(Math.max(0, 1 - e.off / 0.9), 2)) : 0,
      c = on ? (e.open ? 1 : 0.45) : 0;
    set(z.g.gain, on ? (0.06 + 0.5 * n) * c * Math.min(1, 1.5 - e.R / (FOE.sight * 1.4)) : 0, 0.06);
    set(z.f.frequency, (e?.open ? 320 : 170) + (e?.open ? 1900 : 250) * n, 0.06);
    set(z.m.frequency, 11 + 17 * n, 0.08);
    for (const [i, o] of z.o.entries()) set(o.frequency, [54, 54.8, 108.7][i] * (1 + 0.55 * n), 0.08);
    if (on) {
      const h = ear(tank.localToWorld(V(sub(e.p, w.s.p))));
      if (z.pan.positionX) {
        z.pan.positionX.value = h.x;
        z.pan.positionY.value = h.y;
        z.pan.positionZ.value = h.z;
      } else z.pan.setPosition(h.x, h.y, h.z);
      if (e.open && !e.lock && e.off < FOE.half * 2 && clock >= tingle) {
        tingle = clock + 0.07;
        buzz(e.off < FOE.half ? 0.6 : 0.2, 45);
      }
    }
  }
  // the torpedo's drive: a howl you hear coming, rising as it closes
  {
    const on = w.t.state === 'live' && !w.over && !w.blind && !w.t.dumb && w.t.dv > 0,
      e = on ? Math.min(12, tgo(w) / 3.6) : 12,
      n = on ? 1 - Math.min(1, e / 6) : 0;
    set(au.howl.gain, on ? 0.05 + 0.75 * n * n : 0, on ? 0.12 : 0.25);
    set(au.howlF.frequency, 260 + 1500 * n * n);
    for (const [i, o] of au.howlO.entries()) set(o.frequency, (58 + i * 0.9 + 95 * n * n) * (i === 2 ? 2.01 : 1), 0.1);
  }
  if (danger && !w.over && !(w.out > 0) && clock >= knockAt) {
    const e = danger.u / 3.6,
      n = 1 - Math.min(1, e / 3);
    knockAt = clock + Math.max(0.2, Math.min(0.75, e * 0.28));
    knock(n);
  }
  if (w.t.state === 'live' && !w.over && !w.blind && !w.t.dumb && !(w.out > 0) && !w.t.warned) {
    w.t.warned = true;
    whoop();
  }
  if (w.t.state === 'live' && !w.over && !w.blind && !w.t.dumb) {
    const h = ear(pit.localToWorld(heat.position.clone()));
    if (au.pan.positionX) {
      au.pan.positionX.value = h.x;
      au.pan.positionY.value = h.y;
      au.pan.positionZ.value = h.z;
    } else au.pan.setPosition(h.x, h.y, h.z);
    const eta = Math.min(12, tgo(w) / 3.6),
      near = 1 - Math.min(1, eta / 7);
    if (w.t.armed === undefined && clock >= au.beepAt) {
      const gap = Math.max(0.075, Math.min(0.95, eta * 0.15));
      au.beepAt = clock + gap;
      au.beeps++;
      tone(620 + 780 * near * near, Math.min(0.075, gap * 0.6), 0.4 + 0.45 * near, au.pan, 'triangle');
    }
  }
}
// ---------- loop
let prev = 0,
  placed = false,
  rumble = 0,
  flown = false;
function frame(now) {
  if (w.over && clock - downAt > 3.2) carry();
  const dt = Math.min(0.05, (now - prev) / 1000 || 0);
  prev = now;
  clock += dt;
  const xr = ren.xr.isPresenting;
  const lay = xr && ren.xr.getBaseLayer();
  uPx.value = xr
    ? (1.75 * (lay?.framebufferHeight || lay?.textureHeight || 1760)) / 1760
    : Math.min(3, devicePixelRatio || 1) * 1.15;
  if (xr) {
    if (!placed && ren.xr.getCamera().cameras.length && clock - enterAt > 0.25) {
      recentre();
      placed = true;
    }
    track();
    twoHands();
    controls(dt);
  }
  follow(
    dt * Math.max(pace, 0.5),
    viewing() || clock - looking < 0.35 || (xr && scheme > 0) || (mouse && !mouse.burn) || fingers.size > 1,
  );
  if (!xr && !FPV) thr = mouse?.burn ? mouse.thr : keyThr;
  if (nextRun && clock > nextRun && !w.over) {
    nextRun = 0;
    assign(w.job.run + 1);
  }
  const busy = false,
    look = !FPV && (viewing() || (mouse && !mouse.burn) || fingers.size > 1);
  pace += ((!run || w.over ? 1 : busy ? 0.05 : look ? 0.35 : 1) - pace) * (1 - Math.exp(-dt * (busy || look ? 14 : 5)));
  sclock += dt * pace;
  if (run) {
    let n = dt * 3.6 * pace;
    while (n > 1e-9) {
      const h = Math.min(0.03, n);
      n -= h;
      const s = w.s;
      if (!w.over) {
        s.nose = nose;
        w.jet = w.out > 0 ? 0 : stop;
        // off the trigger it drifts as it was pointing, so you can look around without turning the ship
        if (FPV) pilot(s, h, { ...yoke, stop });
        else helm(s, h, thr > 0.02 || scheme === 3 ? aimAt : null, thr, stop, mix, w.strain * 0.35, false);
        nose = s.nose;
      }
      const was = w.faints;
      step(w, h);
      hunt(w, h);
      job(w, h);
      if (w.faints > was) {
        mouse = null;
        say();
      }
      if (w.out < 0) w.out = 0;
      while (w.ev.length) event(w.ev.shift());
    }
    if (w.time - trailAt > 0.5) {
      trailAt = w.time;
      for (const q of w.ts || [])
        if (!q.c?.blind) {
          (q.tr ??= []).push([...q.p]);
          if (q.tr.length > 160) q.tr.shift();
        }
    }
  }
  if (FPV) facing();
  if (clock - rumble > 0.1 && run && !w.over) {
    rumble = clock;
    const g = L3(w.s.a) / G / GAIN;
    if (g > 0.5)
      buzz(
        Math.min(0.8, g * 0.07),
        110,
        hands.find((h) => h.right && h.src),
      );
  }
  if (!FPV && thr > 0.05 && !toast && !w.over && !flown) {
    flown = true;
    toast = clock + 3;
  }
  if (toast && clock > toast) say();
  scan(dt * pace);
  danger = null;
  if (!w.over && L3(w.s.v) > 0.2) {
    const A = forecast(11, 0.22);
    for (let i = 1; i < A.length && !danger; i++) {
      const p = [A[i][0] + w.s.p[0], A[i][1] + w.s.p[1], A[i][2] + w.s.p[2]],
        k = close.find((k) => k.n > 5 && L3(sub(p, k.v ? mad(k.p, k.v, i * 0.22) : k.p)) < k.r + 0.15);
      if (k) danger = { k, u: i * 0.22 };
    }
  }
  if (rate && clock - rateAt > 0.5) {
    rateAt = clock;
    say(Math.round(1000 / fms) + ' fps', 'Detail ' + Math.round(det * 100) + '%');
  }
  draw();
  hear();
  ren.render(scene, cam);
}
// ---------- flat screen: mouse or fingers, for a quick look without a headset
let mouse = null,
  keyThr = 0;
addEventListener('visibilitychange', () => {
  if (au) document.hidden ? au.c.suspend() : au.c.resume();
});
addEventListener('keydown', (e) => {
  sound();
  const k = e.key.toLowerCase();
  if (FPV && flatKeys(k, true)) return;
  if (k === 't') torpedo();
  else if (k === 'f') mode();
  else if (k === 'g') dark();
  else if (k === ' ') stop = 1;
  else return;
  e.preventDefault();
});
addEventListener('keyup', (e) => {
  if (FPV) flatKeys(e.key.toLowerCase(), false);
  if (e.key === ' ') stop = 0;
});
const fingers = new Map();
let spread0 = 0,
  enterAt = 0;
const shipPx = () => {
    const v = SHIP.clone().project(cam);
    return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
  },
  mPerPx = () => (2 * Math.tan((cam.fov * Math.PI) / 360) * cam.position.distanceTo(SHIP)) / innerHeight,
  gap = () => {
    const [a, b] = [...fingers.values()];
    return Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1]));
  };
const camV = (x, y) => new T.Vector3(x, -y, 0).applyQuaternion(cam.quaternion);
el.addEventListener('pointerdown', (e) => {
  if (ren.xr.isPresenting) return;
  sound();
  el.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
  if (fingers.size === 2) {
    mouse = null;
    spread0 = gap();
    return;
  }
  if (w.over) {
    carry();
    return;
  }
  if (FPV) {
    mouse = { x: e.clientX, y: e.clientY };
    return;
  }
  const c = shipPx(),
    near = (x, y) => Math.hypot(e.clientX - x, e.clientY - y) < 56;
  mouse = { x: e.clientX, y: e.clientY, c, burn: near(...c), thr: 0 };
});
el.addEventListener('pointermove', (e) => {
  if (!fingers.has(e.pointerId)) return;
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
  if (fingers.size === 2) {
    const g = gap();
    turn(new T.Quaternion(), g / spread0);
    spread0 = g;
    return;
  }
  if (!mouse) return;
  if (FPV) {
    yoke.yaw = bend((e.clientX - mouse.x) / 220, 0.05);
    yoke.pitch = bend((e.clientY - mouse.y) / 220, 0.05);
    return;
  }
  const dx = e.clientX - mouse.x,
    dy = e.clientY - mouse.y;
  if (mouse.burn) {
    const X = e.clientX - mouse.c[0],
      Y = e.clientY - mouse.c[1],
      d = Math.hypot(X, Y);
    if (d > 14) {
      steer(camV(X, Y));
      mouse.thr = Math.min(1, (d - 14) / 130);
    } else mouse.thr = 0;
  } else {
    turn(
      new T.Quaternion()
        .setFromAxisAngle(camV(0, -1), dx * 0.007)
        .multiply(new T.Quaternion().setFromAxisAngle(camV(1, 0), dy * 0.007)),
      1,
    );
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  }
});
const up = (e) => {
  fingers.delete(e.pointerId);
  mouse = null;
  yoke.yaw = yoke.pitch = 0;
};
el.addEventListener('pointerup', up);
el.addEventListener('pointercancel', up);
el.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    if (FPV) setLever(yoke.lever - e.deltaY * 0.0006);
    turn(new T.Quaternion(), Math.exp(-Math.max(-80, Math.min(80, e.deltaY)) * 0.003));
  },
  { passive: false },
);
function size() {
  if (ren.xr.isPresenting) return;
  const a = innerWidth / innerHeight;
  ren.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  ren.setSize(innerWidth, innerHeight);
  cam.aspect = a;
  cam.fov = 62;
  cam.position.set(0, 0.1, Math.max(0.25, 0.64 / (Math.tan((31 * Math.PI) / 180) * Math.min(1, a)) - 0.68));
  cam.lookAt(0, -0.16, -0.68);
  if (FPV) {
    cam.fov = 80;
    cam.position.set(0, 0, 0);
    cam.lookAt(0, -0.14, -1);
  }
  cam.updateProjectionMatrix();
}
addEventListener('resize', size);
size();
const btn = document.getElementById('vr'),
  note = document.getElementById('note');
(async () => {
  const ok = await navigator.xr?.isSessionSupported('immersive-vr').catch(() => false);
  btn.hidden = !ok;
  note.hidden = ok;
  note.textContent = !isSecureContext
    ? 'VR needs this page served over https.'
    : 'Open this page in your headset browser for VR.';
})();
btn.onclick = async () => {
  sound();
  try {
    const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'hand-tracking'] });
    enterAt = clock;
    placed = false;
    ren.xr.setFoveation(0);
    s.addEventListener('end', () => {
      document.body.classList.remove('xr');
      pit.position.set(0, 0, 0);
      pit.rotation.set(0, 0, 0);
      setTimeout(size, 50);
    });
    document.body.classList.add('xr');
    flown = false;
    if (FPV) tell('Run ' + w.job.run + '. Ping, and it pings back', 'Grip right to steer, grip left for speed', 12);
    else tell('Run ' + w.job.run + '. Find the box', 'Ping, and it pings back', 8);
    await ren.xr.setSession(s);
  } catch (e) {
    note.hidden = false;
    note.textContent = 'VR did not start: ' + e.message;
  }
};
async function begin() {
  try {
    await document.fonts.load('44px "Share Tech Mono"');
  } catch {}
  w = make(130 / KM);
  w.drop = drop;
  const d = mul(sub(w.t.p, w.s.p), KM / 130);
  tank.quaternion
    .setFromAxisAngle(new T.Vector3(1, 0, 0), 0.3)
    .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), -Math.atan2(d[0], d[2]) + Math.PI - 0.5));
  w.t.state = 'gone';
  w.loop = false;
  assign(1);
  run = true;
  nose = [0, 0, -1];
  vt.set(0.3, 0.1, -1);
  steer(vt);
  nose = [...aimAt];
  if (FPV) {
    nose = unit3([0.3, 0.1, -1]);
    say('Drag to steer, scroll for speed', 'Space brakes, B cuts the engine');
  } else say('Drag from the ship to fly', 'Drag space to turn, pinch or scroll to zoom');
  ren.setAnimationLoop(frame);
}
begin();
if (location.hash === '#test')
  window.G_ = {
    get au() {
      return au;
    },
    level() {
      const d = new Float32Array(2048);
      au.an.getFloatTimeDomainData(d);
      return +Math.sqrt(d.reduce((a, v) => a + v * v, 0) / 2048).toFixed(4);
    },
    get w() {
      return w;
    },
    get zoom() {
      return zoom;
    },
    get thr() {
      return thr;
    },
    get stop() {
      return stop;
    },
    get nose() {
      return nose;
    },
    get aim() {
      return aimAt;
    },
    get mix() {
      return mix;
    },
    get pace() {
      return pace;
    },
    get q() {
      return tank.quaternion.toArray();
    },
    get modes() {
      return hands.map((h) => [h.mode, h.live, h.p.toArray().map((v) => +v.toFixed(3))]);
    },
    get pit() {
      return pit.position.toArray();
    },
    info: () => ren.info.render,
    shown: () => w.rocks.filter((k) => k.s && k.n).length,
    get front() {
      return front;
    },
    get follow() {
      return heading();
    },
    get det() {
      return det;
    },
    burst,
    get mark() {
      return mark;
    },
    // the hunter that matters most: is it drawn, and how brightly lit
    get scheme() {
      return scheme;
    },
    set scheme(i) {
      setScheme(i);
    },
    get plan() {
      return plan;
    },
    get foeVis() {
      return !!crew.find((b) => b.e && b.e === w.foe)?.hull.m.visible;
    },
    get foeLit() {
      const b = crew.find((b) => b.e && b.e === w.foe);
      return b?.hull.m.visible ? b.lit : 0;
    },
    get drawn() {
      return crew.filter((b) => b.e && b.hull.m.visible).length;
    },
    get free() {
      return free.length;
    },
    get bloom() {
      return bloom.visible ? bloom.scale.x : 0;
    },
    get dim() {
      return RU.uLit.value;
    },
    arrive,
    clear,
    FOE,
    GUN,
    get yoke() {
      return yoke;
    },
  };
