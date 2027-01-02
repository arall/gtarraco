"""SEAT Leon 1P. Run leon2_car.py CAR.npz [cell].
Mirror depth, tyre profile, vent depth and hidden hardware estimated.
"""
import sys
import numpy as np
from shapely.geometry import Polygon
from shapely.ops import triangulate
import leon2 as c
import leon2_front
from parts import circle, lathe, mirror, pad, patch, sheet, sunk, sweep, turn, two, together
from shell import rounded
from trace import Solid

PARTS = []
nose, tail = Solid(c.body,-1,-.28), Solid(c.body,3.54,2.04)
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
    # The two halves of the S are related by a half-turn.
    upper = np.array([(-50,16),(-48,40),(-40,46),(40,46),(48,42),(50,25),
                      (-17,25),(50,4),(50,-14)])*.001
    def put(q,z):
        return place(np.c_[q,np.full(len(q),z)]*size)
    if frame:
        edge = rounded([(-.054,.050),(.054,.050),(.054,-.050),(-.054,-.050)],.009,3)
        add('gloss',two(fan(put(edge,0))),both,name)
        add('gloss',two(sheet(np.array([put(edge,-.014),put(edge,0)]),True)),both,name)
    # Earlier SEAT emblem has two extra diagonal ribs.
    upper[-1,1] = -.003
    rib = np.array([(-50,15),(50,-13),(50,-7),(-50,21)])*.001
    upper[0,1] = .025
    for outline in (upper,-upper,rib,-rib):
        poly = Polygon(outline)
        faces = [fan(put(np.array(t.exterior.coords)[:3],high)) for t in triangulate(poly) if poly.covers(t)]
        sides = sheet(np.array([put(outline,-.001),put(outline,high)]),True)
        add(tone,two(together(sides,*faces)),both,name)

def plates():
    for y,sign in zip(c.PLATES,(-1,1)):
        def place(q,z):
            h = y+q[:,1]
            s = c.rear_plate(h) if sign == 1 else c.FRONT_END-.009+.12*q[:,1]
            return np.c_[sign*q[:,0],h,s+sign*z]
        def outline(w,h):
            return rounded([(-w,-h),(w,-h),(w,h),(-w,h)],.006,3)
        edge = outline(.265,.060)
        rim = sheet(np.array([place(edge,-.036),place(edge,-.001),place(outline(.257,.052),-.001)]),True)
        add('black',two(rim),False,'plate')
        add('plate',two(fan(place(outline(.260,.055),0))),False,'plate')
        add('blue',two(fan(place(outline(.020,.053)-[.237,0],.001))),False,'plate')


def wheels():
    for axle,track in [(0,.762),(c.BASE,.752)]:
        def wheel(tone,part,name='wheel'):
            add(tone,two(turn(part,at=(track,c.TYRE,axle))),name=name)
        for name,n in [('wheel',64),('plain wheel',32),('flat wheel',12)]:
            tyre = [(c.RIM,.088),(.252,.099),(.286,.091),(c.TYRE,.073),
                    (c.TYRE,-.073),(.286,-.091),(c.RIM,-.088)]
            wheel('rubber',lathe(tyre,n),name)
            wheel('alloy',lathe([(c.RIM,.088),(.198,.095),(.188,.095),(.184,.064)],n),name)
            wheel('steel dark' if name=='wheel' else 'alloy',lathe([(.185,.064),(.001,.064)],n),name)
        # Ten tapered spokes with a raised centre ridge.
        spoke = sheet(np.array([[[.075,r,-w],[.093,r,-w],[.099,r,0],
                                 [.093,r,w],[.075,r,w]] for r,w in [(.044,.014),(.188,.024)]]))
        wheel('alloy',together(*(turn(spoke,rx=i*np.pi/5) for i in range(10))))
        wheel('alloy',lathe([(.067,.064),(.058,.1),(.001,.1)],32))
        for i in range(5):
            bolt = turn(pad((.006,.018,.018),.95,8,4),at=(.1,.045,0))
            wheel('steel dark',turn(bolt,rx=i*2*np.pi/5))
        badge(lambda q: np.c_[track+.102+q[:,2],c.TYRE+q[:,1],axle-q[:,0]],
              .46,frame=False,tone='gloss',both=True,name='wheel')

GLYPHS = {'L':'04 00 20','E':'24 04 00 20;02 22',
          'O':'00 04 24 20 00','N':'00 04 20 24'}

def markings():
    strokes = []
    for i,ch in enumerate('LEON'):
        for path in GLYPHS[ch].split(';'):
            q = [[.085*(i-1.5)+.016*(int(u)-1),.75+.007*int(v)] for u,v in path.split()]
            strokes.append(sweep(tail.on(q,-.003),circle(.0026,5),up=(0,0,1)))
    add('chrome',two(together(*strokes)),False,'letters')
    for end,y,size in [(nose,.645,.96),(tail,.915,1.07)]:
        def place(q):
            return end.on(np.c_[-end.way*q[:,0],y+q[:,1]],-.004-q[:,2])
        badge(place,size)

def fittings():
    plates()
    markings()
    for s,y in [(1.305,.827)]:
        x = float(aside(s,y))
        add('hole',turn(pad((.027,.049,.105),.88,16,8),at=(x+.004,y-.009,s)),name='sensor')
        add('paint',turn(pad((.052,.032,.152),.71,16,8),at=(x+.018,y+.006,s)),name='handle')
    for tone,size,s in [('hole',(.026,.144,.078),2.346),('black',(.042,.116,.032),2.321)]:
        add(tone,turn(pad(size,.8,16,8),rx=-.22,at=(float(aside(s,1.089))+.006,1.089,s)),name='handle')
    add('fluted',turn(pad((.014,.027,.068),.88,16,8),at=(float(aside(.29,.737))+.004,.737,.29)),name='side indicator')
    add('black',sweep([(.781,.924,.518),(.846,.931,.541),(.909,.961,.574)],circle(.032,10)),name='mirror foot')
    for tone,size,y,s in [('black',(.191,.12,.12),0,0),('paint',(.188,.091,.115),.022,-.009),
                          ('black',(.182,.108,.019),0,.050),('looking glass',(.163,.088,.01),0,.060)]:
        part = turn(pad(size,.68,16,8),at=(0,y,s))
        add(tone,turn(part,ry=-.27,at=(.908,.996,.587)),name='mirror')
    for a,b in [(-.594,-.014),(.008,.602)]:
        x = np.linspace(a,b,16)
        s = .27+.18*x*x
        add('black',sweep(np.c_[x,over(x,s)+.009,s],circle(.009,6)),False,'wiper')
    x = np.linspace(-.043,.474,18)
    add('black',sweep(tail.on(np.c_[x,1.071-.18*(x-.21)**2],-.015),circle(.011,7)),False,'rear wiper')
    h = float(over(0,2.28))
    add('black',turn(pad((.056,.045,.104),.72,12,6),at=(0,h,2.28)),False,'aerial')
    add('black',sweep([(0,h,2.28),(0,h+.247,2.46)],circle(.004,6)),False,'aerial')
    x = np.linspace(-.51,.51,25)
    s = 2.705-.14*x*x
    h = over(x,s)
    rows = [np.c_[x,h+dy,s+ds] for dy,ds in [(-.024,-.066),(.007,-.02),(.004,.047),
                                               (-.013,.078),(-.050,.079),(-.072,-.012)]]
    p,t = sheet(np.array(rows))
    add('paint',(p,t[:,::-1]),False,'spoiler')
    add('red light',turn(pad((.357,.026,.019),.45,16,6),at=(0,h[12]-.028,s[12]+.080)),False,'high brake light')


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
    leon2_front.build(add,region,IN)
    fittings()
    wheels()
    start = len(PARTS)
    import leon2_cabin
    leon2_cabin.build(add,two,aside,over,badge,region,IN,patch)
    for m,n,(p,t) in PARTS[start:]:
        if n == 'lining':
            continue
        d = c.plain(*p.T)
        if d.max()>-.006:
            print(f'OUT OF THE CAR: {n} ({m}) by {d.max()*1000+6:.0f} mm at {p[d.argmax()].round(3)}')


if __name__ == '__main__':
    assemble(float(sys.argv[2]) if len(sys.argv)>2 else .012)
    out, counts = {'@car':np.array('leon2')}, {}
    for i,(m,n,(p,t)) in enumerate(PARTS):
        out[f'{i}|{m}|{n}|p'] = p.astype(np.float32)
        out[f'{i}|{m}|{n}|t'] = t.astype(np.int32)
        counts[n] = counts.get(n,0)+len(t)
    np.savez(sys.argv[1],**out)
    print(sum(counts.values()),'triangles,',len(PARTS),'parts',counts)
