"""TIN CAN in an emulated Quest 3: every control is worked the way you would, by pointing a controller at it and pulling the trigger."""
import sys
from harness import headset
JS = """window.H={at(side,P){const r=G_.room,o=XD.controllers[side],h=[side=='right'?.22:-.22,-.28,-.12];
 const t=a=>{const v=r.position.clone().set(...a);return v.applyMatrix4(r.matrixWorld)};
 const a=t(h),b=t(P),d=b.clone().sub(a).normalize(),q=r.quaternion.clone().setFromUnitVectors(a.clone().set(0,0,-1),d);
 const off=H.off??=(()=>{return [0,0,0]})();
 o.position.set(a.x,a.y+XD.position.y*H.k,a.z);o.quaternion.set(q.x,q.y,q.z,q.w)},k:1,
 ctl(side,n,dx=0,dy=0){const c=G_.ctl[n];H.at(side,c.P.at(c.x+dx,c.y+dy,.012))},
 hot(){return [G_.ptrs[0].hot?.name,G_.ptrs[1].hot?.name]}}"""


class Can:
    def __init__(self, h):
        self.h = h
        h.js(JS)

    def point(self, name, dx=0, dy=0, side='right'):
        self.h.js(f"H.ctl('{side}','{name}',{dx},{dy})")
        for _ in range(12):
            self.h.wait(90)
            if name in self.h.js('H.hot()') or self.h.js('G_.ptrs.some(p=>p.grab)'):
                return
        raise AssertionError((name, self.h.js('H.hot()')))

    def pull(self, name, dx=0, dy=0, side='right', hold=120):
        self.point(name, dx, dy, side)
        self.h.button(side, 'trigger', 1)
        self.h.wait(hold)
        self.h.button(side, 'trigger', 0)
        self.h.wait(140)

    def push(self, name, hold=120):
        """lifts the cover first if there is one"""
        if not self.h.js(f"G_.ctl['{name}'].open!==false"):
            self.pull(name)
        self.pull(name, hold=hold)

    def drag(self, name, dy0, dy1, side='right'):
        self.point(name, 0, dy0, side)
        self.h.button(side, 'trigger', 1)
        self.h.wait(150)
        for i in range(1, 7):
            self.h.js(f"H.ctl('{side}','{name}',0,{dy0 + (dy1 - dy0) * i / 6})")
            self.h.wait(90)
        self.h.button(side, 'trigger', 0)
        self.h.wait(150)


def whole_job(h):
    c = Can(h)
    for k in ['battery', 'pumps', 'reactor', 'gyro', 'sensors', 'drive']:
        assert h.js('G_.orders().use[0]') == k, h.js('G_.orders()')
        c.pull(k, side='left')
    h.until('G_.S.spool>.95', 60)
    h.js('G_.S.w.want=0;G_.S.w.foes=[];G_.S.w.foeAt=null')
    c.push('ping')
    h.until("G_.S.lines.length>0", 90)
    h.shot('can-line')
    c.drag('tele', -0.18, 0.18)
    assert h.js('G_.S.tele') == 5, h.js('G_.S.tele')
    before = h.js('G_.S.order')
    c.point('course')
    h.button('right', 'trigger', 1)
    h.wait(150)
    h.js("(()=>{const q=XD.controllers.right.quaternion,s=Math.sin(-.3),k=Math.cos(.3),a=[q.x,q.y,q.z,q.w];q.set(a[0]*k+a[1]*s,a[1]*k-a[0]*s,a[2]*k+a[3]*s,a[3]*k-a[2]*s)})()")
    h.wait(300)
    h.button('right', 'trigger', 0)
    assert abs(h.js('G_.S.order') - before) > 15, 'the course knob should turn with your wrist'
    h.until("Math.hypot(...G_.S.w.s.v)>5", 60)
    h.until("G_.orders().use[0]==='ping'", 120)
    c.push('ping')
    h.until('G_.S.fix', 90)
    h.wait(300)
    h.shot('can-cross')
    # skip the trip itself
    h.js("(()=>{const S=G_.S,b=S.w.job.box.p;S.w.s.p=[b[0]+12,b[1]+1,b[2]];S.w.s.v=[0,0,0];S.tele=0})()")
    h.until('G_.S.fix?.sure', 20)
    p = h.js("(()=>{const S=G_.S,k=.185/[40,80,160,320][S.range],f=S.fix.p,s=S.w.s.p;return [(f[0]-s[0])*k,-(f[2]-s[2])*k]})()")
    c.pull('plot', p[0], p[1])
    assert h.js('!!G_.S.mark'), 'touching the plot should set a mark'
    c.drag('tele', -0.18, -0.10)
    h.until('G_.S.reachable', 90)
    c.pull('bay', side='left')
    c.pull('clamp', side='left')
    c.point('reel', side='left')
    h.button('left', 'trigger', 1)
    h.until("G_.S.cargo", 60)
    h.button('left', 'trigger', 0)
    h.shot('can-aboard')
    h.js("(()=>{const S=G_.S,b=S.w.job.drop.p;S.w.s.p=[b[0]+5,b[1],b[2]];S.w.s.v=[0,0,0];S.tele=0})()")
    h.until('G_.S.reachable', 60)
    c.pull('clamp', side='left')
    h.until('G_.S.run===2', 30)
    assert h.js('G_.S.cash') == 100


def attacked(h):
    c = Can(h)
    for k in ['battery', 'pumps', 'reactor', 'gyro', 'sensors', 'drive']:
        h.js(f"G_.act('{k}',true)")
    h.until('G_.S.spool>.95', 60)
    h.js("""(()=>{const w=G_.S.w,r=Math.random;w.want=1;w.foeAt=null;w.foes=[];for(let i=0;i<4000;i++){const a=r()*6.28,y=(r()-.5)*.2,P=[w.s.p[0]+Math.sin(a)*210,w.s.p[1]+y*210,w.s.p[2]-Math.cos(a)*210];
      if(G_.clear(w,w.s.p,P)){const e=G_.arrive(w,200);e.p=P;e.v=[0,0,0];break}}
      window.I=setInterval(()=>{const w=G_.S.w,e=w.foes[0];if(!e||G_.calm)return;Object.assign(e,{light:true,warm:9,state:'seek',heardAt:w.time,fix:1});e.look=w.s.p.map((v,i)=>(v-e.p[i])/e.R)},5)})()""")
    h.until('G_.S.w.foes[0].lock', 60)
    c.pull('track')
    h.until("G_.S.w.ts.length>0", 90)
    h.shot('can-torpedo')
    c.pull('arm')
    h.js('G_.S.track=null')
    c.pull('track')
    assert h.js("G_.S.track?.kind") == 'torpedo', h.js("G_.S.track?.kind")
    c.point('fire')
    h.button('right', 'trigger', 1)
    h.until('G_.S.shooting', 10)
    h.wait(1200)
    h.shot('can-gun')
    h.button('right', 'trigger', 0)
    h.js("G_.calm=1;G_.S.w.foes[0].lock=false;for(const t of G_.S.w.ts)t.state='spent';G_.S.w.ts=[];G_.S.hurt=.08;(G_.S.w.hits??=[]).push({n:.05,u:[1,0,0],why:'gun'})")
    h.until("Object.values(G_.S.trip).some(Boolean)", 10)
    h.wait(300)
    h.shot('can-trip')
    c.pull(h.js("Object.keys(G_.S.trip).find(k=>G_.S.trip[k])"), side='left')
    assert h.js("!Object.values(G_.S.trip).some(Boolean)"), 'throwing a tripped breaker should reset it'
    c.pull('silent', side='left')
    h.wait(700)
    h.shot('can-silent')
    c.push('decoy')
    assert h.js('G_.S.decoys') == 3
    h.js('G_.S.cash=300')
    c.push('eject')
    assert h.js("G_.S.over==='ejected'&&G_.S.cash===300")
    h.shot('can-out')
    h.wait(500)
    c.pull('battery', side='left')
    assert h.js('!G_.S.over&&G_.S.battery&&G_.S.cash===300')


if __name__ == '__main__':
    for t in [whole_job, attacked]:
        if len(sys.argv) > 1 and sys.argv[1] not in t.__name__:
            continue
        with headset('tin-can/index.html') as h:
            t(h)
        print('ok    ', t.__name__)
