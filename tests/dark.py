"""DARK RUN in an emulated Quest 3: every control worked by pointing a controller at it and pulling the trigger."""
from harness import headset
from can import Can


def opening(h):
    c = Can(h)
    c.drag('drive', -0.19, 0.0)
    assert 0.35 < h.js('G_.S.thr') < 0.7, h.js('G_.S.thr')
    h.until('G_.S.v>5', 60)
    h.shot('dark-burn')
    c.drag('drive', 0.0, -0.23)
    assert h.js('G_.S.thr') == 0
    h.js("G_.S.v=47;G_.S.s=846;G_.tick(1)")
    c.pull('reactor', side='left')
    assert h.js('!G_.S.reactor')
    # touch a line on the listener and hold the dish there
    h.js("G_.tick(60)")
    x = h.js("(()=>{const d=(G_.S.ships[0].b+540)%360-180;return d/360})()")
    c.pull('water', x * 0.384, 0)
    h.until('G_.S.ships[0].known>=1', 30)
    c.pull('face')
    c.pull('reactor', side='left')
    assert h.js('G_.S.reactor')
    h.shot('dark-listen')
    c.pull('back')
    h.until('Math.abs(G_.S.nose-180)<8', 40)
    c.pull('ahead')


def trouble(h):
    c = Can(h)
    h.js("G_.S.v=47;G_.S.s=700;G_.tick(1);G_.S.ships.forEach(s=>{s.a=0;s.s=-900})")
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
    c.push('juice')
    assert h.js('G_.S.juiced') > 0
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
