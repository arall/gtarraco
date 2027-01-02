"""Peugeot 207 three-door. Run p207_car.py CAR.npz [cell].
Mirror depth, tyre profile and hidden hardware estimated.
"""
import sys
import numpy as np
from shapely.geometry import Polygon
from shapely.ops import triangulate
import p207 as c
import p207_front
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
            end = tail if sign == 1 else nose
            s = end(0,h)+sign*.009 if sign == 1 else np.full_like(h,c.FRONT_END-.016)
            return np.c_[sign*q[:,0],h,s+sign*z]
        def outline(w,h):
            return rounded([(-w,-h),(w,-h),(w,h),(-w,h)],.006,3)
        edge = outline(.265,.060)
        rim = sheet(np.array([place(edge,-.036),place(edge,-.001),place(outline(.257,.052),-.001)]),True)
        add('black',two(rim),False,'plate')
        add('plate',two(fan(place(outline(.260,.055),0))),False,'plate')
        add('blue',two(fan(place(outline(.020,.053)-[.237,0],.001))),False,'plate')


def wheels():
    # Five broad spokes around a four-bolt centre.
    for axle,track in [(0,.738),(c.BASE,.733)]:
        def wheel(tone,part,name='wheel'):
            add(tone,two(turn(part,at=(track,c.TYRE,axle))),name=name)
        for name,n in [('wheel',64),('plain wheel',32),('flat wheel',16)]:
            profile = [(.184,.079),(.219,.088),(c.TYRE,.067),(c.TYRE,-.067),(.185,-.085)]
            if name != 'flat wheel':
                profile = [(.184,.079),(.210,.091),(.249,.09),(.274,.081),(c.TYRE,.066),
                           (c.TYRE,-.066),(.272,-.081),(.216,-.089),(.185,-.085)]
            wheel('rubber',lathe(profile,n),name)
            wheel('alloy',lathe([(.205,.079),(.197,.088),(.142,.094),(.07,.100),(.001,.101)],n),name)
        def recess(r,w,h,d,count):
            if count == 5:
                a,b = rounded([(-1,-.27),(.72,-1),(1,-.85),(1,.85),(.72,1),(-1,.27)],.23,4).T
            else:
                a,b = np.array(circle(1,20)).T
            def ring(f,x):
                return np.c_[d+x-.085*a*h*f,r+a*h*f,b*w*f]
            edge = sheet(np.array([ring(1.16,.002),ring(1,.005),ring(.78,.001)]),True)
            for tone,part in [('alloy dark',edge),('steel dark',fan(ring(.78,.001)))]:
                wheel(tone,together(*(turn(part,rx=i*2*np.pi/count) for i in range(count))))
        recess(.132,.067,.046,.096,5)
        recess(.054,.013,.016,.101,4)
        badge(lambda q: np.c_[track+.102+q[:,2],c.TYRE+q[:,1],axle-q[:,0]],
              .51,frame=False,tone='gloss',both=True,name='wheel')


GLYPHS = {'P':'00 04 24 22 02','E':'24 04 00 20;02 22','U':'04 00 20 24',
          'G':'24 04 00 20 22 12','O':'00 04 24 20 00','T':'04 24;14 10',
          '2':'04 24 23 01 00 20','0':'01 03 14 23 21 10 01','7':'04 24 10'}


def markings():
    strokes = []
    for text,x0,y,step in [('PEUGEOT',-.508,c.PLATES[1]-.056,.027),('207',.398,c.PLATES[1]-.056,.037)]:
        for i,ch in enumerate(text):
            for path in GLYPHS[ch].split(';'):
                q = [[x0+step*(i+.34*int(u)),y+.006*int(v)] for u,v in path.split()]
                strokes.append(sweep(tail.on(q,-.003),circle(.0026,5),up=(0,0,1)))
    add('chrome',two(together(*strokes)),False,'letters')
    for end,y,size in [(nose,.751,1.15),(tail,c.PLATES[1]+.196,.93)]:
        def place(q):
            return end.on(np.c_[-end.way*q[:,0],y+q[:,1]*(.55 if end is nose else 1)],-.004-q[:,2])
        badge(place,size,frame=end is nose)
    x = np.linspace(-.30,.30,19)
    p,t = sweep(tail.on(np.c_[x,c.PLATES[1]+.112-.08*x*x],-.008),np.array(circle(1,10))*[.037,.024])
    add('paint',(p,t[:,::-1]),False,'handle')


def fittings():
    plates()
    markings()
    for s,y in [(1.482,.868)]:
        x = float(aside(s,y))
        add('hole',turn(pad((.017,.077,.117),.88,16,8),at=(x+.004,y-.012,s)),name='sensor')
        add('paint',turn(pad((.046,.037,.207),.77,16,8),at=(x+.010,y+.006,s)),name='handle')
    # Left-hand body-colour filler above the rear arch.
    def cap(r,d):
        y,s = (np.array(circle(r,36))+[.918,2.334]).T
        return np.c_[-aside(s,y)-d,y,s]
    add('hole',two(fan(cap(.083,.005))),False,'sensor')
    add('paint',two(fan(cap(.078,.009))),False,'sensor')
    add('black',sweep([(.754,.882,.546),(.855,.89,.562),(.901,.963,.588)],circle(.038,10)),name='mirror foot')
    add('fluted',turn(pad((.026,.024,.064),.84,14,8),at=(.866,.891,.561)),name='repeater')
    for tone,size,y,s in [('black',(.188,.110,.116),0,0),('paint',(.184,.085,.122),.028,-.006),
                          ('black',(.182,.108,.019),0,.050),('looking glass',(.163,.088,.01),0,.060)]:
        part = turn(pad(size,.68,16,8),at=(0,y,s))
        add(tone,turn(part,ry=-.27,at=(.923,.998,.59)),name='mirror')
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
    k.region('trim',lambda p: np.maximum.reduce([abs(p[:,1]-.509-.043*p[:,2])-.026,
                                                 .392-p[:,2],p[:,2]-2.129,.74-p[:,0]]))
    k.region('trim',lambda p: np.maximum.reduce([abs(p[:,1]-.478)-.083,
                                                 2.956-p[:,2],p[:,0]-.763]))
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
    p207_front.build(add,region,IN)
    fittings()
    wheels()
    start = len(PARTS)
    import p207_cabin
    p207_cabin.build(add,two,aside,over,badge,region,IN,patch)
    for m,n,(p,t) in PARTS[start:]:
        if n == 'lining':
            continue
        d = c.plain(*p.T)
        if d.max()>-.006:
            print(f'OUT OF THE CAR: {n} ({m}) by {d.max()*1000+6:.0f} mm at {p[d.argmax()].round(3)}')


if __name__ == '__main__':
    assemble(float(sys.argv[2]) if len(sys.argv)>2 else .012)
    out, counts = {'@car':np.array('p207')}, {}
    for i,(m,n,(p,t)) in enumerate(PARTS):
        out[f'{i}|{m}|{n}|p'] = p.astype(np.float32)
        out[f'{i}|{m}|{n}|t'] = t.astype(np.int32)
        counts[n] = counts.get(n,0)+len(t)
    np.savez(sys.argv[1],**out)
    print(sum(counts.values()),'triangles,',len(PARTS),'parts',counts)
