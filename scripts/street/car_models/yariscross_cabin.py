"""Yaris Cross fascia and wheel from cabin.jpg.
Depths, hidden controls, seats and lining estimated using the Sandero layout.
"""
import numpy as np

import yariscross as c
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
    panel('dashboard','dash light',dash[:,:7])
    panel('dashboard','dash',dash[:,6:])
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
    # Fabric band runs behind the tablet and ends at the outer vents.
    for x,w in ((.277,.854),(-.628,.148)):
        bar('cloth',x,.876,w,.094,.002)
        bar('button',x,.829,w,.004,.003)
    for x,w in ((-.637,.126),(-.068,.13),(.068,.13),(.637,.126)):
        y = .812 if abs(x)<.2 else .89
        for tone,d,z in (('steel',0,.004),('button',.006,.005),('hole',.015,.006)):
            oval(tone,x,y,w-d,.056-d,z,.45)
        for dy in (-.012,0,.012):
            bar('button',x,y+dy,w-.029,.003,.007)
        bar('steel',x,y,.024,.005,.008)

    # Raised black tablet, hazard key, twin climate knobs and power switch.
    cushion('column','black',(0,.961,.507),(.294,.172,.068),e=.22)
    cushion('column','screen',(0,.961,.542),(.268,.148,.006),e=.19)
    oval('black',0,.856,.283,.034,.005,.33)
    bar('button',0,.856,.046,.021,.007)
    mark('red glow',[(-.006,.852),(.006,.852),(0,.862)],.009)
    oval('black',0,.736,.264,.078,.003,.32)
    bar('light',0,.708,.192,.002,.006)
    for i in range(-4,5):
        bar('light',i*.019,.716,.007,.004,.007)
    for x in (-.1,.1):
        y = .742
        r = .017
        oval('steel',x,y,.038,.038,.004,1)
        oval('black',x,y,2*r,2*r,.005,1)
        add('button',turn(sweep([(0,0,0),(0,0,.023)],circle(r-.003,14)),
                          rx=-.235,at=(x,y,face(y)+.004)),False,'knob')
        cushion('knob','light',(x,y+.015,face(y)+.026),(.004,.014,.005))

    for tone,d,z in (('steel',.048,.004),('black',.041,.006),('screen',.03,.008)):
        oval(tone,-.169,.793,d,d,z,1)
    # Single digital cluster with a small overhead vehicle pictogram.
    hood = []
    for u in np.linspace(-1,1,25):
        h = .897+.149*np.sqrt(1-u**4)
        hood.append([(mid+.186*u,y,s) for y,s in ((.946,.321),(h,.432),(h,.536),
                                                   (h-.009,.551),(h-.018,.46))])
    panel('column','dash',inset(hood))
    cushion('column','black',(mid,.946,.462),(.341,.156,.078),e=.45)
    oval('screen',mid,.94,.238,.102,.045,.34,'dials')
    oval('light',mid,.958,.039,.003,.048,.4,'dials')
    oval('white',mid,.935,.014,.025,.048,.6,'dials')
    oval('black',mid,.935,.011,.012,.05,.5,'dials')
    oval('red glow',mid+.009,.933,.006,.003,.05,.4,'dials')

    # Three spokes with paired switch pads. Stalks stay fixed.
    def wheel(part):
        return turn(part,rx=-tilt,at=centre)

    def rotating(tone,part):
        add(tone,wheel(part),False,'steering wheel')

    ring = [[((.169+r)*np.cos(a),(.169+r)*np.sin(a),z) for r,z in circle(.016,8)]
            for a in np.linspace(0,2*np.pi,45)]
    rotating('leather',two(sheet(np.array(ring),True)))
    rotating('dash',pad((.15,.147,.074),.95,20,8))
    rotating('leather',turn(pad((.134,.132,.019),1,20,6),at=(0,0,.03)))
    for tone,r,z in (('dash',.015,0),('steel',.004,.014)):
        rotating(tone,sweep([(-.087,-.023,z),(-.032,-.143,z),(.032,-.143,z),
                             (.087,-.023,z)],circle(r,8),up=(0,0,1)))
    for sign in (-1,1):
        rotating('light',turn(pad((.102,.060,.04),.49,10,6),at=(sign*.119,.006,0)))
        rotating('button',turn(pad((.078,.048,.014),.49,10,4),at=(sign*.119,.006,.021)))
        for dx in (-.013,.013):
            rotating('black',turn(pad((.022,.019,.006),.45,8,4),at=(sign*.122+dx,.006,.029)))
        add('black',wheel(turn(pad((.155,.029,.033),.43,10,5),
                               at=(sign*.124,.022,-.091))),False,'stalk')
    add('dash',wheel(sweep([(0,0,-.295),(0,0,-.025)],circle(.059,14))),False,'column')
    badge(lambda q: wheel((q+[0,.004,.04],None))[0],.34,frame=False,tone='steel',name='steering wheel')

    panel('floor','lining',inset([[(x,y,s) for x in (-.752,-.52,0,.52,.752)]
          for s,y in ((.183,.73),(.298,.424),(.49,.303),(1.75,.303),(2.035,.41),
                      (2.284,.68),(2.81,.68))]))
    for x in (-.39,-.255):
        cushion('pedal','button',(x,.401,.419),(.067,.083,.024),.42)
    panel('tunnel','dash',[[(x,y,s) for x,y in ((-.117,.297),(-.099,h-.014),(-.081,h),
                           (.081,h),(.099,h-.014),(.117,.297))]
          for s,h in ((.49,.625),(.593,.619),(.673,.462),(1.416,.462),(1.496,.317))])
    for s,w,l in ((.747,.139,.111),(.953,.153,.171),(1.23,.113,.208)):
        panel('cup holder','hole',[[(x,.464,s+ds) for x in (-w/2,w/2)] for ds in (-l/2,l/2)])
    panel('gaiter','leather',[[(x,y,s+z) for x,z in circle(r,12)] for r,y,s in
          ((.075,.464,.953),(.048,.508,.947),(.018,.565,.929))],wrap=True)
    cushion('lever','black',(0,.602,.929),(.056,.093,.061),e=.68)
    cushion('lever','steel',(0,.647,.929),(.045,.012,.046),e=.86)
    cushion('hand brake','black',(-.052,.473,1.137),(.031,.019,.043))
    cushion('door switch','button',(.055,.468,1.097),(.037,.023,.067),both=True)

    # Two-tone cloth and raised side bolsters; rear bench fits the hatch.
    cushion('seat','dash',(.36,.392,1.112),(.425,.174,.407),both=True)
    cushion('seat','cloth',(.36,.512,1.09),(.448,.134,.487),.095,True)
    cushion('seat','cloth',(.36,.794,1.435),(.439,.594,.151),.228,True)
    for x in (.181,.539):
        cushion('seat','dash',(x,.547,1.09),(.095,.109,.445),.095,True,.61)
        cushion('seat','dash',(x,.792,1.38),(.109,.504,.157),.228,True,.59)
    cushion('rear seat','cloth',(0,.522,1.939),(1.308,.17,.456),.095)
    cushion('rear seat','cloth',(0,.799,2.185),(1.299,.544,.164),.254)
    for x,y,s,name in ((.36,1.184,1.505,'head rest'),(.421,1.145,2.259,'rear head rest')):
        cushion(name,'dash',(x,y,s),(.214,.159,.122),.14,True,.52)
        for dx in (-.056,.056):
            add('steel',sweep([(x+dx,y-.139,s),(x+dx,y-.063,s)],circle(.006,6),up=(0,0,1)),True,name)
    panel('shelf','lining',inset([[(x,.971,s) for x in (-.699,0,.699)] for s in (2.237,2.53,2.816)]))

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
    for start,end in ((.437,split-.012),(split+.012,2.252)):
        rows = []
        for s in np.linspace(start,end,16):
            top = .886+.032*s
            arm = .681+.026*(s-start)
            foot = .348+max(0,s-1.946)*1.22
            profile = [(top,.019),(top-.022,.06),(top-.137,.074),(arm+.013,.08),
                       (arm,.144),(arm-.051,.141),(arm-.09,.072),(.357,.062)]
            rows.append([(c.half(s,max(y,foot))-d,max(y,foot),s) for y,d in profile])
        card = inset(rows)
        for i,j,tone in ((0,2,'dash'),(2,4,'cloth'),(4,7,'button')):
            panel('door card',tone,card[:,i:j+1],True)
        for edge in (card[0],card[-1]):
            panel('door card','dash',[edge,inset(edge+[.085,0,0],margin=.042)],True)
        s = start+.31
        y = .805+.032*s
        x = c.half(s,y)-.071
        cushion('door pull','hole',(x,y,s),(.032,.067,.143),both=True,e=.73)
        cushion('door pull','button',(x-.016,y-.008,s),(.022,.026,.104),both=True)
        cushion('speaker','black',(.731,.493,start+.14),(.041,.153,.16),both=True,e=.9)
    panel('belt','lining',inset([[(x,y,s+ds) for ds in (-.022,.022)]
          for x,y,s in ((.673,1.234,1.52),(.722,.916,1.42),(.711,.364,1.415))],.037),True)
    cushion('inside mirror','dash',(0,1.218,.847),(.223,.071,.044))
    cushion('inside mirror','steel',(0,1.218,.869),(.205,.056,.009))
    cushion('inside mirror','dash',(0,1.25,.819),(.032,.075,.032),-.53)
    cushion('sun visor','roof lining',(.336,1.385,1.13),(.416,.03,.148),.248,True)
    cushion('roof console','button',(0,1.315,1.062),(.136,.045,.168),.216)
