"""Headset tests. `npm test` runs them all, `python3 tests/run.py scan` runs those whose name contains "scan"."""
import sys, traceback
from harness import headset

SPEED = 'Math.hypot(...G_.w.s.v)'


def flying_and_braking(h):
    h.button('right', 'trigger', 0.6)
    h.wait(4000)
    fast = h.js(SPEED)
    assert fast > 1, fast
    h.button('right', 'trigger', 0)
    h.button('left', 'trigger', 1)
    h.until(f'{SPEED}<.3', 40)
    h.button('left', 'trigger', 0)


def scan_is_one_pulse_with_a_cooldown(h):
    h.wait(5000)
    before = h.js('G_.au.rings||0')
    for _ in range(3):
        h.scan()
    h.wait(500)
    assert h.js('G_.au.rings') == before + 1


def scan_identifies_the_hunter_then_times_out(h):
    h.wait(4000)
    h.place_hunter(100, yaw=-0.1)
    h.wait(1500)
    h.shot('hunter-dark')
    assert h.js('G_.foeVis') and not h.js('G_.foeLit'), 'it should be a dark shape before the scan'
    h.scan()
    h.until('G_.foeLit>.5', 20)
    h.shot('hunter-scanned')
    h.until('!G_.foeLit', 90)


def hunter_pulse_is_heard(h):
    h.wait(3000)
    h.place_hunter(170)
    h.js('G_.w.foe.pinged=G_.w.time-100')
    h.until('(G_.au.pulses||0)>0', 40)
    h.shot('hunter-pulse')


def searchlight_spots_in_the_open_but_not_through_rock(h):
    h.wait(2000)
    h.place_hunter(120)
    # held on you by hand, first with a rock in the way
    h.js("""(()=>{const w=G_.w,e=w.foe,k={...w.rocks[0],p:w.s.p.map((v,i)=>v+(e.p[i]-v)*.5),v:[0,0,0],r:9};
      (w.loose??=[]).push(k);window.K=k;window.I=setInterval(()=>{const w=G_.w,e=w.foe;k.p=w.s.p.map((v,i)=>v+(e.p[i]-v)*.5);
      const d=w.s.p.map((v,i)=>v-e.p[i]),m=Math.hypot(...d);e.look=d.map(x=>x/m);e.est={p:[...w.s.p],v:[0,0,0]};e.heardAt=w.time;e.fix=1;e.light=true;e.spread=.001},10)})()""")
    h.wait(4000)
    assert not h.js('G_.w.foe.lock'), 'spotted through a rock'
    h.js('G_.w.loose=G_.w.loose.filter(k=>k!==K)')
    h.until('G_.w.foe.lock', 30)
    h.shot('spotted')


def nuke_breaks_rocks_and_kills_up_close(h):
    h.wait(2000)
    h.js("(()=>{const w=G_.w;w.t.p=w.s.p.map((x,i)=>x+[0,15,-60][i]);w.t.state='gone';G_.burst(w,null)})()")
    h.until('(G_.w.loose||[]).length>5', 30)
    h.shot('nuke')
    assert not h.js('G_.w.over')
    killed = h.js("""(()=>{const w=G_.w;for(let i=0;i<200;i++){const a=i*2.4,y=1-2*(i%20)/20,r=Math.sqrt(1-y*y),
      p=w.s.p.map((x,k)=>x+[Math.cos(a)*r,y,Math.sin(a)*r][k]*5);if(G_.clear(w,p,w.s.p)){w.t.p=p;G_.burst(w,null);return w.over==='hit'}}})()""")
    assert killed


def it_hears_you_only_if_you_move_as_its_pulse_passes(h):
    h.wait(2000)
    h.place_hunter(150)
    h.js('window.N=G_.au.pulses||0;G_.w.foe.pinged=G_.w.time-100')
    h.until('(G_.au.pulses||0)>N', 40)
    h.wait(1500)
    assert not h.js('G_.w.foe.log.heard'), 'heard a ship that was still'
    h.button('right', 'trigger', 0.5)
    h.wait(1500)
    assert not h.js('G_.w.foe.log.heard'), 'heard between pulses'
    h.js('G_.w.foe.pinged=G_.w.time-100')
    h.until('G_.w.foe.log.heard>0', 40)
    h.button('right', 'trigger', 0)


def while_hunting_it_hears_thrust_without_pulses_then_pulses_again(h):
    h.wait(2000)
    h.place_hunter(150)
    h.js("Object.assign(G_.w.foe,{state:'seek',light:true,fix:.3,pinged:0,heardAt:G_.w.time,est:{p:[9e3,0,0],v:[0,0,0]}})")
    h.button('right', 'trigger', 0.5)
    h.until('G_.w.foe.fix>.45||G_.w.foe.lock', 60)
    assert h.js("G_.w.foe.state=='seek'&&G_.w.foe.pinged<1"), 'it should not pulse while hunting'
    h.button('right', 'trigger', 0)
    h.wait(2500)
    h.js("(e=>{e.look=e.p.map((x,i)=>(x-G_.w.s.p[i])/e.R)})(G_.w.foe)")  # beam turned away
    h.js("Object.assign(G_.w.foe,{lock:false,light:false,heardAt:-1e9,seen:-1e9});G_.w.s.sig=G_.w.s.glow=0;window.N=G_.w.time")
    h.until("G_.w.foe.state=='patrol'&&G_.w.foe.pinged>=N", 30)


def hunter_kills_a_noisy_ship_then_you_fly_again(h):
    h.wait(2000)
    h.place_hunter(130, quiet=False)
    h.button('right', 'trigger', 0.25)
    h.until("G_.w.ts&&G_.w.ts.length>0", 180)
    h.until('(G_.au.counts||0)>0', 90)  # it commits, and you hear the countdown
    h.until("G_.w.over==='hit'", 120)
    h.until('!G_.w.over', 60)


TESTS = [
    flying_and_braking,
    scan_is_one_pulse_with_a_cooldown,
    scan_identifies_the_hunter_then_times_out,
    hunter_pulse_is_heard,
    searchlight_spots_in_the_open_but_not_through_rock,
    nuke_breaks_rocks_and_kills_up_close,
    it_hears_you_only_if_you_move_as_its_pulse_passes,
    while_hunting_it_hears_thrust_without_pulses_then_pulses_again,
    hunter_kills_a_noisy_ship_then_you_fly_again,
]

if __name__ == '__main__':
    wanted = sys.argv[1] if len(sys.argv) > 1 else ''
    failed = 0
    for test in [t for t in TESTS if wanted in t.__name__]:
        try:
            with headset() as h:
                test(h)
            print('ok    ', test.__name__, flush=True)
        except Exception:
            failed += 1
            print('FAILED', test.__name__, flush=True)
            traceback.print_exc()
    sys.exit(bool(failed))
