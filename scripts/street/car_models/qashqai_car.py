"""J11 ST assembly: python3 qashqai_car.py CAR.npz [cell].
Silver Australian car, right quarters. Left mirrored except fuel door and letters.
Estimated: mirror depth, blade section, badge strokes and hidden underbody.
"""
import sys
import numpy as np
import qashqai as c
import qashqai_front
from parts import circle, lathe, mirror, pad, patch, sheet, sunk, sweep, turn, two, together
from shell import rounded
from trace import Solid

PARTS = []
nose, tail = Solid(c.body, -1, -.38), Solid(c.body, 3.6, 2.55)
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


def badge(place, size=1., high=.005, frame=True, tone='chrome', both=False, name='badge'):
    # Raised circular rim and transverse Nissan nameplate.
    unit = np.asarray(circle(1, 32))
    def put(q, h):
        return place(np.c_[q, np.full(len(q), h)] * size)
    if frame:
        add('gloss', two(fan(put(unit*.049, .001))), both, name)
    ring = sheet(np.array([put(unit*r,z) for r,z in [(.049,-.001),(.049,high),(.043,high)]]), True)
    bar = rounded([(-.054,-.013),(.054,-.013),(.054,.013),(-.054,.013)],.003,2)
    add(tone,two(together(ring,fan(put(bar,high+.001)))),both,name)
    if name == 'badge':
        letters = []
        for i,ch in enumerate('NISSAN'):
            for line in GLYPHS[ch].split(';'):
                for a,b in zip(line.split(),line.split()[1:]):
                    u,v = np.array([list(a),list(b)],float)*[.004,.003]+[.014*i-.039,-.006]
                    d = (v-u)[::-1]*[1,-1]*.0014/np.linalg.norm(v-u)
                    letters.append(fan(put([u-d,u+d,v+d,v-d],high+.002)))
        add('gloss',two(together(*letters)),both,name)


def plates():
    for y, sign in zip(c.PLATES, (-1,1)):
        def place(q, z):
            h = y + q[:,1]
            s = c.rear_plate(h) if sign == 1 else np.full(len(h), -.933)
            return np.c_[sign*q[:,0], h, s + sign*z]
        outline = lambda w,h: rounded([(-w,-h),(w,-h),(w,h),(-w,h)],.006,3)
        edge = outline(.265,.060)
        add('black', two(sheet(np.array([place(edge,-.034),place(edge,-.001),place(outline(.257,.052),-.001)]),True)),False,'plate')
        add('plate', two(fan(place(outline(.26,.055),0))),False,'plate')
        add('blue', two(fan(place(outline(.020,.053)-[.237,0],.001))),False,'plate')


def wheels():
    # Ten bevelled spokes in five pairs, five recessed bolts (r.jpg).
    R = c.TYRE
    for axle, track in [(0,.782),(c.BASE,.780)]:
        at = (track,R,axle)
        def wheel(tone, part, name='wheel'):
            add(tone, two(turn(part,at=at)),name=name)
        for name, n in [('wheel',72),('plain wheel',32),('flat wheel',16)]:
            profile = [(.22,.088),(.251,.103),(R,.077),(R,-.077),(.22,-.09)]
            if name != 'flat wheel':
                profile = [(.22,.088),(.249,.107),(.306,.106),(.332,.097),(R,.077),(R,-.077),(.332,-.097),(.25,-.107),(.22,-.09)]
            wheel('rubber', lathe(profile,n), name)
            if name != 'wheel':
                wheel('alloy',lathe([(.222,.09),(.205,.094),(.055,.097),(.001,.097)],n),name)
        wheel('alloy',lathe([(.215,-.09),(.222,.084),(.22,.096),(.210,.096),(.206,.078),(.206,-.09)],64))
        wheel('steel dark',lathe([(.208,.013),(.001,.013)],32))
        wheel('alloy dark',lathe([(.15,.04),(.055,.04)],32))
        wheel('alloy',lathe([(.061,.036),(.058,.095),(.035,.099),(.001,.099)],32))
        blade = np.array([[[x,r,d+v] for x,v in [(z-.023,-w),(z,-w),(z+.006,.002),(z-.004,w),(z-.023,w)]]
                          for r,d,w,z in [(.036,0,.010,.096),(.09,.005,.018,.092),(.17,-.007,.021,.086),(.213,-.017,.017,.091)]])
        wheel('alloy',together(*(turn(sheet(blade*[1,1,sign]),rx=a+sign*.245)
                                 for a in np.arange(5)*2*np.pi/5 for sign in (-1,1))))
        bolt = turn(lathe([(.012,.100),(.001,.100)],8),at=(0,.046,0))
        wheel('gloss',together(*(turn(bolt,rx=a) for a in np.arange(5)*2*np.pi/5)))
        badge(lambda q: np.c_[track+.100+q[:,2],R+q[:,1],axle-q[:,0]],.61,tone='alloy',both=True,name='wheel')


GLYPHS = {'Q':'00 04 24 20 00;11 20','A':'00 14 20;01 21','S':'24 04 02 22 20 00',
          'H':'00 04;02 22;20 24','I':'10 14','T':'04 24;14 10','N':'00 04 20 24'}


def lettering():
    strokes = []
    for text,x0 in [('QASHQAI',-.552),('ST',.412)]:
        for i,ch in enumerate(text):
            for path in GLYPHS[ch].split(';'):
                q = np.array([[x0+.026*i+.008*int(u),.85+.005*int(v)] for u,v in path.split()])
                strokes.append(sweep(tail.on(q,-.003),circle(.0027,5),up=(0,0,1)))
    add('chrome',two(together(*strokes)),False,'letters')


def fittings():
    plates()
    lettering()
    for end,y,size in [(nose,.793,1.29),(tail,1.055,1.0)]:
        # Rigid medallion tilted with the panel, bridging the slats.
        slope = np.clip((end(0,y+.05)-end(0,y-.05))/.1,-.42,.42)
        norm = np.hypot(1,slope)
        v = np.linspace(-.049,.049,21)*size/norm
        base = end.way*np.min(end.way*(end(0,y+v)-slope*v))-.003*end.way
        def place(q):
            h = (q[:,1]+end.way*slope*q[:,2])/norm
            return np.c_[-end.way*q[:,0], y+h, base+(slope*q[:,1]-end.way*q[:,2])/norm]
        badge(place,size)
    for s,y in [(1.452,.969),(2.38,1.026)]:
        x = float(aside(s,y))
        add('paint',turn(pad((.039,.035,.163),.52,14,8),rx=-.052,at=(x+.012,y,s)),name='handle')
        add('hole',turn(pad((.012,.041,.128),.75,12,6),at=(x,y-.004,s)),name='sensor')
    q = rounded([(2.68,.957),(2.856,.957),(2.856,1.115),(2.68,1.115)],.029)
    s,y = np.vstack([q,q[:1]]).T
    add('hole',sweep(np.c_[aside(s,y)+.002,y,s],circle(.0018,5),up=(1,0,0)),False,'sensor')
    # Mirror foot, painted cap, signal strip and the inset rear face.
    add('black',sweep([(.785,1.098,.664),(.868,1.098,.694),(.925,1.116,.719)],circle(.026,10)),name='mirror foot')
    def housing(q):
        return turn(q,ry=-.28,at=(.958,1.164,.719))
    for tone,size,y,z in [('paint',(.193,.103,.117),.012,0),('black',(.190,.061,.118),-.031,.003),
                          ('fluted',(.194,.009,.119),-.013,0),('black',(.19,.115,.016),0,.052),
                          ('looking glass',(.172,.098,.008),0,.060)]:
        add(tone,housing(turn(pad(size,.59,16,8),at=(0,y,z))),name='side indicator' if tone == 'fluted' else 'mirror')
    for a,b,y,end,name in [(-.055,.36,1.20,tail,'rear wiper'),(-.59,-.018,1.08,nose,'wiper'),(.006,.608,1.08,nose,'wiper')]:
        x = np.linspace(a,b,14)
        if end is nose:
            s = .265+.15*x*x
            p = np.c_[x,over(x,s)+.009,s]
        else:
            p = end.on(np.c_[x,y+.012*x],-.012)
        add('black',sweep(p,circle(.009,6)),False,name)
    x = np.linspace(-.574,.574,21)
    roof = over(x,2.78-.19*x*x)
    rows = np.array([np.c_[x,roof+h,s-.19*x*x] for h,s in [(-.025,2.76),(.002,2.82),(-.009,2.96),(-.037,3.117),(-.076,3.117),(-.104,2.91),(-.082,2.76)]])
    p,t = sheet(rows)
    add('paint',(p,t[:,::-1]),False,'spoiler')
    add('red light',turn(pad((.268,.024,.024),.4,14,6),at=(0,float(over(0,2.78))-.056,3.116)),False,'high brake light')
    h = float(over(0,2.61))
    add('black',turn(pad((.057,.042,.109),.7,12,6),at=(0,h,2.61)),False,'aerial')
    add('black',sweep([(0,h,2.61),(0,h+.258,2.789)],circle(.004,6)),False,'aerial')


def assemble(cell):
    PARTS.clear()
    k = c.build(cell)
    region = {n:patch(k.p,k.t[k.of==i]) for i,n in enumerate(k.names) if (k.of==i).any()}
    inward = {n:-c.normal(p) for n,(p,t,u) in region.items()}
    # The solid already closes the floor and wheel wells. Darken those faces.
    p,t,_ = region['body']
    x,y,s = p[t].mean(1).T
    arch = (x>.57) & (x<.855) & (np.hypot(np.minimum(abs(s),abs(s-c.BASE)),np.maximum(y-c.TYRE,0))<c.ARCH+.004)
    floor = (y<.216+.064*c.soft(2.89,3.39,s)) & (x<.83)
    for mask,tone,name in [(arch|floor,'under','skirt'),(~(arch|floor),'paint','skin')]:
        add(tone,patch(p,t[mask])[:2],name=name)
    for key,tone,name in [('gap','hole','gap'),('trim','black','frame'),('skirt','dash','skirt'),('reflector','red light','reflector')]:
        add(tone,region[key][:2],name=name)
    for key in ('side glass','rear glass','windscreen'):
        pane,wall = sunk(*region[key][:2],inward[key]*.0025)
        add('dark glass' if key=='rear glass' else 'glass',pane,name=key)
        add('black',wall,name='frame')
    qashqai_front.build(add,region,inward)
    fittings()
    wheels()
    start = len(PARTS)
    import qashqai_cabin
    qashqai_cabin.build(add,two,aside,over,badge,region,inward,patch)
    for m,n,(p,t) in PARTS[start:]:
        if n == 'lining':
            continue
        d = c.plain(*p.T)
        if d.max()>-.006:
            print(f'OUT OF THE CAR: {n} ({m}) by {d.max()*1000+6:.0f} mm at {p[d.argmax()].round(3)}')


if __name__ == '__main__':
    assemble(float(sys.argv[2]) if len(sys.argv)>2 else .012)
    out, counts = {'@car':np.array('qashqai')}, {}
    for i,(m,n,(p,t)) in enumerate(PARTS):
        out[f'{i}|{m}|{n}|p'] = p.astype(np.float32)
        out[f'{i}|{m}|{n}|t'] = t.astype(np.int32)
        counts[n] = counts.get(n,0)+len(t)
    np.savez(sys.argv[1],**out)
    print(sum(counts.values()), 'triangles,',len(PARTS),'parts',counts)
