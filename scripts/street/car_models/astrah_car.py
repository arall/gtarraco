"""Opel Astra H five-door. Run astrah_car.py CAR.npz [cell]."""
from shapely.geometry import Polygon
from shapely.ops import triangulate
import sys
import numpy as np
import astrah as c
import astrah_front
from parts import circle, lathe, mirror, pad, patch, sheet, sunk, sweep, turn, two, together
from shell import rounded
from trace import Solid

PARTS = []
nose, tail = Solid(c.body,-1,-.25), Solid(c.body,3.65,2.15)
aside = Solid(lambda s,y,x: c.plain(x,y,s),1.1,.3)
over = Solid(lambda x,s,y: c.plain(x,y,s),1.6,.5)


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
    # Opel Blitz, in millimetres; ring also present on wheel centres.
    bolt = np.array([(-78,9),(9,9),(-1,2),(78,-7),(-10,-9),(0,-2)])*.001
    def put(q,z):
        return place(np.c_[q,np.full(len(q),z)]*size)
    edge = np.asarray(circle(.063,40))
    if frame:
        add('gloss',two(fan(put(edge,0))),both,name)
    ring = sheet(np.array([put(edge,-.002),put(edge,high*.8),
                           put(edge*.87,high*.8),put(edge*.87,0)]),True)
    add(tone,two(ring),both,name)
    poly = Polygon(bolt)
    faces = [fan(put(np.array(t.exterior.coords)[:3],high)) for t in triangulate(poly) if poly.covers(t)]
    sides = sheet(np.array([put(bolt,-.001),put(bolt,high)]),True)
    add(tone,two(together(sides,*faces)),both,name)


def plates():
    for y,sign in zip(c.PLATES,(-1,1)):
        def place(q,z):
            h = y+q[:,1]
            s = c.rear_plate(h) if sign == 1 else float(nose(0,y))-.006
            return np.c_[sign*q[:,0],h,np.broadcast_to(s+sign*z,h.shape)]
        def outline(w,h):
            return rounded([(-w,-h),(w,-h),(w,h),(-w,h)],.006,3)
        edge = outline(.265,.060)
        rim = sheet(np.array([place(edge,-.055),place(edge,-.001),place(outline(.257,.052),-.001)]),True)
        add('black',two(rim),False,'plate')
        add('plate',two(fan(place(outline(.260,.055),0))),False,'plate')
        add('blue',two(fan(place(outline(.020,.053)-[.237,0],.001))),False,'plate')


def wheels():
    # Seven broad wheel cover blades over a dark barrel; four exposed nuts.
    r = c.RIM
    for axle,track in [(0,.744),(c.BASE,.744)]:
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
                                for x,y,w in [(.090,.052,.021),(.098,.114,.038),
                                              (.093,r-.014,.063)]]),True)
        wheel('alloy',together(*(turn(spoke,rx=(i+.5)*2*np.pi/7) for i in range(7))))
        for tone,x,radius in [('hole',.091,.014),('chrome',.095,.009)]:
            nut = turn(pad((.012,2*radius,2*radius),.72,8,5),at=(x,.054,0))
            wheel(tone,together(*(turn(nut,rx=i*np.pi/2) for i in range(4))))
        badge(lambda q: np.c_[track+.098+q[:,2],c.TYRE+q[:,1],axle-q[:,0]],
              .38,both=True,name='wheel')


def fittings():
    plates()
    x = np.linspace(-.48,.48,21)
    add('chrome',two(sweep(tail.on(np.c_[x,.774+.019*x*x],-.008),
                           np.array(circle(1,8))*[.021,.011])),False,'handle')
    for end,y,size in [(nose,.666,.91),(tail,.89,.86)]:
        def place(q):
            return end.on(np.c_[-end.way*q[:,0],y+q[:,1]],-.022-q[:,2])
        badge(place,size)
    for s,y in [(1.29,.852),(2.12,.88)]:
        x = float(aside(s,y))
        add('hole',turn(pad((.019,.073,.147),.95,16,8),at=(x+.003,y,s)),name='sensor')
        add('paint',turn(pad((.051,.037,.151),.71,16,8),rx=-.09,at=(x+.012,y,s)),name='handle')
    add('black',sweep([(.728,.958,.514),(.807,.978,.576),(.882,1.006,.622)],
                      circle(.035,10)),name='mirror foot')
    for tone,size,y,s in [('black',(.204,.116,.128),0,0),('paint',(.208,.080,.129),.026,-.005),
                          ('black',(.194,.113,.021),0,.053),('looking glass',(.172,.094,.011),0,.065)]:
        part = turn(pad(size,.71,16,8),at=(0,y,s))
        add(tone,turn(part,ry=-.25,at=(.911,1.014,.632)),name='mirror')
    x = float(aside(.31,.859))
    add('fluted',turn(pad((.018,.029,.061),.46,12,6),
                      at=(x+.005,.859,.31)),name='side indicator')
    for start,end in [(.51,1.38),(1.405,2.15)]:
        s = np.linspace(start,end,19)
        y = .397+.015*s
        p,t = sweep(np.c_[aside(s,y)+.003,y,s],np.array(circle(1,8))*[.009,.022])
        add('paint',(p,t[:,::-1]),name='handle')
    for a,b in [(-.594,-.014),(.008,.602)]:
        x = np.linspace(a,b,16)
        s = .357+.18*x*x
        add('black',sweep(np.c_[x,over(x,s)+.009,s],circle(.009,6)),False,'wiper')
    x = np.linspace(-.35,.06,18)
    add('black',sweep(tail.on(np.c_[x,1.062-.28*(x+.15)**2],-.015),circle(.011,7)),False,'rear wiper')
    h = float(over(0,2.63))
    add('black',turn(pad((.043,.038,.081),.72,12,6),at=(0,h,2.63)),False,'aerial')
    add('black',sweep([(0,h,2.63),(0,h+.234,2.825)],circle(.004,6)),False,'aerial')
    x = np.linspace(-.54,.54,25)
    s = 2.824-.18*x*x
    h = over(x,s)
    rows = [np.c_[x,h+dy,s+ds] for dy,ds in [(-.024,-.066),(.007,-.02),(.004,.047),
                                               (-.013,.089),(-.050,.089),(-.072,-.012)]]
    p,t = sheet(np.array(rows))
    add('paint',(p,t[:,::-1]),False,'spoiler')
    add('red light',turn(pad((.22,.028,.019),.45,16,6),
                         at=(0,h[12]-.026,s[12]+.092)),False,'high brake light')


def assemble(cell):
    PARTS.clear()
    k = c.build(cell)
    region = {n:patch(k.p,k.t[k.of==i]) for i,n in enumerate(k.names) if (k.of==i).any()}
    IN = {n:-c.normal(p) for n,(p,t,_) in region.items()}
    p,t,_ = region['body']
    x,y,s = p[t].mean(1).T
    arch = (x>.555) & (np.hypot(np.minimum(abs(s),abs(s-c.BASE)),np.maximum(y-c.TYRE,0))<c.ARCH+.003)
    floor = (y<.206+.069*c.soft(2.57,3.,s)+.042*c.soft(.08,-.6,s)) & (x<.74)
    for mask,tone,name in [(arch|floor,'under','skirt'),(~(arch|floor),'paint','skin')]:
        add(tone,patch(p,t[mask])[:2],name=name)
    add('hole',region['gap'][:2],name='gap')
    add('black',region['trim'][:2],name='frame')
    for key in ('side glass','rear glass','windscreen'):
        pane,wall = sunk(*region[key][:2],IN[key]*.0025)
        add('dark glass' if key=='rear glass' else 'glass',pane,name=key)
        add('black',wall,name='frame')
    astrah_front.build(add,region,IN)
    fittings()
    wheels()
    start = len(PARTS)
    import astrah_cabin
    astrah_cabin.build(add,two,aside,over,badge,region,IN,patch)
    for m,n,(p,t) in PARTS[start:]:
        if n == 'lining':
            continue
        d = c.plain(*p.T)
        if d.max()>-.006:
            print(f'OUT OF THE CAR: {n} ({m}) by {d.max()*1000+6:.0f} mm at {p[d.argmax()].round(3)}')


if __name__ == '__main__':
    assemble(float(sys.argv[2]) if len(sys.argv)>2 else .012)
    out, counts = {'@car':np.array('astrah')}, {}
    for i,(m,n,(p,t)) in enumerate(PARTS):
        out[f'{i}|{m}|{n}|p'] = p.astype(np.float32)
        out[f'{i}|{m}|{n}|t'] = t.astype(np.int32)
        counts[n] = counts.get(n,0)+len(t)
    np.savez(sys.argv[1],**out)
    print(sum(counts.values()),'triangles,',len(PARTS),'parts',counts)
