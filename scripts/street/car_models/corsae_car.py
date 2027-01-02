"""Opel Corsa E five-door. Run corsae_car.py CAR.npz [cell].
After body approval check estimated tracks, mirror reach, handle positions,
plate clearance, spoiler and wiper contact against both calibrated views.
"""
import sys
import numpy as np
from shapely.geometry import Polygon
from shapely.ops import triangulate
import corsae as c
import corsae_front
from parts import circle, lathe, mirror, pad, patch, sheet, sunk, sweep, turn, two, together
from shell import rounded
from trace import Solid

PARTS = []
nose, tail = Solid(c.body,-1,-.28), Solid(c.body,3.4,2.04)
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
            s = c.rear_plate(h) if sign == 1 else c.FRONT_END-.007
            return np.c_[sign*q[:,0],h,np.broadcast_to(s+sign*z,h.shape)]
        def outline(w,h):
            return rounded([(-w,-h),(w,-h),(w,h),(-w,h)],.006,3)
        edge = outline(.265,.060)
        rim = sheet(np.array([place(edge,-.036),place(edge,-.001),place(outline(.257,.052),-.001)]),True)
        add('black',two(rim),False,'plate')
        add('plate',two(fan(place(outline(.260,.055),0))),False,'plate')
        add('blue',two(fan(place(outline(.020,.053)-[.237,0],.001))),False,'plate')


def wheels():
    # Domed covers with eight bevelled oval openings and four wheel bolts.
    for axle,track in [(0,.736),(c.BASE,.730)]:
        def wheel(tone,part,name='wheel'):
            add(tone,two(turn(part,at=(track,c.TYRE,axle))),name=name)
        for name,n in [('wheel',64),('plain wheel',32),('flat wheel',16)]:
            profile = [(c.RIM-.005,.079),(.219,.088),(c.TYRE,.067),(c.TYRE,-.067),(.185,-.085)]
            if name != 'flat wheel':
                profile = [(c.RIM-.005,.079),(.210,.091),(.249,.09),(.274,.081),(c.TYRE,.066),
                           (c.TYRE,-.066),(.272,-.081),(.216,-.089),(.185,-.085)]
            wheel('rubber',lathe(profile,n),name)
            wheel('alloy',lathe([(c.RIM,.079),(c.RIM-.004,.088),(.142,.094),(.07,.100),(.001,.101)],n),name)
        def recess(r,w,h,d,count):
            a,b = np.array(circle(1,20)).T
            def ring(f,x):
                return np.c_[d+x-.085*a*h*f,r+a*h*f,b*w*f]
            edge = sheet(np.array([ring(1.16,.002),ring(1,.005),ring(.78,.001)]),True)
            for tone,part in [('alloy dark',edge),('steel dark',fan(ring(.78,.001)))]:
                wheel(tone,together(*(turn(part,rx=i*2*np.pi/count) for i in range(count))))
        recess(.146,.028,.031,.094,8)
        recess(.054,.013,.016,.101,4)
        badge(lambda q: np.c_[track+.102+q[:,2],c.TYRE+q[:,1],axle-q[:,0]],
              .43,frame=False,tone='gloss',both=True,name='wheel')


GLYPHS = {'C':'24 04 00 20','O':'00 04 24 20 00','R':'00 04 24 22 02 20',
          'S':'24 04 02 22 20 00','A':'00 14 20;02 22'}

def markings():
    strokes = []
    for i,ch in enumerate('CORSA'):
        for path in GLYPHS[ch].split(';'):
            q = [[-.407+.028*i+.010*int(u),.766+.006*int(v)] for u,v in path.split()]
            strokes.append(sweep(tail.on(q,-.003),circle(.0022,5),up=(0,0,1)))
    add('chrome',two(together(*strokes)),False,'letters')
    for end,y,size in [(nose,.611,1.05),(tail,.899,.92)]:
        def place(q):
            return end.on(np.c_[-end.way*q[:,0],y+q[:,1]],-.006-q[:,2])
        badge(place,size)

def fittings():
    plates()
    markings()
    for s,y in [(1.318,.855),(2.169,.899)]:
        x = float(aside(s,y))
        add('hole',turn(pad((.017,.074,.105),.88,16,8),at=(x+.004,y-.012,s)),name='sensor')
        add('paint',turn(pad((.043,.030,.165),.77,16,8),at=(x+.010,y+.006,s)),name='handle')
    add('fluted',turn(pad((.016,.025,.049),.84,14,8),at=(float(aside(.33,.723))+.005,.723,.33)),name='repeater')
    add('black',sweep([(.785,.933,.535),(.838,.936,.549),(.891,.973,.564)],circle(.032,10)),name='mirror foot')
    for tone,size,y,s in [('black',(.188,.110,.116),0,0),('paint',(.174,.052,.110),.033,-.006),
                          ('black',(.182,.108,.019),0,.050),('looking glass',(.163,.088,.01),0,.060)]:
        part = turn(pad(size,.68,16,8),at=(0,y,s))
        add(tone,turn(part,ry=-.27,at=(.923,1.008,.575)),name='mirror')
    for a,b in [(-.594,-.014),(.008,.602)]:
        x = np.linspace(a,b,16)
        s = .208+.18*x*x
        add('black',sweep(np.c_[x,over(x,s)+.009,s],circle(.009,6)),False,'wiper')
    x = np.linspace(-.043,.474,18)
    add('black',sweep(tail.on(np.c_[x,1.083-.28*(x-.21)**2],-.015),circle(.011,7)),False,'rear wiper')
    h = float(over(0,2.236))
    add('black',turn(pad((.056,.045,.104),.72,12,6),at=(0,h,2.236)),False,'aerial')
    add('black',sweep([(0,h,2.236),(0,h+.255,2.424)],circle(.004,6)),False,'aerial')
    x = np.linspace(-.51,.51,25)
    s = 2.604-.14*x*x
    h = over(x,s)
    rows = [np.c_[x,h+dy,s+ds] for dy,ds in [(-.024,-.066),(.007,-.02),(.004,.047),
                                               (-.013,.078),(-.050,.079),(-.072,-.012)]]
    p,t = sheet(np.array(rows))
    add('paint',(p,t[:,::-1]),False,'spoiler')
    add('red light',turn(pad((.259,.032,.019),.45,16,6),at=(0,h[12]-.028,s[12]+.080)),False,'high brake light')


def assemble(cell):
    PARTS.clear()
    k = c.build(cell)
    region = {n:patch(k.p,k.t[k.of==i]) for i,n in enumerate(k.names) if (k.of==i).any()}
    IN = {n:-c.normal(p) for n,(p,t,_) in region.items()}
    p,t,_ = region['body']
    x,y,s = p[t].mean(1).T
    arch = (x>.555) & (np.hypot(np.minimum(abs(s),abs(s-c.BASE)),np.maximum(y-c.TYRE,0))<c.ARCH+.003)
    floor = (y<.206+.054*c.soft(2.66,3.1,s)+.027*c.soft(0,-.68,s)) & (x<.74)
    for mask,tone,name in [(arch|floor,'under','skirt'),(~(arch|floor),'paint','skin')]:
        add(tone,patch(p,t[mask])[:2],name=name)
    add('hole',region['gap'][:2],name='gap')
    add('black',region['trim'][:2],name='frame')
    for key in ('side glass','rear glass','windscreen'):
        pane,wall = sunk(*region[key][:2],IN[key]*.0025)
        add('dark glass' if key=='rear glass' else 'glass',pane,name=key)
        add('black',wall,name='frame')
    corsae_front.build(add,region,IN)
    fittings()
    wheels()
    start = len(PARTS)
    import corsae_cabin
    corsae_cabin.build(add,two,aside,over,badge,region,IN,patch)
    for m,n,(p,t) in PARTS[start:]:
        if n == 'lining':
            continue
        d = c.plain(*p.T)
        if d.max()>-.006:
            print(f'OUT OF THE CAR: {n} ({m}) by {d.max()*1000+6:.0f} mm at {p[d.argmax()].round(3)}')


if __name__ == '__main__':
    assemble(float(sys.argv[2]) if len(sys.argv)>2 else .012)
    out, counts = {'@car':np.array('corsae')}, {}
    for i,(m,n,(p,t)) in enumerate(PARTS):
        out[f'{i}|{m}|{n}|p'] = p.astype(np.float32)
        out[f'{i}|{m}|{n}|t'] = t.astype(np.int32)
        counts[n] = counts.get(n,0)+len(t)
    np.savez(sys.argv[1],**out)
    print(sum(counts.values()),'triangles,',len(PARTS),'parts',counts)
