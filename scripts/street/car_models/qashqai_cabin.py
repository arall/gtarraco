"""J11 Tekna manual, left-hand drive. Fascia and wheel from cabin.jpg,
instruments from cluster.jpg. Depths, passenger side, seats beyond the
driver's cushion, roof furniture and everything aft are estimates.
"""
import numpy as np

import qashqai as c
from parts import box, circle, pad, sheet, sweep, turn


def build(add, two, aside, over, badge, region, IN, patch):
    centre, tilt = c.STEERING
    mid = centre[0]

    def inset(rows, clearance=.019):
        rows = np.array(rows, float)
        p = rows.reshape(-1, 3)
        for _ in range(4):
            d = c.body(*p.T) + clearance
            out = d > .00005
            if not out.any():
                break
            p[out] -= c.normal(p[out]) * d[out, None]
        return rows

    def panel(name, tone, rows, both=False, wrap=False):
        add(tone, two(sheet(np.asarray(rows, float), wrap)), both, name)

    def soft(name, tone, at, size, rx=0, both=False, e=.35):
        p, t = turn(pad(size, e, 10, 6), rx=rx, at=at)
        add(tone, (inset(p), t), both, name)

    def face(y):
        return .665 + .26*(.96-y)

    # Continuous rolled dash top; the binnacle rises out of the driver's side.
    rows = []
    for x in np.linspace(-.782, .782, 35):
        h = 1.066 - .034*(x/.782)**4
        profile = [(.85,.26), (.99,.35), (h,.47), (h+.008,.56),
                   (h,face(h)), (.96,face(.96)), (.81,face(.81)),
                   (.71,face(.71)), (.675,.65), (.66,.42), (.85,.26)]
        rows.append([(x,y,s) for y,s in profile])
    dash = inset(rows)
    panel('dashboard', 'dash light', dash[:, :5])
    panel('dashboard', 'dash', dash[:, 4:])
    for edge in (dash[0], dash[-1]):
        panel('column', 'dash', [edge, np.tile(edge.mean(0), (len(edge),1))])
    panel('column', 'hole', [[(x,y,.424), (x,y+.004,.452)]
                             for x,y in ((.04,1.056),(.29,1.056))], True)

    # Projected details are baked onto their carriers by drawn.py.
    def paint(tone, xy, depth, name='glove box'):
        x,y = np.asarray(xy).T
        points = np.column_stack((x,y,face(y)+depth))
        tri = np.array([(0,i,i+1) for i in range(1,len(x)-1)])
        add(tone, two((points,tri)), False, name)

    def rect(tone, x, y, w, h, depth, name='glove box', taper=0):
        xy = np.array(box(w,h))
        xy[:2,0] *= 1-taper
        paint(tone, xy+[x,y], depth, name)

    # 600 px vent surround, 252 x 144 px NissanConnect screen, paired
    # volume/tune and temperature controls. Scale near the stack: .62 mm/px.
    rect('gloss', 0,.854,.313,.272,.002,taper=.27)
    for x,y,w,h in ((0,1.008,.372,.067),(-.646,.957,.137,.077),(.646,.957,.137,.077)):
        rect('light', x,y,w,h,.004,taper=.13)
        rect('hole', x,y,w-.012,h-.011,.005,taper=.13)
        for dy in (-.013,0,.013):
            rect('button', x,y+dy,w*.84,.003,.006)
        for dx in ((-.102,.102) if x == 0 else (0,)):
            rect('steel', x+dx,y+.006,.029,.004,.007)
    rect('button', 0,1.007,.074,.042,.008)
    rect('black', 0,1.007,.028,.032,.009)
    paint('red glow', [(-.006,1.002),(.006,1.002),(0,1.014)], .010)
    rect('hole', 0,.927,.231,.005,.004)
    rect('steel', 0,.874,.162,.096,.004)
    rect('screen', 0,.874,.156,.090,.005)
    rect('black', 0,.788,.208,.024,.004)
    for sign in (-1,1):
        for y in (.913,.900,.887,.874):
            rect('button', sign*.108,y,.033,.011,.006)
            rect('white', sign*.108,y,.012,.002,.007)
        rect('light', sign*.073,.788,.020,.006,.005)
        for y in (.766,.747):
            for x in (.015,.044):
                rect('button', sign*x,y,.027,.016,.005)
                rect('light', sign*x,y,.006,.003,.006)
        for x,y,r in ((sign*.108,.842,.016),(sign*.072,.755,.019)):
            add('steel', turn(sweep([(0,0,0),(0,0,.015)],circle(r,14)),
                              rx=-.254, at=(x,y,face(y)+.003)), False, 'knob')
            soft('knob','black',(x,y+.005,face(y)+.019),(1.76*r,1.76*r,.009),-.254,e=.87)
    rect('steel', .367,.925,.417,.013,.003)
    rect('hole', .394,.856,.426,.004,.003)
    rect('button', .389,.834,.106,.023,.004)

    hood = []
    for u in np.linspace(-1,1,23):
        h = .967 + .147*np.sqrt(1-u**4)
        hood.append([(mid+.184*u,y,s) for y,s in ((1.046,.47),(h,.575),(h,.693),
                                                  (h-.012,.705),(h-.022,.638))])
    panel('column','dash',inset(hood))
    # 287 px between pivots; central portrait LCD and low fuel/coolant arcs.
    def dial(tone,x,y,w,h,z):
        rect(tone,x,y,w,h,z,'dials')

    dial('black',mid,.994,.334,.151,.006)
    dial('screen',mid,1.006,.059,.098,.009)
    for y,w in ((1.044,.048),(1.036,.038),(.978,.044),(.968,.022)):
        dial('light',mid,y,w,.0016,.011)
    dial('steel',mid,1.006,.014,.026,.011)
    dial('black',mid,1.008,.011,.014,.012)
    for sign in (-1,1):
        x,y = mid+sign*.091,.993
        rings = []
        for r,z in ((.062,.007),(.061,.029),(.058,.029),(.054,.010)):
            u,v = (np.array(circle(r,28))+[x,y]).T
            rings.append(np.column_stack((u,v,face(v)+z)))
        panel('column','steel',rings[:3],wrap=True)
        panel('column','dash',rings[2:],wrap=True)
        paint('dials',np.array(circle(.055,28))+[x,y],.011,'dials')
        for i,a in enumerate(np.linspace(-2.18,2.18,25)):
            d = np.array([np.sin(a),np.cos(a)])
            major = i % (4 if sign < 0 else 2) == 0
            xy = np.array(box(.002 if major else .001,.006 if major else .003))
            paint('white',xy @ np.array([[d[1],-d[0]],d])+d*.047+[x,y],.013,'dials')
        for i,a in enumerate(np.linspace(-.88,.88,11)):
            dial('red glow' if i == (10 if sign < 0 else 0) else 'white',
                 x+.020*np.sin(a),y-.021-.020*np.cos(a),.003,.002,.014)
        dial('white',x+.005*sign,y-.031,.002,.017,.015)
        paint('white',np.array([[-.039,-.028],[.002,-.003],[-.002,.003]])+[x,y],.016,'needle')
        paint('button',np.array(circle(.007,10))+[x,y],.017,'needle')

    # Round 380 mm wheel, silver Y and two banks of multifunction switches.
    def wheel(part):
        return turn(part,rx=-tilt,at=centre)

    def rotating(tone,part):
        add(tone,wheel(part),False,'steering wheel')

    ring = [[((.174+r)*np.cos(a),(.174+r)*np.sin(a),z) for r,z in circle(.016,8)]
            for a in np.linspace(0,2*np.pi,45)]
    rotating('leather',two(sheet(np.array(ring),True)))
    rotating('dash',turn(pad((.179,.136,.071),.54,20,9),at=(0,-.003,-.003)))
    rotating('dash',two(sheet(np.array([[(x,y,z) for x in (-w,w)]
                    for w,y,z in ((.084,-.024,.024),(.053,-.082,.014),(.025,-.164,.008),
                                  (.025,-.164,-.01),(.073,-.032,-.022))]))))
    for sign in (-1,1):
        def spoke(tone,path,width,depth):
            rotating(tone,sweep([(sign*x,y,z) for x,y,z in path],box(width,depth),up=(0,0,1)))

        spoke('dash',[(.065,0,0),(.127,.003,0),(.174,.008,0)],.072,.028)
        spoke('steel',[(.089,.044,.015),(.092,-.026,.021),(.056,-.082,.014),(.026,-.164,.008)],.012,.010)
        spoke('steel',[(.096,.004,.015),(.139,0,.015)],.077,.005)
        for y in (-.026,-.008,.010,.028):
            spoke('button',[(.099,y,.019),(.135,y,.019)],.015,.004)
            spoke('light',[(.112,y,.022),(.122,y,.022)],.003,.002)
        add('dash',wheel(turn(pad((.145,.024,.027),.36,10,5),at=(sign*.126,.018,-.084))),False,'stalk')
    add('dash',wheel(sweep([(0,0,-.27),(0,0,-.03)],circle(.063,16))),False,'column')
    badge(lambda q: wheel((q+[0,-.005,.034],None))[0],.45,frame=False,tone='steel',name='steering wheel')

    # Storage recess, electric handbrake to the left, six-speed manual.
    panel('tunnel','dash',[[(x,y,s) for x,y in ((-.132,.37),(-.118,h-.018),(-.103,h),
                                                (.103,h),(.118,h-.018),(.132,.37))]
                           for s,h in ((.57,.72),(.735,.714),(.82,.605),(1.28,.605),(1.66,.57),(1.68,.39))])
    def horizontal(name,tone,x,y,s,w,l):
        panel(name,tone,[[(x+dx,y,s+ds) for dx in (-w/2,w/2)] for ds in (-l/2,l/2)])

    horizontal('cup holder','hole',.018,.607,.885,.137,.122)
    soft('hand brake','black',(-.079,.611,.89),(.037,.018,.058))
    horizontal('cup holder','red glow',-.079,.621,.88,.015,.004)
    horizontal('cup holder','steel',0,.607,1.052,.187,.193)
    horizontal('cup holder','black',0,.609,1.052,.168,.176)
    panel('gaiter','leather',[[(x,y,s+z) for x,z in circle(r,14)]
                             for r,y,s in ((.082,.609,1.052),(.055,.645,1.045),(.018,.694,1.028))],wrap=True)
    soft('lever','steel',(0,.701,1.028),(.039,.039,.039))
    soft('lever','gloss',(0,.739,1.028),(.062,.072,.067),e=.68)
    soft('lever','steel',(0,.771,1.028),(.043,.009,.045),e=.79)
    soft('arm rest','leather',(0,.656,1.445),(.207,.164,.368))
    for x in (-.48,-.363,-.25):
        soft('pedal','dash light',(x,.505,.564),(.064,.096,.022),.42)
    panel('floor','lining',inset([[(x,y,s) for x in (-.84,-.55,0,.55,.84)]
                for s,y in ((.36,.82),(.44,.51),(.62,.38),(1.97,.38),(2.23,.49),(2.46,.79),(3.19,.79))]))

    # Raised bolsters around darker seat inserts, five adjustable restraints.
    soft('seat','dash',(.375,.487,1.248),(.435,.212,.453),both=True)
    soft('seat','cloth',(.375,.617,1.23),(.453,.144,.504),.09,True)
    soft('seat','cloth',(.375,.945,1.512),(.453,.634,.155),.23,True)
    for x in (.188,.562):
        soft('seat','leather',(x,.657,1.233),(.113,.124,.463),.09,True,.59)
        soft('seat','leather',(x,.953,1.449),(.121,.541,.177),.23,True,.55)
    soft('rear seat','leather',(0,.642,2.13),(1.383,.182,.473),.09)
    soft('rear seat','leather',(0,.938,2.393),(1.375,.555,.176),.25)
    for x,y,s,name in ((.375,1.341,1.579,'head rest'),(.45,1.295,2.458,'rear head rest'),
                       (0,1.256,2.458,'rear head rest')):
        soft(name,'leather',(x,y,s),(.235,.181,.137),.12,bool(x),.48)
        for dx in (-.061,.061):
            add('steel',sweep([(x+dx,y-.164,s),(x+dx,y-.066,s)],circle(.006,6),up=(0,0,1)),bool(x),name)
    panel('shelf','lining',inset([[(x,1.071,s) for x in (-.74,0,.74)] for s in (2.46,2.85,3.21)]))

    # Inward faces follow the fitted shell, leaving all glazing clear.
    for key in ('body','trim','gap'):
        if key not in region:
            continue
        p,t = region[key][:2]
        x,y,s = p[t].mean(1).T
        keep = (s>.31) & (s<3.31) & ((y>1.01) | ((x>.55) & (y>.37)))
        keep &= ~((y<1.01) & (s>.51) & (s<2.16))
        if keep.any():
            q,tri = patch(p,t[keep,::-1])[:2]
            add('button' if key=='gap' else 'roof lining',(inset(q,.024),tri),True,'lining')

    for start,end in ((.498,1.593),(1.619,2.49)):
        rows = []
        for s in np.linspace(start,end,18):
            top = 1.054+.047*(s-.49)
            arm = .797+.027*(s-start)
            foot = .433+max(0,s-2.11)*1.07
            profile = [(top,.018),(top-.018,.064),(top-.118,.073),(top-.126,.077),
                       (arm+.022,.082),(arm,.155),(arm-.057,.151),(arm-.091,.08),
                       (.563,.077),(.425,.064)]
            rows.append([(c.half(s,max(y,foot))-d,max(y,foot),s) for y,d in profile])
        card = inset(rows)
        for i,j,tone in ((0,2,'dash'),(2,3,'steel dark'),(3,6,'leather'),(6,9,'button')):
            panel('door card',tone,card[:,i:j+1],True)
        for edge in (card[0],card[-1]):
            panel('door card','dash',[edge,inset(edge+[.105,0,0])],True)
        s = start+.35
        y = .978+.047*(s-.49)
        x = c.half(s,y)-.079
        soft('door pull','hole',(x,y,s),(.026,.065,.179),both=True)
        add('steel',sweep([(x-.01,y+.016,s-.066),(x-.026,y-.009,s-.035),
                           (x-.024,y-.012,s+.052),(x-.009,y,s+.071)],circle(.009,7)),True,'door pull')
        soft('door switch','black',(.765,.823,s+.112),(.052,.019,.124),both=True)
        soft('speaker','dash',(.797,.574,start+.165),(.035,.165,.169),both=True,e=.86)
    panel('belt','lining',inset([[(x,y,s+ds) for ds in (-.023,.023)]
            for x,y,s in ((.68,1.363,1.673),(.743,1.022,1.633),(.713,.453,1.623))],.037),True)
    soft('inside mirror','dash',(0,1.361,.988),(.243,.078,.049))
    soft('inside mirror','steel',(0,1.361,1.012),(.22,.061,.009))
    soft('inside mirror','dash',(0,1.41,.958),(.041,.115,.05),-.48)
    soft('sun visor','roof lining',(.354,1.466,1.157),(.436,.032,.151),.24,True)
    soft('roof console','button',(0,1.489,1.171),(.17,.055,.214),.21)
