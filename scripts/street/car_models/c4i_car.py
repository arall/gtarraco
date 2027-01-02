"""C4 coupé exterior. Hidden depths and unlit lamp functions estimated."""
import sys
import numpy as np
import c4i as c
import c4i_front
from parts import circle, lathe, mirror, pad, patch, sheet, sunk, sweep, turn, two, together
from shell import rounded
from trace import Solid

PARTS = []
nose, tail = Solid(c.body,-1,-.25), Solid(c.body,3.7,2.04)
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
    # Paired folded chevrons; the steering wheel mark is 48 mm wide.
    for y in (.031,-.004):
        rows = []
        for x in (-.067,0,.067):
            top = y-.53*abs(x)
            rows.append(place(np.array([[x,top,0],[x,top-.008,high],
                                        [x,top-.016,0]])*size))
        add(tone,two(sheet(np.array(rows))),both,name)


def plates():
    for y,sign in zip(c.PLATES,(-1,1)):
        def place(q,z):
            h = y+q[:,1]
            s = float(tail(0,y))+.012 if sign == 1 else float(nose(0,y))-.006
            return np.c_[sign*q[:,0],h,np.broadcast_to(s+sign*z,h.shape)]
        def outline(w,h):
            return rounded([(-w,-h),(w,-h),(w,h),(-w,h)],.006,3)
        edge = outline(.265,.060)
        rim = sheet(np.array([place(edge,-.055),place(edge,-.001),place(outline(.257,.052),-.001)]),True)
        add('black',two(rim),False,'plate')
        add('plate',two(fan(place(outline(.260,.055),0))),False,'plate')
        add('blue',two(fan(place(outline(.020,.053)-[.237,0],.001))),False,'plate')


def wheels():
    # Twelve broad tapered blades around a covered hub.
    r = c.RIM
    for axle,track in [(0,.753),(c.BASE,.751)]:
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
                                for x,y,w in [(.095,.058,.017),(.098,.114,.024),
                                              (.093,r-.014,.027)]]),True)
        wheel('alloy',together(*(turn(spoke,rx=(i+.5)*np.pi/6) for i in range(12))))
        badge(lambda q: np.c_[track+.098+q[:,2],c.TYRE+q[:,1],axle-q[:,0]],
              .38,both=True,name='wheel')


def fittings():
    plates()
    badge(lambda q: tail.on(np.c_[q[:,0],.817+q[:,1]],-.008-q[:,2]),1.08)
    add('black',turn(pad((.126,.051,.024),.6,12,6),at=(0,.717,float(tail(0,.717)))),False,'handle')
    for s,y in [(1.712,.866)]:
        x = float(aside(s,y))
        add('hole',turn(pad((.019,.073,.147),.95,16,8),at=(x+.003,y,s)),name='sensor')
        add('paint',turn(pad((.051,.037,.151),.71,16,8),rx=-.09,at=(x+.012,y,s)),name='handle')
    add('black',sweep([(.813,.951,.895),(.912,.968,.895),(.957,1.037,.904)],
                      circle(.035,10)),name='mirror foot')
    for tone,size,y,s in [('black',(.204,.116,.128),0,0),('paint',(.208,.080,.129),.026,-.005),
                          ('black',(.194,.113,.021),0,.053),('looking glass',(.172,.094,.011),0,.065)]:
        part = turn(pad(size,.71,16,8),at=(0,y,s))
        add(tone,turn(part,ry=-.25,at=(.978,1.065,.91)),name='mirror')
    add('fluted',turn(pad((.019,.022,.063),.72,14,6),
                      at=(.935,.970,.896)),name='side indicator')
    for a,b in [(-.594,-.014),(.008,.602)]:
        x = np.linspace(a,b,16)
        s = .298+.18*x*x
        add('black',sweep(np.c_[x,over(x,s)+.009,s],circle(.009,6)),False,'wiper')
    x = np.linspace(-.043,.44,18)
    add('black',sweep(tail.on(np.c_[x,1.083-.28*(x-.21)**2],-.015),circle(.011,7)),False,'rear wiper')
    h = float(over(0,2.393))
    add('black',turn(pad((.043,.038,.081),.72,12,6),at=(0,h,2.393)),False,'aerial')
    add('black',sweep([(0,h,2.393),(0,h+.212,2.709)],circle(.004,6)),False,'aerial')
    add('red light',turn(pad((.302,.023,.026),.45,16,6),
                         at=(0,1.174,float(tail(0,1.174)))),False,'high brake light')


def assemble(cell):
    PARTS.clear()
    k = c.build(cell)
    region = {n:patch(k.p,k.t[k.of==i]) for i,n in enumerate(k.names) if (k.of==i).any()}
    IN = {n:-c.normal(p) for n,(p,t,_) in region.items()}
    p,t,_ = region['body']
    x,y,s = p[t].mean(1).T
    arch = (x>.555) & (np.hypot(np.minimum(abs(s),abs(s-c.BASE)),np.maximum(y-c.TYRE,0))<c.ARCH+.003)
    floor = (y<.205+.065*np.clip((s-c.BASE)/.6,0,1)) & (x<.74)
    for mask,tone,name in [(arch|floor,'under','skirt'),(~(arch|floor),'paint','skin')]:
        add(tone,patch(p,t[mask])[:2],name=name)
    add('hole',region['gap'][:2],name='gap')
    add('black',region['trim'][:2],name='frame')
    for key in ('side glass','rear glass','windscreen'):
        pane,wall = sunk(*region[key][:2],IN[key]*.0025)
        add('dark glass' if key=='rear glass' else 'glass',pane,name=key)
        add('black',wall,name='frame')
    c4i_front.build(add,region,IN)
    fittings()
    wheels()
    start = len(PARTS)
    import c4i_cabin
    c4i_cabin.build(add,two,aside,over,badge,region,IN,patch)
    for m,n,(p,t) in PARTS[start:]:
        if n == 'lining':
            continue
        d = c.plain(*p.T)
        if d.max()>-.006:
            print(f'OUT OF THE CAR: {n} ({m}) by {d.max()*1000+6:.0f} mm at {p[d.argmax()].round(3)}')


if __name__ == '__main__':
    assemble(float(sys.argv[2]) if len(sys.argv)>2 else .012)
    out, counts = {'@car':np.array('c4i')}, {}
    for i,(m,n,(p,t)) in enumerate(PARTS):
        out[f'{i}|{m}|{n}|p'] = p.astype(np.float32)
        out[f'{i}|{m}|{n}|t'] = t.astype(np.int32)
        counts[n] = counts.get(n,0)+len(t)
    np.savez(sys.argv[1],**out)
    print(sum(counts.values()),'triangles,',len(PARTS),'parts',counts)
