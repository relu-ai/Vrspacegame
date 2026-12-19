// What the ship's camera sees: stars, a ringed planet, the moon you hid behind, and at the very end a station.
import { T, Lines, Weld } from '../can/kit.js';
const SUN = new T.Vector3(0.72, 0.28, 0.63).normalize();
export function Outside(ren, W, H) {
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(30, W / H, 0.5, 6000),
    shot = new T.WebGLRenderTarget(1280, Math.round((1280 * H) / W), { samples: 4 }),
    u = {
      f: { value: new T.Vector3(0, 0, -1) },
      r: { value: new T.Vector3(1, 0, 0) },
      up: { value: new T.Vector3(0, 1, 0) },
      tan: { value: new T.Vector2() },
      planet: { value: new T.Vector3() },
      moon: { value: new T.Vector3() },
      mr: { value: 6 },
      sun: { value: SUN },
      time: { value: 0 },
    };
  // the whole sky is worked out for each dot on the screen, so nothing is ever too far away to be exact
  const sky = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: u,
      depthTest: false,
      depthWrite: false,
      vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,1.,1.);}',
      fragmentShader: `precision highp float;varying vec2 v;uniform vec3 f,r,up,planet,moon,sun;uniform vec2 tan;uniform float time,mr;
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n(vec3 x){vec3 i=floor(x),q=fract(x);q=q*q*(3.-2.*q);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),q.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),q.x),q.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),q.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),q.x),q.y),q.z);}
float stars(vec3 d,float k,float cut){vec3 p=d*k,i=floor(p);float s=0.;vec3 o=fract(p)-.5;float q=h(i);if(q>cut){vec3 c=vec3(h(i+3.),h(i+7.),h(i+11.))-.5;float e=length(o-c*.6);s=smoothstep(.16,.0,e)*(q-cut)/(1.-cut);}return s;}
float rings(float a){float s=smoothstep(.0,.04,a)*smoothstep(1.,.94,a);s*=.35+.65*smoothstep(.2,.45,a);s*=1.-.92*smoothstep(.02,.0,abs(a-.66)-.018);s*=.72+.28*sin(a*95.)*sin(a*41.+1.);s*=.8+.2*sin(a*310.);return s;}
void main(){vec3 d=normalize(f+r*v.x*tan.x+up*v.y*tan.y),C=vec3(0.);
float m=pow(max(0.,1.-abs(dot(d,normalize(vec3(.2,.9,.35))))),5.);
C+=vec3(.9,.95,1.)*stars(d,90.,.985)*1.5+vec3(1.,.85,.7)*stars(d,170.,.988-.02*m)*.7+vec3(.05,.042,.04)*m*(.4+.9*n(d*5.)*n(d*13.));
float s=max(0.,dot(d,sun));C+=vec3(1.,.93,.8)*(smoothstep(.99994,.99998,s)*6.+pow(s,900.)*.6+pow(s,40.)*.06);
// the moon
{float b=dot(d,moon),q=dot(moon,moon)-b*b,R=mr;if(b>0.&&q<R*R){float t=b-sqrt(R*R-q);vec3 p=(d*t-moon)*(5.5/mr),N=normalize(p);float c=n(p*2.2)*.5+n(p*6.)*.3+n(p*19.)*.2,e=n(p*2.2+.05*sun)*.5+n(p*6.+.05*sun)*.3+n(p*19.+.05*sun)*.2;
float L=max(0.,dot(N,sun)+(e-c)*5.);C=vec3(.5,.47,.43)*(.35+.8*c)*L*1.3+vec3(.004,.005,.008);}}
// the planet and its rings
vec3 ax=normalize(vec3(.32,.93,-.18));float R=60.;float b=dot(d,planet),q=dot(planet,planet)-b*b,tp=1e9;
if(b>0.&&q<R*R){tp=b-sqrt(R*R-q);vec3 p=d*tp-planet,N=p/R;float la=dot(N,ax);vec3 sw=N*vec3(2.,2.,2.);
float w=n(sw*2.+vec3(time*.004,0.,0.))*.10+n(sw*7.)*.035,y=la+w*.35;
float ba=.5+.5*sin(y*23.)*.6+.25*sin(y*57.+1.)+.15*sin(y*131.);vec3 A=mix(vec3(.62,.42,.25),vec3(.95,.82,.62),clamp(ba,0.,1.));A=mix(A,vec3(.5,.55,.6),smoothstep(.62,.95,abs(la))*.6);
float L=dot(N,sun),D=smoothstep(-.08,.35,L)*max(.0,.15+.95*L);
// the shadow of the rings lies across it
float k=dot(-p,ax)/dot(sun,ax);if(k>0.){float a=(length(p+sun*k)-76.)/64.;if(a>0.&&a<1.)D*=1.-.75*rings(a);}
C=A*D*1.15;float rim=pow(1.-max(0.,dot(N,-d)),3.5);C+=vec3(1.,.75,.45)*rim*smoothstep(-.2,.4,L)*.5;}
float t=dot(planet,ax)/dot(d,ax);if(t>0.&&t<tp){vec3 p=d*t-planet;float a=(length(p)-76.)/64.;if(a>0.&&a<1.){float o=rings(a),sh=1.;
float g=dot(-p,sun);vec3 c=p+sun*g;if(g>0.&&length(c)<R)sh=.03+.97*smoothstep(R-4.,R,length(c));
vec3 B=mix(vec3(.75,.62,.46),vec3(.95,.88,.76),a)*sh*(.55+.5*pow(max(0.,dot(d,sun)),4.));C=mix(C,B,o*.82);}}
C=C/(1.+C*.25);gl_FragColor=vec4(pow(C,vec3(.82)),1.);}`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);
  const lamp = new T.DirectionalLight(0xfff0dc, 2.6);
  lamp.position.copy(SUN);
  scene.add(lamp, new T.AmbientLight(0x8fa4c8, 0.16));
  // ---------- the station, full size, in metres. The berth is at the origin and faces you
  const st = new T.Group(),
    ring = new T.Group(),
    w = Weld(),
    g = [0.42, 0.42, 0.42],
    d = [0.2, 0.2, 0.21],
    o = [0.5, 0.27, 0.08];
  let s = 3;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647,
    win = [];
  for (const [r0, z0, z1, c, n] of [
    [3.4, 0, -6, g, 24],
    [5.2, -6, -14, d, 24],
    [11, -14, -44, g, 32],
    [7, -44, -70, d, 20],
    [22, -70, -150, g, 40],
    [13, -150, -330, d, 28],
    [30, -330, -380, g, 40],
  ])
    w.tube(null, 0, 0, (z0 + z1) / 2, r0, z0 - z1, c, n);
  w.put(new T.TorusGeometry(3.1, 0.35, 10, 40), o, new T.Matrix4());
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * 6.283 + 0.785;
    w.box(null, Math.cos(a) * 4.4, Math.sin(a) * 4.4, -1.5, 0.8, 0.8, 5, o, 0, a);
  }
  for (let i = 0; i < 150; i++) {
    // pipes, tanks, boxes: nobody ever tidied this place
    const a = rnd() * 6.283,
      z = -16 - rnd() * 330,
      R = z > -44 ? 11 : z > -70 ? 7 : z > -150 ? 22 : z > -330 ? 13 : 30,
      k = 0.6 + rnd() * rnd() * 7;
    const b =
      rnd() < 0.3
        ? new T.CylinderGeometry(k * 0.5, k * 0.5, k * 2.4, 10).rotateX(1.571)
        : new T.BoxGeometry(k * 1.3, k * 0.8, k * (1 + rnd() * 2.5));
    b.rotateZ(a);
    const c = 0.16 + rnd() * 0.3;
    w.put(
      b,
      rnd() < 0.12 ? o : [c, c, c * 1.03],
      new T.Matrix4().makeTranslation(Math.cos(a) * (R + k * 0.25), Math.sin(a) * (R + k * 0.25), z),
    );
  }
  for (let i = 0; i < 420; i++) {
    const a = rnd() * 6.283,
      z = rnd() < 0.5 ? -72 - rnd() * 76 : -152 - rnd() * 176,
      R = z > -150 ? 22.1 : 13.1;
    win.push([Math.cos(a) * R, Math.sin(a) * R, z, a, 0.5]);
  }
  // radiators, and arms with other people's ships on them
  for (const m of [-1, 1])
    for (let i = 0; i < 3; i++) w.box(null, m * (62 + 0), 0, -176 - i * 48, 88, 0.6, 38, [0.5, 0.49, 0.47]);
  for (const [x, y, z] of [
    [0, 1, -110],
    [0.8, -0.7, -120],
    [-0.8, -0.6, -95],
  ]) {
    w.box(null, x * 42, y * 42, z, 3, 44, 3, d, 0, -Math.atan2(x, y));
    for (const [k, l, q] of [
      [5, 34, g],
      [8, 12, d],
      [3, 12, o],
    ])
      w.tube(null, x * 68, y * 68, z + (l === 34 ? 0 : l === 12 && k === 8 ? -22 : 22), k, l, q, 14, k * 0.8);
  }
  const hullM = w.done(st, new T.MeshLambertMaterial({ vertexColors: true }));
  hullM.frustumCulled = true;
  const w2 = Weld();
  w2.put(new T.TorusGeometry(170, 13, 12, 96), [0.4, 0.4, 0.41], new T.Matrix4());
  w2.put(new T.TorusGeometry(170, 13.6, 4, 24, 6.2832), [0.22, 0.22, 0.23], new T.Matrix4());
  for (let i = 0; i < 6; i++)
    w2.box(
      null,
      Math.cos((i / 6) * 6.283) * 88,
      Math.sin((i / 6) * 6.283) * 88,
      0,
      140,
      7,
      7,
      [0.3, 0.3, 0.31],
      0,
      (i / 6) * 6.283,
    );
  w2.done(ring, new T.MeshLambertMaterial({ vertexColors: true }));
  ring.position.z = -240;
  st.add(ring);
  const lights = (list, parent, size, col) => {
    const m = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: col }), list.length),
      M = new T.Matrix4(),
      Q = new T.Quaternion(),
      c = new T.Color();
    list.forEach(([x, y, z, a, k], i) => {
      M.compose(
        new T.Vector3(x, y, z),
        Q.setFromAxisAngle(new T.Vector3(0, 0, 1), a),
        new T.Vector3(0.5, size * (k ?? 1), size * 1.6),
      );
      m.setMatrixAt(i, M);
      m.setColorAt(i, c.setScalar(0.3 + rnd() * 0.9));
    });
    m.frustumCulled = false;
    parent.add(m);
    return m;
  };
  lights(win, st, 1.6, 0xffc98a);
  const rw = [];
  for (let i = 0; i < 520; i++) {
    const a = rnd() * 6.283,
      q = 157 + (rnd() - 0.5) * 0.4,
      z = (rnd() - 0.5) * 18;
    rw.push([Math.cos(a) * q, Math.sin(a) * q, z, a, 1]);
    if (i % 2) rw.push([Math.cos(a) * (170 + (rnd() - 0.5) * 16), Math.sin(a) * (170 + (rnd() - 0.5) * 16), 12.4, a, 0.7]);
  }
  lights(rw, ring, 1.7, 0xffdcae);
  // lead-in lights either side of the way in
  const lead = [];
  for (const [x, y] of [
    [-4.6, 0],
    [4.6, 0],
    [0, 4.6],
    [0, -4.6],
  ])
    lead.push([x, y, 1.4, 0, 0.5]);
  const leadM = lights(lead, st, 0.9, 0x66ff99);
  const hatch = new T.Mesh(new T.CircleGeometry(2.6, 32), new T.MeshBasicMaterial({ color: 0x1a0e05 }));
  hatch.position.z = 0.05;
  st.add(hatch);
  scene.add(st);
  // a hauler, after somebody has finished with it
  const hulk = new T.Group(),
    hw = Weld();
  s = 99;
  hw.tube(null, 0, 0, -5, 2.4, 10, d, 16);
  hw.put(new T.TorusGeometry(2.3, 0.3, 8, 28), o, new T.Matrix4());
  hw.box(null, 0, 0, -34, 5, 5, 50, g);
  for (let i = 0; i < 26; i++) {
    const a = rnd() * 6.283,
      q = rnd() < 0.3 ? 14 + rnd() * 26 : 6.5;
    hw.box(
      null,
      Math.cos(a) * q,
      Math.sin(a) * q,
      -14 - rnd() * 44,
      5 + rnd() * 2,
      5,
      11,
      rnd() < 0.35 ? o : [0.3 + rnd() * 0.2, 0.3, 0.3],
      rnd() * (q > 7 ? 3 : 0.1),
      rnd() * (q > 7 ? 3 : 0.2),
    );
  }
  hw.box(null, 9, 5, -66, 6, 9, 14, d, 0.6, 0.5);
  hw.tube(null, -4, -3, -72, 5, 9, g, 14, 3);
  hw.done(hulk, new T.MeshLambertMaterial({ vertexColors: true }));
  hulk.visible = false;
  scene.add(hulk);
  // the ports are built from the same parts, and none of them are the same
  const LOOK = [
    [1, 1, 0xffffff],
    [1.5, 1, 0xdfe8ff],
    [0.55, 0, 0xd8a878],
    [0.8, 0, 0xb8d4e8],
    [1.2, 1, 0xa8b4a0],
    [0.7, 1, 0xe8c090],
    [0.45, 0, 0xc0c0c8],
  ];
  const ringM = ring.children[0].material;
  let worn = -1;
  function wear(n) {
    if (n === worn) return;
    worn = n;
    const [k, r, c] = LOOK[n];
    ring.visible = !!r;
    ring.scale.setScalar(k);
    hullM.material.color.setHex(c);
    ringM.color.setHex(c);
  }
  const lines = Lines(900, scene);
  const bang = new T.Mesh(
    new T.SphereGeometry(1, 20, 14),
    new T.MeshBasicMaterial({ color: 0xfff0d8, transparent: true, blending: T.AdditiveBlending, depthWrite: false }),
  );
  scene.add(bang);
  return { scene, cam, shot, u, st, hulk, wear, ring, lines, bang, leadM, hatch };
}
