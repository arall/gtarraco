"""Megane II phase II. Run megane2_car.py CAR.npz [cell].
After body approval compare mirror reach, trim against the door seams, wheel
offset, plate heights, roof lip and hatch lettering against both left views.
Tyre section, spoke relief, mirror depth and hidden fixings are estimates.
"""
import sys
import numpy as np
import megane2 as c
import megane2_front
from parts import circle, lathe, mirror, pad, patch, sheet, sunk, sweep, turn, two, together
from shell import rounded
from trace import Solid

PARTS = []
nose = Solid(c.body,-1,-.28)
tail = Solid(c.body,3.5,2.1)
aside = Solid(lambda s,y,x: c.plain(x,y,s),1.1,.3)
over = Solid(lambda x,s,y: c.plain(x,y,s),1.6,.5)
flank = Solid(lambda s,y,x: c.body(x,y,s),1.1,.3)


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
    # Faceted Renault lozenge, with short flats at the top and foot.
    edge = np.array([(-8,68),(8,68),(55,4),(55,-4),(8,-68),(-8,-68),(-55,-4),(-55,4)])*.001
    def ring(scale,z):
        return place(np.c_[edge*scale,np.full(len(edge),z)]*size)
    if frame:
        add('gloss',two(fan(ring(1.10,0))),both,name)
    rows = [ring(1,-.002),ring(1,high*.52),ring(.79,high*1.6),ring(.51,high),ring(.51,0)]
    add(tone,two(sheet(np.array(rows),True)),both,name)


def markings():
    for end,y,size in [(nose,.645,.98),(tail,.908,.77)]:
        def place(q):
            return end.on(np.c_[-end.way*q[:,0],y+q[:,1]],-.005-q[:,2])
        badge(place,size,frame=end is nose)
    for end,y in zip((nose,tail),c.PLATES):
        sign = -end.way
        base = float(end(0,y))
        def plate(w,h,z,dx=0):
            q = rounded([(-w,-h),(w,-h),(w,h),(-w,h)],.005,3)
            return np.c_[sign*(q[:,0]+dx),y+q[:,1],np.full(len(q),base+sign*z)]
        rim = [plate(.265,.060,-.039),plate(.265,.060,.014),plate(.257,.052,.014)]
        add('black',two(sheet(np.array(rim),True)),False,'plate')
        add('plate',two(fan(plate(.260,.055,.015))),False,'plate')
        add('blue',two(fan(plate(.020,.053,.016,-.237))),False,'plate')
    letters = ['00 04 22 44 40','44 04 00 40','44 14 03 01 10 40 42 22',
               '00 24 40','00 04 40 44','44 04 00 40']
    for i,path in enumerate(letters):
        q = [[-.125+.045*i+.006*int(u),.794+.007*int(v)] for u,v in path.split()]
        add('chrome',sweep(tail.on(q,-.004),circle(.002,6),up=(0,0,1)),False,'letters')
        if i in (1,3,5):
            x = -.125+.045*i
            add('chrome',sweep(tail.on([(x,.805),(x+.019,.805)],-.004),circle(.002,6)),False,'letters')


def wheels():
    for axle,track in [(0,.759),(c.BASE,.757)]:
        def wheel(tone,part,name='wheel'):
            add(tone,two(turn(part,at=(track,c.TYRE,axle))),name=name)
        r = c.RIM
        for name,n in [('wheel',64),('plain wheel',32),('flat wheel',16)]:
            profile = [(r-.004,.09),(r+.018,.102),(c.TYRE-.021,.098),(c.TYRE,.078),
                       (c.TYRE,-.078),(c.TYRE-.021,-.098),(r,-.092)]
            if n == 16:
                profile = [profile[i] for i in (0,3,4,6)]
            wheel('rubber',lathe(profile,n),name)
            wheel('gloss',lathe([(r,.09),(r-.012,.084),(.055,.079),(.001,.096)],n),name)
            if n == 16:
                continue
            wheel('alloy',lathe([(r,.091),(r-.006,.094)],n),name)
            wheel('alloy',lathe([(.001,.105),(.053,.105),(.122,.099)],n),name)
            a,b = np.array([(.10,-.026),(.17,-.031),(.202,-.026),(.202,.026),
                            (.17,.031),(.10,.026)]).T*r/.202
            face = fan(np.c_[.108-.06*a,a,b])
            wheel('alloy',together(*(turn(face,rx=i*np.pi/6) for i in range(12))),name)
        badge(lambda q: np.c_[track+.106+q[:,2],c.TYRE+q[:,1],axle-q[:,0]],
              .29,frame=False,both=True,name='wheel')


def doors():
    def side(s,y,d):
        return np.c_[flank(s,y)+d,y,s]
    for a,b in [(.49,1.46),(1.472,2.15)]:
        s = np.linspace(a,b,25)
        bottom = .474+.019*s
        width = np.interp(s,[.49,.52,2.10,2.15],[.032,.055,.055,.026])
        rows = [side(s,bottom+width*f,d) for f,d in [(0,0),(.08,.009),(.55,.013),(.96,.009),(1,0)]]
        add('black',two(sheet(np.array(rows))),name='side trim')
    for s,y in [(1.32,.842),(2.16,.864)]:
        x = float(flank(s,y))
        add('hole',turn(pad((.016,.076,.096),.9,16,8),at=(x+.002,y,s)),name='sensor')
        add('chrome',turn(pad((.044,.032,.163),.76,16,8),at=(x+.013,y,s)),name='handle')
    for s,y,size,tone,name in [(.59,.512,(.02,.041,.175),'steel','side trim'),
                              (.345,.644,(.018,.031,.097),'fluted','side indicator')]:
        add(tone,turn(pad(size,.55,12,6),at=(float(flank(s,y))+.01,y,s)),name=name)
    add('black',sweep([(.782,.946,.524),(.858,.972,.554),(.915,.992,.619)],
                      circle(.035,10)),name='mirror foot')
    for tone,size,y,s,name in [('paint',(.196,.118,.128),0,0,'mirror'),
                             ('black',(.186,.113,.024),0,.053,'mirror'),
                             ('looking glass',(.162,.091,.010),0,.067,'mirror')]:
        part = turn(pad(size,.68,16,8),at=(0,y,s))
        add(tone,turn(part,ry=-.27,at=(.936,1.008,.617)),name=name)


def roof():
    for a,b in [(-.599,-.012),(.006,.594)]:
        x = np.linspace(a,b,17)
        s = .202+.21*x*x
        add('black',sweep(np.c_[x,over(x,s)+.009,s],circle(.008,6)),False,'wiper')
    x = np.linspace(-.028,.422,17)
    add('black',sweep(tail.on(np.c_[x,1.057+.094*x],-.016),circle(.011,7)),False,'rear wiper')
    h = float(over(0,2.42))
    add('black',turn(pad((.056,.048,.101),.72,12,6),at=(0,h,2.42)),False,'aerial')
    add('black',sweep([(0,h,2.42),(0,h+.223,2.54)],circle(.004,6)),False,'aerial')
    x = np.linspace(-.146,.146,17)
    add('red light',sweep(tail.on(np.c_[x,np.full_like(x,1.376)],-.005),
                          np.asarray(circle(1,8))*[.009,.016]),False,'high brake light')


def assemble(cell):
    PARTS.clear()
    k = c.build(cell)
    region = {n:patch(k.p,k.t[k.of==i]) for i,n in enumerate(k.names) if (k.of==i).any()}
    IN = {n:-c.normal(p) for n,(p,t,_) in region.items()}
    p,t,_ = region['body']
    x,y,s = p[t].mean(1).T
    arch = (x>.555) & (np.hypot(np.minimum(abs(s),abs(s-c.BASE)),np.maximum(y-c.TYRE,0))<c.ARCH+.003)
    floor = (y<.18) & (x<.74)
    under = arch | floor
    add('under',patch(p,t[under])[:2],name='skirt')
    add('paint',patch(p,t[~under])[:2],name='skin')
    add('hole',region['gap'][:2],name='gap')
    add('black',region['trim'][:2],name='frame')
    for key in ('side glass','rear glass','windscreen'):
        pane,wall = sunk(*region[key][:2],IN[key]*.0025)
        add('dark glass' if key=='rear glass' else 'glass',pane,name=key)
        add('black',wall,name='frame')
    megane2_front.build(add,region,IN)
    markings()
    wheels()
    doors()
    roof()
    start = len(PARTS)
    import megane2_cabin
    megane2_cabin.build(add,two,aside,over,badge,region,IN,patch)
    for m,n,(p,t) in PARTS[start:]:
        if n == 'lining':
            continue
        d = c.plain(*p.T)
        if d.max()>-.006:
            print(f'OUT OF THE CAR: {n} ({m}) by {d.max()*1000+6:.0f} mm at {p[d.argmax()].round(3)}')


if __name__ == '__main__':
    assemble(float(sys.argv[2]) if len(sys.argv)>2 else .012)
    out, counts = {'@car':np.array('megane2')}, {}
    for i,(m,n,(p,t)) in enumerate(PARTS):
        out[f'{i}|{m}|{n}|p'] = p.astype(np.float32)
        out[f'{i}|{m}|{n}|t'] = t.astype(np.int32)
        counts[n] = counts.get(n,0)+len(t)
    np.savez(sys.argv[1],**out)
    print(sum(counts.values()),'triangles,',len(PARTS),'parts',counts)
