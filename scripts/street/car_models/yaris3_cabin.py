"""Yaris III automatic. Fascia proportions from cabin.jpg; depths, seats,
lining and hidden controls estimated using the Sandero cabin layout.
"""
import numpy as np

import yaris3 as c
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
        h = .963-.022*(x/.738)**4 + .061*np.sqrt(max(0,1-(x/.201)**4))
        section = [(.76,.14),(.903,.217),(h,.355),(h,face(h)),(.929,face(.929)),
                   (.817,face(.817)),(.765,face(.765)),(.739,face(.739)),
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

    # Broad fascia, turbine outlets and split high centre grille.
    oval('hole',.425,.739,.412,.036,.002,.34)
    bar('button',.425,.722,.387,.005,.003)
    for sign in (-1,1):
        x = sign*.633
        for tone,d,z in [('button',.105,.002),('hole',.096,.003)]:
            oval(tone,x,.854,d,d,z,1)
        for a in np.arange(10)*np.pi/5:
            u = np.array([np.cos(a),np.sin(a)])
            mark('dash',np.array(box(.031,.004))@np.array([u,[-u[1],u[0]]])
                 +u*.028+[x,.854],.004)
        oval('steel',x,.854,.022,.022,.005,1)
        x = sign*.087
        oval('hole',x,.983,.167,.058,.002,.36)
        for dy in (-.014,0,.014):
            bar('button',x,.983+dy,.157,.004,.003)
        bar('light',x,.983,.026,.005,.004)

    # Offset radio with hazard switch on its left, twin climate controls below.
    oval('black',.089,.855,.296,.136,.003,.32)
    oval('black',-.061,.855,.092,.092,.004,1)
    oval('button',-.061,.874,.032,.032,.005,1)
    mark('red glow',[(-.07,.868),(-.052,.868),(-.061,.884)],.006)
    bar('steel',.098,.855,.179,.108,.005)
    bar('screen',.098,.855,.172,.102,.006)
    for i in range(5):
        bar('button',.032+i*.033,.816,.029,.016,.007)
        bar('white',.032+i*.033,.816,.014,.003,.008)
    for x in (-.008,.205):
        oval('steel',x,.889,.025,.025,.006,1)
        oval('button',x,.889,.019,.019,.007,1)
        for y in (.817,.832,.847,.862):
            bar('light',x,y,.018,.004,.007)
    oval('black',.037,.711,.268,.104,.003,.76)
    bar('screen',.037,.727,.126,.021,.004)
    for x in np.linspace(-.015,.089,5):
        bar('button',x,.691,.023,.021,.005)
        bar('light',x,.691,.007,.003,.006)
    for x in (-.054,.128):
        oval('steel',x,.715,.054,.054,.005,1)
        add('button',turn(sweep([(0,0,0),(0,0,.019)],circle(.023,14)),
                          rx=-.235,at=(x,.715,face(.715)+.005)),False,'knob')
        cushion('knob','light',(x,.721,face(.715)+.025),(.014,.004,.004))
    oval('steel',-.128,.727,.042,.042,.003,1)
    oval('screen',-.128,.727,.035,.035,.004,1)

    # Paired silver bezels with monochrome central readout.
    hood = []
    for u in np.linspace(-1,1,25):
        h = .897+.128*np.sqrt(1-u**4)
        hood.append([(mid+.186*u,y,s) for y,s in ((.946,.321),(h,.432),(h,.536),
                                                   (h-.009,.551),(h-.018,.46))])
    panel('column','dash',inset(hood))
    oval('black',mid,.913,.362,.176,.004,.61,'dials')
    for sign in (-1,1):
        for dx,r,y in ((.088,.066,.903),):
            x = mid+sign*dx
            oval('light',x,y,2*r,2*r,.006,1,'dials')
            oval('dials',x,y,1.89*r,1.89*r,.007,1,'dials')
            for i,a in enumerate(np.linspace(-2.24,2.24,25 if r>.04 else 9)):
                d = np.array([np.sin(a),np.cos(a)])
                tick = np.array(box(.002,.007 if i%3==0 else .003))
                mark('red glow' if sign<0 and i>=21 else 'white',
                     tick@np.array([[d[1],-d[0]],d])+d*r*.81+[x,y],.009,'dials')
            mark('red glow',[[x-.72*r,y-.44*r],[x-.002,y+.002],[x+.002,y-.002]],.011,'needle')
            oval('black',x,y,.011,.011,.012,1,'needle')
    oval('screen',mid,.910,.046,.086,.01,.3,'dials')
    oval('light',mid,.917,.029,.006,.011,.3,'dials')

    # Three spokes with paired switch pads. Stalks stay fixed.
    def wheel(part):
        return turn(part,rx=-tilt,at=centre)

    def rotating(tone,part):
        add(tone,wheel(part),False,'steering wheel')

    ring = [[((.169+r)*np.cos(a),(.169+r)*np.sin(a),z) for r,z in circle(.016,8)]
            for a in np.linspace(0,2*np.pi,45)]
    rotating('leather',two(sheet(np.array(ring),True)))
    p,t = pad((.178,.17,.071),.84,20,10)
    p[:,0] *= .98+1.2*p[:,1]
    rotating('dash light',(p+[0,-.012,0],t))
    rotating('dash',turn(pad((.047,.102,.033),.45,10,6),at=(0,-.117,0)))
    rotating('steel',turn(pad((.038,.084,.021),.45,10,6),at=(0,-.110,.010)))
    for sign in (-1,1):
        rotating('black',turn(pad((.102,.060,.04),.49,10,6),at=(sign*.119,.006,0)))
        rotating('button',turn(pad((.078,.048,.014),.49,10,4),at=(sign*.119,.006,.021)))
        for dx in (-.013,.013):
            rotating('black',turn(pad((.022,.019,.006),.45,8,4),at=(sign*.122+dx,.006,.029)))
        add('black',wheel(turn(pad((.155,.029,.033),.43,10,5),
                               at=(sign*.124,.022,-.091))),False,'stalk')
    add('dash',wheel(sweep([(0,0,-.295),(0,0,-.025)],circle(.059,14))),False,'column')
    badge(lambda q: wheel((q+[0,.004,.036],None))[0],.30,frame=False,tone='steel',name='steering wheel')

    panel('floor','lining',inset([[(x,y,s) for x in (-.752,-.52,0,.52,.752)]
          for s,y in ((.183,.73),(.298,.424),(.49,.303),(1.75,.303),(2.035,.41),
                      (2.284,.68),(2.81,.68))]))
    for x in (-.413,-.255):
        cushion('pedal','button',(x,.401,.419),(.067,.083,.024),.42)
    panel('tunnel','dash',[[(x,y,s) for x,y in ((-.117,.297),(-.099,h-.014),(-.081,h),
                           (.081,h),(.099,h-.014),(.117,.297))]
          for s,h in ((.49,.625),(.593,.619),(.673,.462),(1.416,.462),(1.496,.317))])
    for s,w,l in ((.747,.139,.111),(.953,.153,.171),(1.23,.113,.208)):
        panel('cup holder','hole',[[(x,.464,s+ds) for x in (-w/2,w/2)] for ds in (-l/2,l/2)])
    cushion('gaiter','steel',(0,.466,.953),(.14,.015,.184),e=.32)
    for x,s in ((0,.92),(.017,.949),(0,.978),(-.017,1.007)):
        panel('cup holder','hole',[[(x+dx,.475,s+ds) for dx in (-.016,.016)]
                                   for ds in (-.015,.015)])
    cushion('lever','steel',(0,.528,.92),(.018,.116,.018))
    cushion('lever','steel',(0,.602,.92),(.056,.076,.061),e=.54)
    cushion('lever','black',(0,.609,.927),(.047,.065,.057),e=.5)
    cushion('hand brake','black',(0,.513,1.253),(.039,.043,.311),.37)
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
            panel('door card','dash',[edge,inset(edge+[.095,0,0],margin=.030)],True)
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
