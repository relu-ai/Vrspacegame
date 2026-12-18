// The tank: a real box of space, sunk into the table. Rocks are solid, lit, and drawn with height lines like a map.
import { T } from './kit.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const boulder = (detail) => {
  let g = new T.IcosahedronGeometry(1, detail);
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  g = mergeVertices(g, 1e-4);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    let d =
      1 +
      0.15 * Math.sin(2.7 * x + 1) * Math.cos(2.3 * y + 2) +
      0.1 * Math.sin(4.3 * z + 2 * x) +
      0.05 * Math.sin(9 * y + 5 * x) * Math.cos(8 * z);
    const k = x * 0.6 + y * 0.5 - z * 0.62;
    if (k > 0.6) d *= 1 - (k - 0.6) * 0.7;
    p.setXYZ(i, x * d, y * d * 0.88, z * d);
  }
  g.computeVertexNormals();
  return g;
};
export function Tank(parent, W, H, DEEP, MID) {
  const u = {
    b: { value: new T.Vector3(W / 2 - 0.003, H / 2 - 0.003, -DEEP + 0.003) },
    mid: { value: MID },
    on: { value: 1 },
    ping: { value: new T.Vector4(0, 0, 0, -1) },
    grid: { value: new T.Vector4(0, 0, 0.02, 0) },
  };
  const rockM = new T.ShaderMaterial({
    uniforms: u,
    vertexShader:
      'attribute float fresh;varying vec3 l,n,w;varying float fr;void main(){fr=fresh;vec4 q=instanceMatrix*vec4(position,1.);l=q.xyz;n=mat3(instanceMatrix)*normal;q=modelMatrix*q;w=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
    fragmentShader: `uniform vec3 b;uniform float mid,on;uniform vec4 ping;varying vec3 l,n,w;varying float fr;
void main(){if(abs(l.x)>b.x||abs(l.y)>b.y||l.z<b.z||l.z>.001)discard;
vec3 N=normalize(n),E=normalize(w-l);float D=max(0.,dot(N,normalize(vec3(-.55,.6,.6)))),rim=pow(1.-abs(dot(N,E)),3.),
deep=mix(.4,1.,(l.z-b.z)/(-b.z)),q=l.z/.0032,fq=fwidth(q),c=(1.-smoothstep(.0,1.3,abs(fract(q-.5)-.5)/fq))*(1.-smoothstep(.25,.6,fq));
vec3 C=vec3(.16,.165,.18)*(.16+.95*D)*deep+vec3(.34,.36,.42)*rim*deep+vec3(.42,.25,.1)*c*.45*deep;
float d=abs(l.z-mid),f=fwidth(l.z);
C=mix(C,vec3(1.,.6,.18),(1.-smoothstep(.0004,.0007+f*1.2,d))*.95);C+=vec3(.6,.3,.07)*exp(-d/.0022)*.3;
C+=vec3(1.,.62,.2)*fr*(.25+.6*D);
if(ping.w>0.){float e=distance(l,ping.xyz)-ping.w;C+=vec3(1.,.7,.3)*(exp(-e*e/.00002)+(e<0.?exp(e/.02)*.35:0.));}
vec2 m=(b.xy-abs(l.xy))/.012;C*=clamp(min(m.x,m.y),0.,1.)*on;gl_FragColor=vec4(C,1.);}`,
  });
  const make = (detail, n) => {
    const g = boulder(detail),
      a = new T.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(T.DynamicDrawUsage);
    g.setAttribute('fresh', a);
    const m = new T.InstancedMesh(g, rockM, n);
    m.frustumCulled = false;
    parent.add(m);
    return { m, a, n, i: 0 };
  };
  const big = make(4, 220),
    small = make(2, 900);
  const floor = new T.Mesh(
    new T.PlaneGeometry(W - 0.006, H - 0.006),
    new T.ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: 'varying vec2 l;void main(){l=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform vec3 b;uniform float on;uniform vec4 grid,ping;varying vec2 l;
float g(vec2 p,float w){vec2 f=fwidth(p),a=abs(fract(p-.5)-.5)/f;return (1.-smoothstep(0.,w,min(a.x,a.y)))*(1.-smoothstep(.2,.6,max(f.x,f.y)));}
void main(){vec2 p=(l+grid.xy)/grid.z;float v=1.-smoothstep(.2,1.,length(l/b.xy)*.8);
vec3 C=vec3(1.,.52,.16)*(g(p,1.1)*.1+g(p/4.,1.4)*.22)*(.35+v)+vec3(.05,.026,.01)*v;
if(ping.w>0.){float e=length(l-ping.xy)-ping.w;C+=vec3(1.,.65,.25)*(exp(-e*e/.000006)*.8+(e<0.?exp(e/.03)*.16:0.));}
gl_FragColor=vec4(C*on,1.);}`,
    }),
  );
  floor.position.z = -DEEP + 0.0015;
  floor.renderOrder = 2;
  parent.add(floor);
  const M = new T.Matrix4(),
    Q = new T.Quaternion(),
    E = new T.Euler(),
    A = new T.Vector3(),
    B = new T.Vector3();
  return {
    u,
    show(v) {
      big.m.visible = small.m.visible = floor.visible = v;
    },
    start: () => (big.i = small.i = 0),
    rock(p, z, q, fresh) {
      const o = z > 0.0062 && big.i < big.n ? big : small;
      if (o.i >= o.n) return;
      Q.setFromEuler(E.set(q[1], q[2], q[3]));
      o.m.setMatrixAt(o.i, M.compose(A.set(...p), Q, B.set(z, z, z)));
      o.a.array[o.i++] = fresh;
    },
    end() {
      for (const o of [big, small]) {
        o.m.count = o.i;
        o.m.instanceMatrix.needsUpdate = true;
        o.a.needsUpdate = true;
      }
    },
  };
}
