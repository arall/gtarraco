"""Clio III five-door. Mirror stalk, wheel offset and hidden depths estimated."""
import sys
import numpy as np
import clio3 as c
import clio3_front
from parts import circle, lathe, mirror, pad, patch, sheet, sunk, sweep, turn, two, together
from shell import rounded
from trace import Solid

PARTS = []
nose, tail = Solid(c.body,-1,-.25), Solid(c.body,3.4,2.04)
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
    diamond = np.array([[0,.067],[-.052,0],[0,-.067],[.052,0]])
    def ring(scale,z):
        return place(np.c_[diamond*scale,np.full(4,z)]*size)
    if frame:
        add('black',two(fan(ring(1.05,0))),both,name)
    rows = [ring(1,-.011),ring(1,.002),ring(.79,high+.004),ring(.53,.002),ring(.53,-.002)]
    add(tone,two(sheet(np.array(rows),True)),both,name)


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
    # Eight broad spokes over a dark barrel.
    r = c.RIM
    for axle,track in [(0,.736),(c.BASE,.735)]:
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
                                for x,y,w in [(.090,.052,.020),(.098,.114,.030),
                                              (.093,r-.014,.037)]]),True)
        wheel('alloy',together(*(turn(spoke,rx=(i+.5)*np.pi/4) for i in range(8))))
        badge(lambda q: np.c_[track+.098+q[:,2],c.TYRE+q[:,1],axle-q[:,0]],
              .38,both=True,name='wheel')


def fittings():
    plates()
    for end,y,size in [(nose,.674,1.),(tail,.884,.79)]:
        def place(q):
            return end.on(np.c_[-end.way*q[:,0],y+q[:,1]],-.009-q[:,2])
        badge(place,size)
    for s,y in [(1.235,.837),(2.075,.855)]:
        x = float(aside(s,y))
        add('steel dark',turn(pad((.017,.080,.119),.95,16,8),at=(x,y,s)),name='sensor')
        add('alloy',turn(pad((.050,.029,.174),.71,16,8),at=(x+.013,y,s)),name='handle')
    for a,b in [(.464,1.365),(1.375,2.015)]:
        s = np.linspace(a,b,19)
        h = .492+.044*s
        rows = [np.c_[aside(s,h+dy)+dx,h+dy,s] for dx,dy in
                [(-.004,-.022),(.009,-.022),(.015,-.014),(.015,.014),(.009,.022),(-.004,.022)]]
        add('black',two(sheet(np.array(rows))),name='moulding')
    x = np.linspace(.406,.729,22)
    rows = [tail.on(np.c_[x,np.full_like(x,.565+dy)],d) for dy,d in
            [(-.03,.004),(-.029,-.009),(0,-.015),(.029,-.009),(.03,.004)]]
    add('black',two(sheet(np.array(rows))),name='bumper')
    add('black',sweep([(.724,.955,.432),(.802,.972,.454),(.872,.988,.476)],
                      circle(.035,10)),name='mirror foot')
    for tone,size,y,s in [('black',(.204,.116,.128),0,0),('paint',(.208,.111,.129),.006,-.005),
                          ('black',(.194,.113,.021),0,.053),('looking glass',(.172,.094,.011),0,.065)]:
        part = turn(pad(size,.71,16,8),at=(0,y,s))
        add(tone,turn(part,ry=-.25,at=(.889,.997,.491)),name='mirror')
    add('fluted',turn(pad((.014,.019,.055),.72,14,6),
                      at=(float(aside(.295,.812))+.004,.812,.295)),name='side indicator')
    for a,b in [(-.594,-.014),(.008,.602)]:
        x = np.linspace(a,b,16)
        s = .181+.18*x*x
        add('black',sweep(np.c_[x,over(x,s)+.009,s],circle(.009,6)),False,'wiper')
    x = np.linspace(-.043,.44,18)
    add('black',sweep(tail.on(np.c_[x,1.064-.28*(x-.21)**2],-.015),circle(.011,7)),False,'rear wiper')
    h = float(over(0,2.364))
    add('black',turn(pad((.043,.038,.081),.72,12,6),at=(0,h,2.364)),False,'aerial')
    add('black',sweep([(0,h,2.364),(0,h+.212,2.68)],circle(.004,6)),False,'aerial')
    x = np.linspace(-.54,.54,25)
    s = 2.758-.14*x*x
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
    clio3_front.build(add,region,IN)
    fittings()
    wheels()
    start = len(PARTS)
    import clio3_cabin
    clio3_cabin.build(add,two,aside,over,badge,region,IN,patch)
    for m,n,(p,t) in PARTS[start:]:
        if n == 'lining':
            continue
        d = c.plain(*p.T)
        if d.max()>-.006:
            print(f'OUT OF THE CAR: {n} ({m}) by {d.max()*1000+6:.0f} mm at {p[d.argmax()].round(3)}')


if __name__ == '__main__':
    assemble(float(sys.argv[2]) if len(sys.argv)>2 else .012)
    out, counts = {'@car':np.array('clio3')}, {}
    for i,(m,n,(p,t)) in enumerate(PARTS):
        out[f'{i}|{m}|{n}|p'] = p.astype(np.float32)
        out[f'{i}|{m}|{n}|t'] = t.astype(np.int32)
        counts[n] = counts.get(n,0)+len(t)
    np.savez(sys.argv[1],**out)
    print(sum(counts.values()),'triangles,',len(PARTS),'parts',counts)
