"""SEAT Arona KJ. Run arona_car.py CAR.npz [cell].
Estimated tyre section, mirror depth, rail profile and hidden mounts.
"""
import sys
import numpy as np
from shapely.geometry import Polygon
from shapely.ops import triangulate
import arona as c
import arona_front
from parts import circle, lathe, mirror, pad, patch, sheet, sunk, sweep, turn, two, together
from shell import rounded
from trace import Solid

PARTS = []
nose, tail = Solid(c.body,-1,-.28), Solid(c.body,3.55,2.4)
aside = Solid(lambda s,y,x: c.plain(x,y,s),1.1,.3)
over = Solid(lambda x,s,y: c.plain(x,y,s),1.68,.5)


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
    # Two opposed strokes separated by the diagonal cut through the S.
    def put(q,z):
        return place(np.c_[q,np.full(len(q),z)]*size)
    if frame:
        edge = rounded([(-.046,.039),(.046,.039),(.046,-.039),(-.046,-.039)],.008,4)
        add('gloss',two(fan(put(edge,0))),both,name)
        add('black',two(sheet(np.array([put(edge,-.011),put(edge,0)]),True)),both,name)
    top = np.array([(-39,7),(-39,24),(-37,29),(-32,31),(39,31),(39,18),
                    (1,18),(-9,16),(-16,12),(39,-1),(39,-6)])*.001
    for stroke in (top,-top):
        poly = Polygon(stroke)
        faces = [fan(put(np.asarray(t.exterior.coords)[:3],high))
                 for t in triangulate(poly) if poly.covers(t)]
        sides = sheet(np.array([put(stroke,-.001),put(stroke,high)]),True)
        add(tone,two(together(sides,*faces)),both,name)


def plates():
    for y,sign in zip(c.PLATES,(-1,1)):
        def place(q,z):
            h = y+q[:,1]
            s = c.rear_plate(h)+.007 if sign == 1 else c.FRONT_END-.006+.08*q[:,1]
            return np.c_[sign*q[:,0],h,s+sign*z]
        def outline(w,h):
            return rounded([(-w,-h),(w,-h),(w,h),(-w,h)],.006,3)
        edge = outline(.265,.060)
        rim = sheet(np.array([place(edge,-.044),place(edge,-.001),place(outline(.257,.052),-.001)]),True)
        add('black',two(rim),False,'plate')
        add('plate',two(fan(place(outline(.260,.055),0))),False,'plate')
        add('blue',two(fan(place(outline(.020,.053)-[.237,0],.001))),False,'plate')


def wheels():
    for axle,track in [(0,.752),(c.BASE,.743)]:
        def wheel(tone,part,name='wheel'):
            add(tone,two(turn(part,at=(track,c.TYRE,axle))),name=name)
        r = c.RIM
        for name,n in [('wheel',64),('plain wheel',32),('flat wheel',16)]:
            profile = [(r-.006,.088),(r+.027,.103),(c.TYRE,.079),(c.TYRE,-.079),(r,-.091)]
            if name != 'flat wheel':
                profile = [(r-.006,.088),(r+.018,.102),(.275,.104),(.309,.094),
                           (c.TYRE,.077),(c.TYRE,-.077),(.304,-.098),(.25,-.103),(r,-.091)]
            wheel('rubber',lathe(profile,n),name)
            wheel('alloy',lathe([(r,.088),(r-.005,.098),(.156,.099),(.07,.103),(.001,.103)],n),name)
        # Ten tapered openings between the spokes and five bolt recesses.
        opening = rounded([(.065,-.009),(.185,-.038),(.196,-.031),(.196,.022),(.076,.012)],.006,3)
        for contour,count in [(opening,10),(np.array(circle(.012,12))+[.05,0],5)]:
            def ring(f,d):
                y,s = (contour*f+contour.mean(0)*(1-f)).T
                return np.c_[.106-.036*(y-.05)+d,y,s]
            edge = sheet(np.array([ring(1,.001),ring(.86,.004),ring(.77,0)]),True)
            for tone,part in [('alloy dark',edge),('steel dark',fan(ring(.77,0)))]:
                wheel(tone,together(*(turn(part,rx=i*2*np.pi/count) for i in range(count))))
        badge(lambda q: np.c_[track+.105+q[:,2],c.TYRE+q[:,1],axle-q[:,0]],
              .53,frame=False,tone='gloss',both=True,name='wheel')


def markings():
    for end,y,size in [(nose,.774,1.13),(tail,1.105,1.08)]:
        def place(q):
            return end.on(np.c_[-end.way*q[:,0],y+q[:,1]],-.004-q[:,2])
        badge(place,size)
    letters = {'A':'00 14 20;01 21','R':'00 04 24 22 02;12 20',
               'O':'00 04 24 20 00','N':'00 04 20 24'}
    strokes = []
    for i,ch in enumerate('ARONA'):
        for path in letters[ch].split(';'):
            q = [[.068*(i-2)+.016*(int(u)-1),.777+.006*int(v)] for u,v in path.split()]
            strokes.append(sweep(tail.on(q,-.004),circle(.0025,5),up=(0,0,1)))
    add('chrome',two(together(*strokes)),False,'letters')


def fittings():
    plates()
    markings()
    for s,y in [(1.338,.843),(2.185,.892)]:
        x = float(aside(s,y))
        add('hole',turn(pad((.017,.060,.119),.84,16,8),at=(x+.007,y-.009,s)),name='sensor')
        add('paint',turn(pad((.047,.034,.152),.69,16,8),at=(x+.013,y+.005,s)),name='handle')
    add('black',sweep([(.785,.964,.54),(.862,.961,.555),(.938,.997,.57)],circle(.033,10)),name='mirror foot')
    for tone,size,y,s,name in [('black',(.198,.119,.128),0,0,'mirror'),
                               ('paint',(.196,.084,.126),.025,-.007,'mirror'),
                               ('black',(.193,.111,.016),0,.057,'mirror'),
                               ('looking glass',(.173,.092,.01),0,.067,'mirror'),
                               ('fluted',(.138,.012,.024),-.014,-.056,'side indicator')]:
        part = turn(pad(size,.67,16,8),at=(0,y,s))
        add(tone,turn(part,ry=-.27,at=(.952,1.037,.575)),name=name)
    for a,b in [(-.636,-.025),(.008,.628)]:
        x = np.linspace(a,b,16)
        s = .312+.22*x*x
        add('black',sweep(np.c_[x,over(x,s)+.009,s],circle(.009,6)),False,'wiper')
    x = np.linspace(-.06,.46,18)
    add('black',sweep(tail.on(np.c_[x,1.223-.19*(x-.20)**2],-.013),circle(.011,7)),False,'rear wiper')
    h = float(over(0,2.49))
    add('black',turn(pad((.056,.045,.104),.72,12,6),at=(0,h,2.49)),False,'aerial')
    add('black',sweep([(0,h,2.49),(0,h+.236,2.656)],circle(.004,6)),False,'aerial')
    s = np.linspace(1.012,2.838,30)
    x = .592-.022*(s-1.8)**2
    lift = np.clip(np.minimum(s-s[0],s[-1]-s)/.132,0,1)
    rail = np.c_[x,over(x,s)+.038*lift,s]
    add('alloy',sweep(rail,np.array(circle(1,10))*[.022,.015]),name='roof rail')
    for foot in (rail[:4],rail[-4:]):
        add('black',sweep(foot-[0,.018,0],circle(.025,8)),name='roof rail')
    x = np.linspace(-.603,.603,29)
    s = 2.868-.17*x*x
    h = over(x,s)
    rows = [np.c_[x,h+dy,s+ds] for dy,ds in [(-.024,-.066),(.007,-.02),(.004,.067),
                                               (-.013,.107),(-.046,.106),(-.072,-.012)]]
    p,t = sheet(np.array(rows))
    add('paint',(p,t[:,::-1]),False,'spoiler')
    add('red light',turn(pad((.316,.023,.019),.45,16,6),at=(0,h[14]-.028,s[14]+.108)),False,'high brake light')


def assemble(cell):
    PARTS.clear()
    k = c.build(cell)
    region = {n:patch(k.p,k.t[k.of==i]) for i,n in enumerate(k.names) if (k.of==i).any()}
    IN = {n:-c.normal(p) for n,(p,t,_) in region.items()}
    for key,tone,name in [('body','paint','skin'),('skirt','black','skirt'),
                          ('gap','hole','gap'),('trim','black','frame')]:
        add(tone,region[key][:2],name=name)
    for key in ('side glass','rear glass','windscreen'):
        pane,wall = sunk(*region[key][:2],IN[key]*.0025)
        add('dark glass' if key=='rear glass' else 'glass',pane,name=key)
        add('black',wall,name='frame')
    arona_front.build(add,region,IN)
    fittings()
    wheels()
    start = len(PARTS)
    import arona_cabin
    arona_cabin.build(add,two,aside,over,badge,region,IN,patch)
    for m,n,(p,t) in PARTS[start:]:
        if n == 'lining':
            continue
        d = c.plain(*p.T)
        if d.max()>-.006:
            print(f'OUT OF THE CAR: {n} ({m}) by {d.max()*1000+6:.0f} mm at {p[d.argmax()].round(3)}')


if __name__ == '__main__':
    assemble(float(sys.argv[2]) if len(sys.argv)>2 else .012)
    out, counts = {'@car':np.array('arona')}, {}
    for i,(m,n,(p,t)) in enumerate(PARTS):
        out[f'{i}|{m}|{n}|p'] = p.astype(np.float32)
        out[f'{i}|{m}|{n}|t'] = t.astype(np.int32)
        counts[n] = counts.get(n,0)+len(t)
    np.savez(sys.argv[1],**out)
    print(sum(counts.values()),'triangles,',len(PARTS),'parts',counts)
