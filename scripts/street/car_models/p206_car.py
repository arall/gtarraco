"""Peugeot 206 XT five-door. Run p206_car.py CAR.npz [cell].
Mirror depth, tyre profile, vent depth and hidden hardware estimated.
"""
import sys
import numpy as np
from shapely.geometry import Polygon
from shapely.ops import triangulate
import p206 as c
import p206_front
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
    # Simplified silhouette of the rampant lion on the hatch, facing left.
    lion = np.array([(-17,39),(-6,43),(6,49),(15,45),(14,34),(8,20),(9,6),
                     (18,8),(24,32),(35,43),(39,37),(32,27),(31,34),(28,29),
                     (24,5),(18,-2),(10,-3),(15,-14),(25,-21),(23,-44),
                     (8,-44),(10,-37),(16,-36),(15,-27),(0,-19),(-9,-26),
                     (-20,-44),(-36,-44),(-34,-36),(-25,-35),(-16,-16),
                     (-7,-9),(-4,2),(-16,1),(-27,-8),(-32,-2),(-22,10),
                     (-6,13),(-24,22),(-32,19),(-34,27),(-24,31),(-7,22),
                     (0,27),(-13,28),(-16,32),(-7,34),(-16,35)])*.001
    def put(q,z):
        return place(np.c_[q,np.full(len(q),z)]*size)
    if frame:
        edge = rounded([(-.070,.059),(.070,.059),(.054,-.056),(.038,-.065),
                        (-.038,-.065),(-.054,-.056)],.01,3)
        add('gloss',two(fan(put(edge,0))),both,name)
        add(tone,two(sheet(np.array([put(edge,-.012),put(edge,.002),put(edge*.92,.002)]),True)),both,name)
    poly = Polygon(lion)
    faces = [fan(put(np.array(t.exterior.coords)[:3],high)) for t in triangulate(poly) if poly.covers(t)]
    sides = sheet(np.array([put(lion,-.001),put(lion,high)]),True)
    add(tone,two(together(sides,*faces)),both,name)


def plates():
    for y,sign in zip(c.PLATES,(-1,1)):
        def place(q,z):
            h = y+q[:,1]
            s = c.rear_plate(h) if sign == 1 else -.781-.28*q[:,1]
            return np.c_[sign*q[:,0],h,s+sign*z]
        def outline(w,h):
            return rounded([(-w,-h),(w,-h),(w,h),(-w,h)],.006,3)
        edge = outline(.265,.060)
        rim = sheet(np.array([place(edge,-.036),place(edge,-.001),place(outline(.257,.052),-.001)]),True)
        add('black',two(rim),False,'plate')
        add('plate',two(fan(place(outline(.260,.055),0))),False,'plate')
        add('blue',two(fan(place(outline(.020,.053)-[.237,0],.001))),False,'plate')


def wheels():
    # Domed covers with eight bevelled oval openings and four wheel bolts.
    for axle,track in [(0,.712),(c.BASE,.704)]:
        def wheel(tone,part,name='wheel'):
            add(tone,two(turn(part,at=(track,c.TYRE,axle))),name=name)
        for name,n in [('wheel',64),('plain wheel',32),('flat wheel',16)]:
            profile = [(.184,.079),(.219,.088),(c.TYRE,.067),(c.TYRE,-.067),(.185,-.085)]
            if name != 'flat wheel':
                profile = [(.184,.079),(.210,.091),(.249,.09),(.274,.081),(c.TYRE,.066),
                           (c.TYRE,-.066),(.272,-.081),(.216,-.089),(.185,-.085)]
            wheel('rubber',lathe(profile,n),name)
            wheel('alloy',lathe([(.19,.079),(.186,.088),(.142,.094),(.07,.100),(.001,.101)],n),name)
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
              .51,frame=False,tone='gloss',both=True,name='wheel')


GLYPHS = {'P':'00 04 24 22 02','E':'24 04 00 20;02 22','U':'04 00 20 24',
          'G':'24 04 00 20 22 12','O':'00 04 24 20 00','T':'04 24;14 10',
          '2':'04 24 23 01 00 20','0':'01 03 14 23 21 10 01','6':'24 14 03 01 10 21 22 02'}


def markings():
    strokes = []
    for text,x0,y,step in [('PEUGEOT',-.565,.749,.026),('206',.423,.729,.037)]:
        for i,ch in enumerate(text):
            for path in GLYPHS[ch].split(';'):
                q = [[x0+step*(i+.34*int(u)),y+.006*int(v)] for u,v in path.split()]
                strokes.append(sweep(tail.on(q,-.003),circle(.0026,5),up=(0,0,1)))
    add('chrome',two(together(*strokes)),False,'letters')
    for end,y,size in [(nose,.632,1.09),(tail,.952,.96)]:
        def place(q):
            return end.on(np.c_[-end.way*q[:,0],y+q[:,1]],-.004-q[:,2])
        badge(place,size,frame=end is nose)
    x = np.linspace(-.30,.30,19)
    p,t = sweep(tail.on(np.c_[x,.898-.12*x*x],-.008),np.array(circle(1,10))*[.023,.017])
    add('paint',(p,t[:,::-1]),False,'handle')


def fittings():
    plates()
    markings()
    for s,y in [(1.243,.799),(2.083,.834)]:
        x = float(aside(s,y))
        add('hole',turn(pad((.017,.077,.117),.88,16,8),at=(x+.004,y-.012,s)),name='sensor')
        add('paint',turn(pad((.046,.046,.120),.77,16,8),at=(x+.010,y+.006,s)),name='handle')
    add('fluted',turn(pad((.026,.033,.058),.84,14,8),at=(float(aside(.27,.65))+.005,.65,.27)),name='repeater')
    # Right-hand fuel filler follows the sloping rear quarter.
    def cap(r,d):
        y,s = (np.array(circle(r,36))+[.917,2.396]).T
        return np.c_[aside(s,y)+d,y,s]
    add('hole',two(fan(cap(.083,.005))),False,'sensor')
    add('alloy',two(fan(cap(.078,.009))),False,'sensor')
    add('steel',two(fan(cap(.049,.012))),False,'sensor')
    add('gloss',together(*(turn(pad((.007,.011,.011),1,8,4),at=p) for p in cap(.066,.013)[::4])),False,'sensor')
    add('black',sweep([(.735,.92,.557),(.811,.920,.562),(.871,.942,.588)],circle(.032,10)),name='mirror foot')
    for tone,size,y,s in [('black',(.188,.110,.116),0,0),('paint',(.174,.052,.110),.033,-.006),
                          ('black',(.182,.108,.019),0,.050),('looking glass',(.163,.088,.01),0,.060)]:
        part = turn(pad(size,.68,16,8),at=(0,y,s))
        add(tone,turn(part,ry=-.27,at=(.897,.972,.59)),name='mirror')
    # Pair of longitudinal louvres on the right of the bonnet only.
    for x in (.372,.499):
        contour = rounded([(-.049,-.108),(.049,-.108),(.049,.108),(-.049,.108)],.032,5)
        u,s = (contour+[x,.012]).T
        add('hole',two(fan(np.c_[u,over(u,s)+.004,s])),False,'grille bars')
        for u in np.linspace(x-.032,x+.032,5):
            z = np.linspace(-.077,.101,8)
            add('dash',sweep(np.c_[z*0+u,over(u,z)+.006,z],circle(.002,5)),False,'grille bars')
    for a,b in [(-.594,-.014),(.008,.602)]:
        x = np.linspace(a,b,16)
        s = .208+.18*x*x
        add('black',sweep(np.c_[x,over(x,s)+.009,s],circle(.009,6)),False,'wiper')
    x = np.linspace(-.043,.474,18)
    add('black',sweep(tail.on(np.c_[x,1.074-.28*(x-.21)**2],-.015),circle(.011,7)),False,'rear wiper')
    h = float(over(0,2.12))
    add('black',turn(pad((.056,.045,.104),.72,12,6),at=(0,h,2.12)),False,'aerial')
    add('black',sweep([(0,h,2.12),(0,h+.289,2.32)],circle(.004,6)),False,'aerial')
    x = np.linspace(-.51,.51,25)
    s = 2.463-.14*x*x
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
    floor = (y<.206+.069*c.soft(2.57,3.,s)+.042*c.soft(.08,-.6,s)) & (x<.74)
    for mask,tone,name in [(arch|floor,'under','skirt'),(~(arch|floor),'paint','skin')]:
        add(tone,patch(p,t[mask])[:2],name=name)
    add('hole',region['gap'][:2],name='gap')
    add('black',region['trim'][:2],name='frame')
    for key in ('side glass','rear glass','windscreen'):
        pane,wall = sunk(*region[key][:2],IN[key]*.0025)
        add('dark glass' if key=='rear glass' else 'glass',pane,name=key)
        add('black',wall,name='frame')
    p206_front.build(add,region,IN)
    fittings()
    wheels()
    start = len(PARTS)
    import p206_cabin
    p206_cabin.build(add,two,aside,over,badge,region,IN,patch)
    for m,n,(p,t) in PARTS[start:]:
        if n == 'lining':
            continue
        d = c.plain(*p.T)
        if d.max()>-.006:
            print(f'OUT OF THE CAR: {n} ({m}) by {d.max()*1000+6:.0f} mm at {p[d.argmax()].round(3)}')


if __name__ == '__main__':
    assemble(float(sys.argv[2]) if len(sys.argv)>2 else .012)
    out, counts = {'@car':np.array('p206')}, {}
    for i,(m,n,(p,t)) in enumerate(PARTS):
        out[f'{i}|{m}|{n}|p'] = p.astype(np.float32)
        out[f'{i}|{m}|{n}|t'] = t.astype(np.int32)
        counts[n] = counts.get(n,0)+len(t)
    np.savez(sys.argv[1],**out)
    print(sum(counts.values()),'triangles,',len(PARTS),'parts',counts)
