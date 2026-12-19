"""DARK RUN in an emulated Quest 3: every control worked by pointing a controller at it and pulling the trigger."""
from harness import headset
from can import Can


def opening(h):
    c = Can(h)
    h.js("G_.tick(3)")
    # touch something on the market list, and load it
    c.pull('water', -0.12, 0.1 - 0.03 - 0.027 * 2.5 + 0.0)
    assert h.js('G_.S.pick') == 'meds', h.js('G_.S.pick')
    c.pull('load')
    assert h.js('G_.S.hold.length') == 1
    h.shot('dark-market')
    # touch Berth Nine on the map
    x, y = h.js("(()=>{const p=G_.PORTS[0].p;return [(p[0]-10)*.000385,(p[1]-34)*.000385]})()")
    c.pull('plot', x, y)
    assert h.js('G_.S.target&&G_.S.target.name') == 'BERTH NINE'
    c.pull('clamps')
    h.until("G_.S.mode==='fly'", 10)
    c.pull('go')
    c.drag('drive', -0.19, 0.0)
    assert 0.35 < h.js('G_.S.thr') < 0.7, h.js('G_.S.thr')
    h.until('Math.hypot(...G_.S.v)>4', 60)
    c.drag('drive', 0.0, -0.23)
    assert h.js('G_.S.thr') == 0
    c.pull('time')
    assert h.js('G_.S.rate') == 2
    c.pull('reactor', side='left')
    assert h.js('!G_.S.reactor')
    c.pull('reactor', side='left')
    c.pull('map')
    h.shot('dark-fly')
    c.pull('stop')
    h.until("Math.abs((G_.S.nose-Math.atan2(-G_.S.v[0],-G_.S.v[1])*57.2958+900)%360-180)<12", 40)
    c.drag('drive', -0.19, -0.05)
    h.until('Math.hypot(...G_.S.v)<.3', 60)


def trouble(h):
    c = Can(h)
    h.js("(()=>{const S=G_.S;G_.tick(3);S.target=G_.PORTS[0];G_.act('clamps');S.p=[-300,-200];S.v=[0,5];S.ships.length=1})()")
    c.pull('guns')
    assert h.js('G_.S.guns')
    h.js("G_.S.slug={eta:.02,by:G_.S.ships[0]}")
    h.until('G_.S.holes.length>0', 10)
    h.wait(250)
    h.shot('dark-slug')
    for _ in range(4):
        n = h.js('G_.S.holes.length')
        if not n:
            break
        i = h.js('G_.S.holes[0].i')
        side = 'left' if i < 5 else 'right'
        c.point(f'hole{i}', side=side)
        h.button(side, 'trigger', 1)
        h.until(f'!G_.S.holes.some(q=>q.i==={i})', 40)
        h.button(side, 'trigger', 0)
        h.wait(120)
    assert h.js('!G_.S.holes.length')
    for k in h.js("Object.keys(G_.S.trip).filter(k=>G_.S.trip[k])"):
        c.pull('b_' + k, side='left')
    assert h.js("!Object.values(G_.S.trip).some(Boolean)")
    c.push('flare')
    assert h.js('G_.S.flares') == 1
    c.push('ping')
    assert h.js('G_.S.pingAt') > 0
    # shove the ship: take the handle and turn your hand
    c.point('push')
    h.button('right', 'trigger', 1)
    h.wait(200)
    h.js("(()=>{const q=XD.controllers.right.quaternion,s=Math.sin(-.2),k=Math.cos(.2),a=[q.x,q.y,q.z,q.w];q.set(k*a[0]+s*a[2],k*a[1]+s*a[3],k*a[2]-s*a[0],k*a[3]-s*a[1])})()")
    h.until('G_.S.gas<100', 20)
    h.button('right', 'trigger', 0)


if __name__ == '__main__':
    for t in [opening, trouble]:
        with headset('dark-run/index.html') as h:
            h.js('G_.go(true)')
            t(h)
        print('ok    ', t.__name__)
