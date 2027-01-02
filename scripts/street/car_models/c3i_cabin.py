"""Citroen C3 I, from the open driver's door photograph.
Depths, obscured console controls, rear seating and lining are estimates.
"""
import numpy as np

import c3i as c
from parts import box, circle, pad, sheet, sweep, turn


def build(add, two, aside, over, badge, region, IN, patch):
    centre, tilt = c.STEERING
    mid = centre[0]

    def inset(rows, margin=.018):
        rows = np.array(rows, float)
        p = rows.reshape(-1, 3)
        for _ in range(6):
            d = c.body(*p.T) + margin
            out = d > .00005
            if not out.any():
                break
            p[out] -= d[out, None]*c.normal(p[out])
        return rows

    def panel(name, tone, rows, both=False, wrap=False):
        add(tone, two(sheet(np.asarray(rows, float), wrap)), both, name)

    def cushion(name, tone, at, size, rx=0, both=False, e=.4):
        p,t = turn(pad(size,e,10,6), rx=rx, at=at)
        add(tone, (inset(p),t), both, name)

    def face(y):
        return .51 + .24*(.876-y)

    # Continuous upper pad, with a rolled lip above the glove box.
    rows = []
    for x in np.linspace(-.738,.738,41):
        h = .964-.023*(x/.738)**4
        section = [(.76,.14),(.903,.217),(h,.355),(h,.428),(.929,face(.929)),
                   (.817,face(.817)),(.798,face(.798)),(.778,face(.778)),
                   (.64,face(.64)),(.586,.502),(.57,.26),(.76,.14)]
        rows.append([(x,y,s) for y,s in section])
    dash = inset(rows)
    panel('dashboard','dash',dash[:,:5])
    panel('dashboard','roof lining',dash[:,4:])
    for edge in (dash[0],dash[-1]):
        panel('column','dash',[edge,np.tile(edge.mean(0),(len(edge),1))])

    # Flat detail baked on the fascia and instrument cards.
    def mark(tone, xy, z, name='glove box'):
        x,y = np.asarray(xy).T
        p = np.column_stack((x,y,face(y)+z))
        t = np.array([(0,i,i+1) for i in range(1,len(p)-1)])
        add(tone,two((p,t)),False,name)

    def oval(tone,x,y,w,h,z,e=.55,name='glove box'):
        q = np.array(circle(1,20))
        mark(tone,np.sign(q)*abs(q)**e*[w/2,h/2]+[x,y],z,name)

    def bar(tone,x,y,w,h,z):
        mark(tone,np.array(box(w,h))+[x,y],z)

    bar('hole',.384,.768,.436,.004,.002)
    oval('hole',.383,.732,.104,.037,.003)
    oval('button',.383,.737,.086,.021,.005)
    # Round eyeball outlets, each set in a bright rolled lip.
    for x,y in ((-.606,.843),(.606,.843),(-.073,.873),(.073,.873)):
        for d,z,tone in ((.113,.003,'steel'),(.101,.005,'button'),(.091,.007,'hole'),
                         (.061,.010,'black'),(.034,.012,'button')):
            oval(tone,x,y,d,d,z,1)
    for x in (-.61,.61):
        for y in (.912,.919):
            bar('hole',x,y,.071,.004,.003)
    oval('button',-.583,.723,.161,.056,.003)
    for x in (-.63,-.586,-.542):
        bar('black',x,.723,.034,.035,.005)

    # Arched instrument hood and the shallower central display visor.
    for x,y,w,h,e in ((mid,.930,.334,.182,.78),(0,.974,.241,.077,.43)):
        q = np.array(circle(1,32))
        outline = np.sign(q)*abs(q)**e*[w/2,h/2]
        outline[:,0] *= 1-.24*outline[:,1]/h
        rows = []
        for scale,z in ((.82,-.138),(1,-.045),(1,.029),(.96,.046),(.89,.046),(.87,.018)):
            u,v = (outline*scale+[x,y]).T
            rows.append(np.column_stack((u,v,face(v)+z)))
        panel('dashboard','dash',inset(rows),wrap=True)
        mark('hole',outline*.89+[x,y],.019)
        oval('black',x,y,w*.72,h*.53,.021,.48)
        bar('button',x,y-.009,w*.53,.003,.023)
    oval('steel',0,.729,.225,.245,.003,.38)
    oval('black',0,.729,.206,.233,.005,.38)
    bar('button',0,.795,.176,.056,.007)
    bar('hole',0,.801,.121,.021,.009)
    for x in (-.062,0,.062):
        oval('dash light',x,.68,.051,.051,.008,1)
        oval('button',x,.68,.042,.042,.010,1)
        bar('steel',x,.695,.003,.008,.012)

    # Plain spokes and the tapered airbag with a circular horn pad.
    def wheel(part):
        return turn(part,rx=-tilt,at=centre)

    def rotating(tone,part):
        add(tone,wheel(part),False,'steering wheel')

    ring = [[((.169+r)*np.cos(a),(.169+r)*np.sin(a),z) for r,z in circle(.016,8)]
            for a in np.linspace(0,2*np.pi,45)]
    rotating('leather',two(sheet(np.array(ring),True)))
    p,t = pad((.208,.216,.069),.56,20,10)
    p[:,0] *= .79+3.3*p[:,1]
    rotating('leather',(p+[0,-.039,0],t))
    rotating('dash',turn(pad((.063,.074,.038),.52,10,6),at=(0,-.133,0)))
    for d,z,tone in ((.099,.034,'button'),(.095,.036,'leather')):
        rotating(tone,turn(pad((d,d,.006),.98,24,6),at=(0,.004,z)))
    for sign in (-1,1):
        rotating('dash',turn(pad((.113,.058,.042),.55,12,6),at=(sign*.118,.004,0)))
        add('black',wheel(turn(pad((.155,.029,.033),.43,10,5),
                               at=(sign*.124,.022,-.091))),False,'stalk')
    add('dash',wheel(sweep([(0,0,-.295),(0,0,-.025)],circle(.059,14))),False,'column')
    badge(lambda q: wheel((q+[0,.004,.040],None))[0],.30,frame=False,tone='steel',name='steering wheel')

    panel('floor','lining',inset([[(x,y,s) for x in (-.752,-.52,0,.52,.752)]
          for s,y in ((.183,.73),(.298,.424),(.49,.303),(1.75,.303),(2.035,.41),
                      (2.284,.68),(2.81,.68))]))
    for x in (-.49,-.37,-.255):
        cushion('pedal','button',(x,.401,.419),(.067,.083,.024),.42)
    panel('tunnel','dash',[[(x,y,s) for x,y in ((-.117,.297),(-.099,h-.014),(-.081,h),
                           (.081,h),(.099,h-.014),(.117,.297))]
          for s,h in ((.49,.625),(.593,.619),(.673,.462),(1.416,.462),(1.496,.317))])
    for s,w,l in ((.747,.139,.111),(.953,.153,.171),(1.23,.113,.208)):
        panel('cup holder','hole',[[(x,.464,s+ds) for x in (-w/2,w/2)] for ds in (-l/2,l/2)])
    panel('gaiter','leather',[[(x,y,s+z) for x,z in circle(r,12)] for r,y,s in
          ((.075,.464,.953),(.048,.508,.947),(.018,.565,.929))],wrap=True)
    cushion('lever','black',(0,.602,.929),(.056,.093,.061),e=.68)
    cushion('lever','button',(0,.647,.929),(.045,.012,.046),e=.86)
    cushion('hand brake','black',(0,.513,1.253),(.039,.043,.311),.37)
    cushion('door switch','button',(.055,.468,1.097),(.037,.023,.067),both=True)

    # Two-tone cloth and raised side bolsters; rear bench fits the hatch.
    cushion('seat','dash',(.35,.392,1.112),(.425,.174,.407),both=True)
    cushion('seat','cloth',(.35,.512,1.09),(.448,.134,.487),.095,True)
    cushion('seat','cloth',(.35,.794,1.435),(.439,.594,.151),.228,True)
    for x in (.171,.529):
        cushion('seat','roof lining',(x,.547,1.09),(.095,.109,.445),.095,True,.61)
        cushion('seat','roof lining',(x,.792,1.38),(.109,.504,.157),.228,True,.59)
    cushion('rear seat','cloth',(0,.522,1.939),(1.308,.17,.456),.095)
    cushion('rear seat','cloth',(0,.799,2.185),(1.299,.544,.164),.254)
    for x,y,s,name in ((.35,1.184,1.505,'head rest'),(.421,1.145,2.259,'rear head rest')):
        cushion(name,'dash',(x,y,s),(.214,.159,.122),.14,True,.52)
        for dx in (-.056,.056):
            add('steel',sweep([(x+dx,y-.139,s),(x+dx,y-.063,s)],circle(.006,6),up=(0,0,1)),True,name)
    panel('shelf','lining',inset([[(x,.971,s) for x in (-.699,0,.699)] for s in (2.237,2.53,2.71)]))

    for key in ('body','trim','gap'):
        if key not in region:
            continue
        p,t = region[key][:2]
        x,y,s = p[t].mean(1).T
        keep = (s>.275) & (s<2.89) & ((y>.891) | ((x>.54) & (y>.314)))
        keep &= ~((y<.891) & (s>.447) & (s<2.054))
        if keep.any():
            q,tri = patch(p,t[keep,::-1])[:2]
            add('button' if key=='gap' else 'roof lining',(inset(q,.024),tri),True,'lining')

    split = np.interp(.72,c.B[:,1],c.B[:,0])
    for start,end in ((.437,split-.012),(split+.012,2.16)):
        rows = []
        for s in np.linspace(start,end,16):
            top = .886+.032*s
            arm = .681+.026*(s-start)
            foot = .348+max(0,s-1.946)*1.22
            profile = [(top,.019),(top-.022,.06),(top-.137,.074),(arm+.013,.08),
                       (arm,.144),(arm-.051,.141),(arm-.09,.072),(.357,.062)]
            rows.append([(c.half(s,max(y,foot))-d,max(y,foot),s) for y,d in profile])
        card = inset(rows)
        for i,j,tone in ((0,2,'roof lining'),(2,4,'cloth'),(4,7,'roof lining')):
            panel('door card',tone,card[:,i:j+1],True)
        for edge in (card[0],card[-1]):
            panel('door card','dash',[edge,inset(edge+[.095,0,0],margin=.030)],True)
        s = start+.31
        y = .805+.032*s
        x = c.half(s,y)-.071
        cushion('door pull','hole',(x,y,s),(.032,.091,.113),both=True,e=.73)
        cushion('door pull','steel',(x-.016,y-.008,s),(.022,.026,.082),both=True)
        cushion('speaker','black',(c.half(start+.14,.493)-.072,.493,start+.14),(.041,.153,.16),both=True,e=.9)
    panel('belt','lining',inset([[(x,y,s+ds) for ds in (-.022,.022)]
          for x,y,s in ((.673,1.234,1.52),(.722,.916,1.42),(.711,.364,1.415))],.037),True)
    cushion('inside mirror','dash',(0,1.218,.847),(.223,.071,.044))
    cushion('inside mirror','steel',(0,1.218,.869),(.205,.056,.009))
    cushion('inside mirror','dash',(0,1.25,.819),(.032,.075,.032),-.53)
    cushion('sun visor','roof lining',(.336,1.385,1.13),(.416,.03,.148),.248,True)
    cushion('roof console','button',(0,1.315,1.062),(.136,.045,.168),.216)
