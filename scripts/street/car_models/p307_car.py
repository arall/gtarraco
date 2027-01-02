"""Five-door 307, facelift. Mirrored unseen side; estimated fitting depths."""
import sys
import numpy as np
import p307 as c
import p307_front
import p307_cabin
from parts import circle, lathe, mirror, pad, patch, sheet, sunk, sweep, turn, two, together
from shell import rounded
from trace import Solid

PARTS = []
nose, tail = Solid(c.body, -1.2, -.38), Solid(c.body, 3.6, 2.55)
aside = Solid(lambda s,y,x: c.plain(x,y,s), 1.15, .3)
over = Solid(lambda x,s,y: c.plain(x,y,s), 1.7, .5)


def add(material, part, both=True, name=''):
    p, t = np.asarray(part[0], float), np.asarray(part[1], int)
    if not len(t):
        return
    assert np.isfinite(p).all() and t.min() >= 0 and t.max() < len(p), (material, name)
    PARTS.append((material, name or material, (p,t)))
    if both:
        PARTS.append((material, name or material, mirror((p,t))))


def fan(p):
    return p, np.array([[0,i,i+1] for i in range(1,len(p)-1)])


def badge(place, size=1., high=.005, frame=False, tone='chrome', both=False, name='badge'):
    def put(q,z):
        return place(np.c_[np.asarray(q)*size, np.full(len(q),z)])
    if frame:
        edge = rounded([(-.053,-.056),(.053,-.056),(.091,.056),(-.091,.056)],.017,4)
        add('chrome',two(fan(put(edge,high*.32))),both,name)
        add('gloss',two(fan(put(edge*.86,high*.63))),both,name)
    # Rampant lion: muzzle, forepaws, hind legs and curled tail.
    for line in [ [(-19,34),(-8,40),(6,37),(11,26),(7,13),(17,-3),(9,-18),(-4,-7),(-10,12),(-6,24),(-18,26)],
                  [(-5,17),(-25,29),(-32,27),(-32,21),(-26,22),(-10,6)],
                  [(-7,10),(-24,4),(-30,8),(-34,1),(-26,-4),(-4,2)],
                  [(0,-4),(-15,-14),(-21,-32),(-29,-33),(-30,-40),(-13,-39),(-6,-20),(8,-15)],
                  [(7,-10),(20,-20),(23,-32),(14,-34),(14,-40),(31,-39),(28,-17),(15,-4)],
                  [(12,-6),(28,3),(26,25),(32,21),(35,30),(27,34),(21,29),(22,7),(10,2)]]:
        from shapely.geometry import Polygon
        from shapely.ops import triangulate
        shape = Polygon(line)
        pieces = [fan(put(np.array(t.exterior.coords[:3])*.001,high)) for t in triangulate(shape) if shape.covers(t)]
        add(tone,two(together(*pieces)),both,name)

def plates():
    for y, sign in zip(c.PLATES, (-1,1)):
        def place(q, z):
            h = y + q[:,1]
            s = tail(q[:,0],h)+.008 if sign == 1 else np.full_like(h,c.FRONT_END-.012)
            return np.c_[sign*q[:,0], h, s + sign*z]
        outline = lambda w,h: rounded([(-w,-h),(w,-h),(w,h),(-w,h)],.006,3)
        edge = outline(.265,.060)
        add('black', two(sheet(np.array([place(edge,-.034),place(edge,-.001),place(outline(.257,.052),-.001)]),True)),False,'plate')
        add('plate', two(fan(place(outline(.26,.055),0))),False,'plate')
        add('blue', two(fan(place(outline(.020,.053)-[.237,0],.001))),False,'plate')


def wheels():
    R = c.TYRE
    for axle, track in [(0,.752),(c.BASE,.749)]:
        def wheel(tone, part, name='wheel'):
            add(tone,two(turn(part,at=(track,R,axle))),name=name)
        for name,n in [('wheel',64),('plain wheel',28),('flat wheel',16)]:
            wheel('rubber',lathe([(.194,.085),(.227,.101),(R-.024,.096),(R,.076),(R,-.076),(.194,-.09)],n),name)
            wheel('alloy',lathe([(.20,.085),(.19,.094),(.001,.099)],n),name)
        vent = np.array([[[.102,r,-w],[.102,r,w]] for r,w in [(.112,.006),(.128,.015),(.173,.020),(.182,.014)]])
        wheel('steel dark',together(*(turn(sheet(vent),rx=a) for a in np.arange(15)*2*np.pi/15)))
        bolt = turn(lathe([(.012,.104),(.001,.104)],8),at=(0,.046,0))
        wheel('alloy dark',together(*(turn(bolt,rx=a) for a in np.arange(4)*np.pi/2)))
        badge(lambda q: np.c_[track+.103+q[:,2],R+q[:,1],axle-q[:,0]],.56,tone='gloss',both=True,name='wheel')

def fittings():
    plates()
    for end,y in [(nose,.682),(tail,.897)]:
        def place(q):
            return end.on(np.c_[end.way*q[:,0],y+q[:,1]],-.003-q[:,2])
        badge(place,frame=end is nose)
    for s,y in [(1.36,.867),(2.31,.89)]:
        x = float(aside(s,y))
        add('paint',turn(pad((.039,.035,.163),.52,14,8),rx=-.052,at=(x+.012,y,s)),name='handle')
        add('hole',turn(pad((.012,.041,.128),.75,12,6),at=(x,y-.004,s)),name='sensor')
    add('fluted',turn(pad((.017,.033,.045),.8,10,6),at=(float(aside(.295,.759))+.004,.759,.295)),name='side indicator')
    s = np.linspace(.39,2.23,24)
    y = .548+.018*s
    add('paint',sweep(np.c_[aside(s,y),y,s],circle(.017,8)),name='belt')
    add('black',sweep([(.797,.941,.552),(.872,.959,.581),(.912,.998,.61)],circle(.026,10)),name='mirror foot')
    def housing(q):
        return turn(q,ry=-.28,at=(.927,1.026,.616))
    for tone,size,y,z in [('paint',(.193,.103,.117),.012,0),('black',(.190,.061,.118),-.031,.003),
                          ('black',(.19,.115,.016),0,.052),
                          ('looking glass',(.172,.098,.008),0,.060)]:
        add(tone,housing(turn(pad(size,.59,16,8),at=(0,y,z))),name='mirror')
    for a,b,y,end,name in [(-.055,.36,1.085,tail,'rear wiper'),(-.59,-.018,.945,nose,'wiper'),(.006,.608,.945,nose,'wiper')]:
        x = np.linspace(a,b,14)
        if end is nose:
            s = .265+.15*x*x
            p = np.c_[x,over(x,s)+.009,s]
        else:
            p = end.on(np.c_[x,y+.012*x],-.012)
        add('black',sweep(p,circle(.009,6)),False,name)
    x = np.linspace(-.18,.18,9)
    add('red light',sweep(tail.on(np.c_[x,np.full(len(x),1.407)],-.006),circle(.011,6)),False,'high brake light')
    y = float(over(0,2.58))
    add('black',sweep([(0,y-.008,2.58),(0,y+.033,2.61),(0,y+.23,2.77)],circle(.005,6)),False,'aerial')

def assemble(cell):
    PARTS.clear()
    k = c.build(cell)
    region = {n:patch(k.p,k.t[k.of==i]) for i,n in enumerate(k.names) if (k.of==i).any()}
    inward = {n:-c.normal(p) for n,(p,t,u) in region.items()}
    # The solid already closes the floor and wheel wells. Darken those faces.
    p,t,_ = region['body']
    x,y,s = p[t].mean(1).T
    arch = (x>.57) & (x<.855) & (np.hypot(np.minimum(abs(s),abs(s-c.BASE)),np.maximum(y-c.TYRE,0))<c.ARCH+.004)
    floor = (y<.197) & (x<.83)
    for mask,tone,name in [(arch|floor,'under','skirt'),(~(arch|floor),'paint','skin')]:
        add(tone,patch(p,t[mask])[:2],name=name)
    for key,tone,name in [('gap','hole','gap'),('trim','black','frame'),('skirt','dash','skirt'),('reflector','red light','reflector')]:
        if key in region:
            add(tone,region[key][:2],name=name)
    for key in ('side glass','rear glass','windscreen'):
        pane,wall = sunk(*region[key][:2],inward[key]*.0025)
        add('dark glass' if key=='rear glass' else 'glass',pane,name=key)
        add('black',wall,name='frame')
    p307_front.build(add,region,inward)
    fittings()
    wheels()
    start = len(PARTS)
    p307_cabin.build(add,two,aside,over,badge,region,inward,patch)
    for m,n,(p,t) in PARTS[start:]:
        if n == 'lining':
            continue
        d = c.plain(*p.T)
        if d.max()>-.006:
            print(f'OUT OF THE CAR: {n} ({m}) by {d.max()*1000+6:.0f} mm at {p[d.argmax()].round(3)}')


if __name__ == '__main__':
    assemble(float(sys.argv[2]) if len(sys.argv)>2 else .012)
    out, counts = {'@car':np.array('p307')}, {}
    for i,(m,n,(p,t)) in enumerate(PARTS):
        out[f'{i}|{m}|{n}|p'] = p.astype(np.float32)
        out[f'{i}|{m}|{n}|t'] = t.astype(np.int32)
        counts[n] = counts.get(n,0)+len(t)
    np.savez(sys.argv[1],**out)
    print(sum(counts.values()), 'triangles,',len(PARTS),'parts',counts)
