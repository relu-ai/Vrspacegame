"""DRIFT in an emulated Quest 3: undock, turn the dial, choose somewhere on the map, go, and push off a wall."""
from harness import headset
from can import Can


def voyage(h):
    c = Can(h)
    h.js("G_.tick(3)")
    c.pull('clamps')
    h.until("G_.S.mode==='orbit'", 10)
    # the dial: take hold and turn your hand
    d0 = h.js('G_.S.dish')
    c.point('dial')
    h.button('right', 'trigger', 1)
    h.wait(150)
    for i in range(1, 8):
        h.js(f"H.ctl('right','dial',{0.012 * i},0)")
        h.wait(90)
    h.button('right', 'trigger', 0)
    assert abs(h.js('G_.S.dish') - d0) > 0.5, (d0, h.js('G_.S.dish'))
    # touch Vesta on the map
    x, y = h.js("G_.where('vesta')")
    c.pull('map', x, y)
    assert h.js('G_.S.target&&G_.S.target.id') == 'vesta', h.js('G_.S.target&&G_.S.target.id')
    c.pull('go')
    c.drag('drive', -0.19, 0.0)
    assert h.js("G_.S.want") == 'go'
    assert 0.3 < h.js('G_.S.thr') < 0.7, h.js('G_.S.thr')
    h.until("G_.S.mode==='fly'", 30)
    h.wait(1500)
    h.shot('drift-fly')


def float_about(h):
    # take hold of the left wall, and shove yourself to the right
    h.js("G_.tick(2)")
    room0 = h.js('G_.pit')
    h.hand('left', -0.88, 0.1, -0.1)
    h.wait(200)
    h.button('left', 'squeeze', 1)
    h.wait(200)
    assert h.js('!!G_.grip[1]||!!G_.grip[0]'), 'no grip on the wall'
    for i in range(1, 7):
        h.hand('left', -0.88 - 0.05 * i, 0.1, -0.1)
        h.wait(40)
    h.button('left', 'squeeze', 0)
    h.wait(1500)
    room1 = h.js('G_.pit')
    assert room1[0] < room0[0] - 0.08, (room0, room1)
    h.wait(4000)
    e = h.js('G_.eye()')
    assert (e[0] ** 2 + (e[1] - 0.05) ** 2) ** 0.5 < 0.8, e
    h.shot('drift-float')


if __name__ == '__main__':
    for t in [voyage, float_about]:
        with headset('drift/index.html') as h:
            h.js('G_.go(true)')
            t(h)
            print('ok', t.__name__)
