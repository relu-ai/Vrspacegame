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


def start(h, c):
    for k in ['battery', 'pumps', 'reactor', 'gyro', 'sensors', 'drive']:
        assert h.js('G_.orders().use[0]') == k, h.js('G_.orders()')
        c.pull(k, side='left')
    h.until('G_.S.spool>.95', 60)


def whole_job(h):
    c = Can(h)
    start(h, c)
    h.js('G_.S.w.foes=[]')
    c.push('ping')
    h.until("G_.S.lines.length>0", 90)
    c.drag('thr', -0.21, 0.1)
    h.until("Math.hypot(...G_.S.w.s.v)>3", 60)
    # take the stick and turn your hand to the right: the nose follows, and so does the ship
    c.point('stick')
    h.button('right', 'trigger', 1)
    h.wait(300)
    was = h.js('G_.S.course')
    h.js("""(()=>{const q=XD.controllers.right.quaternion,s=Math.sin(-.2),k=Math.cos(.2),a=[q.x,q.y,q.z,q.w];
      q.set(k*a[0]+s*a[2],k*a[1]+s*a[3],k*a[2]-s*a[0],k*a[3]-s*a[1])})()""")
    h.until(f"(G_.S.course-{was}+540)%360-180>40", 60)
    h.button('right', 'trigger', 0)
    h.until("Math.abs(G_.S.rate[0])<1", 30)
    h.until("(()=>{const v=G_.S.w.s.v,n=G_.S.w.s.nose,V=Math.hypot(...v);return V>2&&(v[0]*n[0]+v[1]*n[1]+v[2]*n[2])/V>.97})()", 40)
    c.drag('thr', 0.1, -0.22)
    h.until("Math.hypot(...G_.S.w.s.v)<.5", 60)
    # skip the trip
    h.js("(()=>{const S=G_.S,b=S.w.job.box.p;S.w.s.p=[b[0]+9,b[1]+1,b[2]];S.w.s.v=[0,0,0]})()")
    h.until('G_.S.reachable', 60)
    c.pull('bay', side='left')
    c.pull('clamp', side='left')
    c.point('reel', side='left')
    h.button('left', 'trigger', 1)
    h.until("G_.S.cargo", 60)
    h.button('left', 'trigger', 0)
    c.pull('bay', side='left')
    h.js("""(()=>{const S=G_.S,H=S.hole,a=H.ax;S.w.foes=[];S.w.s.p=H.p.map((v,i)=>v+a[i]*228);S.w.s.v=[0,0,0];
      S.order=S.course=(Math.atan2(-a[0],a[2])*57.29578+360)%360;S.pitch=S.climb=0})()""")
    c.pull('nose')
    h.until("G_.orders().use[0]==='boost'", 30)
    c.push('boost')
    h.until("Math.hypot(...G_.S.w.s.v)>3.5", 30)
    c.pull('silent', side='left')
    h.wait(600)
    h.shot('can-glide')
    h.until('G_.S.run===2', 400)
    assert h.js('G_.S.cash') == 100, h.js('G_.S.last')
    h.wait(300)
    h.shot('can-paid')


def attacked(h):
    c = Can(h)
    start(h, c)
    # one hunter, 210 off, sure of you, with a clear view
    h.js("""(()=>{const S=G_.S,w=S.w,r=Math.random;w.foes.length=1;const e=w.foes[0];for(let i=0;i<4000;i++){const a=r()*6.28,P=[w.s.p[0]+Math.sin(a)*210,w.s.p[1]+8,w.s.p[2]-Math.cos(a)*210];
      if(G_.clear(w,w.s.p,P)){e.p=P;e.v=[0,0,0];break}} e.mood='hunt';e.dash=true;e.until=w.time+60;window.I=setInterval(()=>{if(G_.calm||!S.w.foes[0])return;e.fix=.95;e.told2=w.time;e.est={p:[...w.s.p],v:[...w.s.v]}},4)})()""")
    h.until("G_.lamps().fixed", 60)
    h.shot('can-hunted')
    h.until("G_.S.w.fish.length>0", 90)
    h.js("G_.calm=1")
    h.until("G_.S.heard.some(c=>c.kind==='torpedo')", 20)
    # find it on the sonar: touch the trace, then take hold
    for _ in range(4):
        x = h.js("G_.S.heard.find(c=>c.kind==='torpedo')?.b/360-.5")
        c.pull('water', x * 0.34 * 0.95, 0)
        c.pull('track')
        if h.js("G_.S.track?.kind") == 'torpedo':
            break
        h.js('G_.S.track=null')
    assert h.js("G_.S.track?.kind") == 'torpedo', h.js("[G_.S.dish,G_.S.heard.map(c=>[c.kind,c.b])]")
    c.pull('arm')
    h.until('G_.S.aim>.6', 20)
    h.shot('can-torpedo')
    c.point('fire')
    h.button('right', 'trigger', 1)
    h.until('G_.S.shooting||!G_.S.w.fish.length', 10)
    h.until('!G_.S.w.fish.length', 40)
    h.button('right', 'trigger', 0)
    assert h.js('!G_.S.over'), 'the gun should have stopped it'
    h.js("G_.S.hurt=.08;(G_.S.w.hits??=[]).push({n:.05,u:[1,0,0],why:'gun'})")
    h.until("Object.values(G_.S.trip).some(Boolean)", 10)
    c.pull(h.js("Object.keys(G_.S.trip).find(k=>G_.S.trip[k])"), side='left')
    assert h.js("!Object.values(G_.S.trip).some(Boolean)"), 'throwing a tripped breaker should reset it'
    h.js('G_.S.heat=.9')
    c.push('sink')
    assert h.js('G_.S.sinks') == 2 and h.js('G_.S.heat') < 0.3
    h.js('G_.S.cash=300')
    c.push('eject')
    assert h.js("G_.S.over==='ejected'&&G_.S.cash===300")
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
