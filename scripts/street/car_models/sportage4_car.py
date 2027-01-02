"""Kia Sportage QL First Edition. Roof and mirror depths estimated."""
import sys
import numpy as np
import sportage4 as c
import sportage4_front
from parts import circle, lathe, mirror, pad, patch, sheet, sunk, sweep, turn, two, together
from shell import rounded
from trace import Solid

PARTS = []
nose, tail = Solid(c.body,-1,-.25), Solid(c.body,3.9,2.4)
aside = Solid(lambda s,y,x: c.plain(x,y,s),1.1,.3)
over = Solid(lambda x,s,y: c.plain(x,y,s),1.85,.65)


def add(material, part, both=True, name=''):
    p,t = np.asarray(part[0],float), np.asarray(part[1],int)
    if not len(t):
        return
    assert np.isfinite(p).all() and t.min() >= 0 and t.max() < len(p), (material,name)
    PARTS.append((material,name or material,(p,t)))
    if both:
        PARTS.append((material,name or material,mirror((p,t))))


def fan(p):
    return p, np.array([[0,i,i+1] for i in range(1,len(p)-1)])


def badge(place, size=1., high=.005, frame=True, tone='chrome', both=False, name='badge'):
    # Pre-2021 oval with an open A. Transform in the caller's frame.
    oval = np.array(circle(1,32))*[.073,.036]
    def put(q,z):
        return place(np.c_[q,np.full(len(q),z)]*size)
    if frame:
        rim = [put(oval,-.009),put(oval,.001),put(oval*.91,.001)]
        add(tone,two(sheet(np.array(rim),True)),both,name)
    add('black',two(fan(put(oval*.92,0))),both,name)
    paths = [[(-39,-15),(-39,15)], [(-16,15),(-34,0),(-16,-15)],
             [(-3,-15),(-3,15)], [(11,-15),(26,15),(41,-15)]]
    lines = [sweep(put(np.array(q)*.001,high),circle(.004*size,5),up=(0,0,1)) for q in paths]
    add(tone,two(together(*lines)),both,'letters' if name=='badge' else name)


def plates():
    for y,sign in zip(c.PLATES,(-1,1)):
        def place(q,z):
            h = y+q[:,1]
            s = float(tail(0,y))+.009 if sign == 1 else float(nose(0,y))-.006
            return np.c_[sign*q[:,0],h,np.broadcast_to(s+sign*z,h.shape)]
        def outline(w,h):
            return rounded([(-w,-h),(w,-h),(w,h),(-w,h)],.006,3)
        edge = outline(.265,.060)
        rim = sheet(np.array([place(edge,-.055),place(edge,-.001),place(outline(.257,.052),-.001)]),True)
        add('black',two(rim),False,'plate')
        add('plate',two(fan(place(outline(.260,.055),0))),False,'plate')
        add('blue',two(fan(place(outline(.020,.053)-[.237,0],.001))),False,'plate')


def wheels():
    # Five pairs of machined spokes and five nuts.
    r = c.RIM
    for axle,track in [(0,.807),(c.BASE,.812)]:
        def wheel(tone,part,name='wheel'):
            add(tone,two(turn(part,at=(track,c.TYRE,axle))),name=name)
        for name,n in [('wheel',64),('plain wheel',32),('flat wheel',16)]:
            profile = [(r-.005,.085),(r+.023,.096),(c.TYRE,.070),
                       (c.TYRE,-.070),(r-.005,-.086)]
            if name != 'flat wheel':
                profile[2:4] = [(c.TYRE-.018,.087),(c.TYRE,.063),
                                (c.TYRE,-.063),(c.TYRE-.018,-.087)]
            wheel('rubber',lathe(profile,n),name)
            if name != 'wheel':
                wheel('alloy',lathe([(r,.085),(r-.008,.093),(.001,.095)],n),name)
        wheel('steel dark',lathe([(r,.087),(r-.015,.043),(.001,.043)]))
        wheel('alloy',lathe([(r,.086),(r-.007,.094),(r-.015,.091),(r-.016,.071)]))
        wheel('alloy',lathe([(.073,.068),(.067,.087),(.036,.095),(.001,.096)],32))
        spoke = sheet(np.array([[[x-.018,y,-w],[x-.003,y,-w],[x,y,0],
                                 [x-.003,y,w],[x-.018,y,w],[x-.018,y,0]]
                                for x,y,w in [(.090,.052,.007),(.098,.114,.012),
                                              (.093,r-.014,.021)]]),True)
        wheel('alloy',together(*(turn(spoke,rx=i*2*np.pi/5+a) for i in range(5) for a in (-.19,.19))))
        for tone,x,radius in [('hole',.091,.014),('chrome',.095,.009)]:
            nut = turn(pad((.012,2*radius,2*radius),.72,8,5),at=(x,.054,0))
            wheel(tone,together(*(turn(nut,rx=i*2*np.pi/5) for i in range(5))))
        badge(lambda q: np.c_[track+.098+q[:,2],c.TYRE+q[:,1],axle-q[:,0]],
              .38,both=True,name='wheel')


def fittings():
    plates()
    for end,y,size in [(nose,.878,1.),(tail,1.026,.94)]:
        def place(q):
            return end.on(np.c_[-end.way*q[:,0],y+q[:,1]],-.022-q[:,2])
        badge(place,size)
    for s,y in [(1.319,1.016),(2.298,1.053)]:
        x = float(aside(s,y))
        add('hole',turn(pad((.019,.073,.147),.95,16,8),at=(x+.003,y,s)),name='sensor')
        add('chrome',turn(pad((.051,.037,.151),.71,16,8),rx=-.09,at=(x+.012,y,s)),name='handle')
    add('black',sweep([(.782,1.032,.393),(.875,1.065,.432),(.957,1.096,.474)],
                      circle(.035,10)),name='mirror foot')
    for tone,size,y,s in [('black',(.204,.116,.128),0,0),('paint',(.208,.080,.129),.026,-.005),
                          ('black',(.194,.113,.021),0,.053),('looking glass',(.172,.094,.011),0,.065)]:
        part = turn(pad(size,.71,16,8),at=(0,y,s))
        add(tone,turn(part,ry=-.25,at=(.975,1.135,.475)),name='mirror')
    add('fluted',turn(pad((.118,.020,.035),.72,14,6),ry=-.49,
                      at=(1.026,1.122,.432)),name='side indicator')
    for a,b in [(-.594,-.014),(.008,.602)]:
        x = np.linspace(a,b,16)
        s = .071+.23*x*x
        add('black',sweep(np.c_[x,over(x,s)+.009,s],circle(.009,6)),False,'wiper')
    x = np.linspace(-.043,.44,18)
    add('black',sweep(tail.on(np.c_[x,1.191-.28*(x-.21)**2],-.015),circle(.011,7)),False,'rear wiper')
    s = np.linspace(.88,2.93,36)
    x = .606-.035*(s-1.8)**2
    add('alloy',sweep(np.c_[x,over(x,s)+.009,s],np.array(circle(1,8))*[.029,.025]),name='roof rail')
    add('black',turn(pad((.058,.104,.164),.83,12,6),rx=.35,
                     at=(0,float(over(0,2.72)),2.72)),False,'aerial')
    x = np.linspace(-.54,.54,25)
    s = 3.068-.14*x*x
    h = over(x,s)
    rows = [np.c_[x,h+dy,s+ds] for dy,ds in [(-.024,-.066),(.007,-.02),(.004,.047),
                                               (-.013,.089),(-.050,.089),(-.072,-.012)]]
    p,t = sheet(np.array(rows))
    add('paint',(p,t[:,::-1]),False,'spoiler')
    add('red light',turn(pad((.279,.028,.019),.45,16,6),
                         at=(0,h[12]-.026,s[12]+.092)),False,'high brake light')


def assemble(cell):
    PARTS.clear()
    k = c.build(cell)
    region = {n:patch(k.p,k.t[k.of==i]) for i,n in enumerate(k.names) if (k.of==i).any()}
    IN = {n:-c.normal(p) for n,(p,t,_) in region.items()}
    p,t,_ = region['body']
    x,y,s = p[t].mean(1).T
    arch = (x>.555) & (np.hypot(np.minimum(abs(s),abs(s-c.BASE)),np.maximum(y-c.TYRE,0))<c.ARCH+.054)
    floor = y < np.interp(s,[-.9,-.4,.3,2.38,3.1,3.5],[.305,.278,.359,.359,.34,.427])
    for mask,tone,name in [(arch|floor,'under','skirt'),(~(arch|floor),'paint','skin')]:
        add(tone,patch(p,t[mask])[:2],name=name)
    add('hole',region['gap'][:2],name='gap')
    add('black',region['trim'][:2],name='frame')
    for key in ('side glass','rear glass','windscreen'):
        pane,wall = sunk(*region[key][:2],IN[key]*.0025)
        add('dark glass' if key=='rear glass' else 'glass',pane,name=key)
        add('black',wall,name='frame')
    sportage4_front.build(add,region,IN)
    fittings()
    wheels()
    start = len(PARTS)
    import sportage4_cabin
    sportage4_cabin.build(add,two,aside,over,badge,region,IN,patch)
    for m,n,(p,t) in PARTS[start:]:
        if n == 'lining':
            continue
        d = c.plain(*p.T)
        if d.max()>-.006:
            print(f'OUT OF THE CAR: {n} ({m}) by {d.max()*1000+6:.0f} mm at {p[d.argmax()].round(3)}')


if __name__ == '__main__':
    assemble(float(sys.argv[2]) if len(sys.argv)>2 else .012)
    out, counts = {'@car':np.array('sportage4')}, {}
    for i,(m,n,(p,t)) in enumerate(PARTS):
        out[f'{i}|{m}|{n}|p'] = p.astype(np.float32)
        out[f'{i}|{m}|{n}|t'] = t.astype(np.int32)
        counts[n] = counts.get(n,0)+len(t)
    np.savez(sys.argv[1],**out)
    print(sum(counts.values()),'triangles,',len(PARTS),'parts',counts)
