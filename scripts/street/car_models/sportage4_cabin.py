"""Sportage QL. Wheel, dashboard and automatic console from cabin.jpg.
Depths, obscured instruments, seats, door and roof trim estimated.
"""
import numpy as np

import sportage4 as c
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

    # The fascia sits just ahead of the wheel and leans back at the top.
    def face(y):
        return centre[2]-.328+.23*(1.025-y)

    rows = []
    for x in np.linspace(-.803,.803,41):
        h = 1.159-.022*(x/.803)**4
        section = [(.85,.16),(1.046,.238),(h,.415),(h,.493)]
        section += [(y,face(y)) for y in (1.126,1.006,.989,.972,.712)]
        section += [(.678,.496),(.665,.302),(.85,.16)]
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

    bar('hole',.41,.983,.462,.009,.002)
    oval('hole',.429,.858,.422,.199,.002,.21)
    oval('dash',.429,.858,.416,.193,.003,.21)
    bar('button',.522,.932,.106,.019,.005)

    # Screen and upright vents share a satin surround. Reference at 750 px:
    # centre screen x=402..502, intake to 541; outer left intake x=4..81.
    oval('light',0,1.058,.356,.143,.003,.34)
    oval('black',0,1.058,.344,.132,.004,.34)
    bar('button',0,1.058,.194,.125,.005)
    bar('black',0,1.058,.177,.108,.006)
    bar('screen',0,1.058,.152,.092,.007)
    for sign in (-1,1):
        for x,w in ((.134,.060),(.687,.112)):
            x *= sign
            if w>.1:
                oval('light',x,1.057,w+.016,.145,.003,.48)
            oval('hole',x,1.057,w,.127,.005,.48)
            for i in range(-3,4):
                bar('button',x,1.057+.016*i,w-.009-.002*i*i,.005,.006)
            bar('light',x,1.057,.033,.009,.008)
        oval('light',sign*.134,.837,.025,.295,.003,.3)
    for i in range(4):
        bar('button',-.737+.031*i,.939,.029,.045,.004)
    oval('button',0,.887,.254,.171,.004,.34)
    oval('black',0,.873,.242,.129,.005,.35)
    bar('hole',0,.968,.126,.006,.006)
    mark('red glow',[(-.009,.943),(.009,.943),(0,.956)],.007)
    for y,n in ((.921,9),(.878,5),(.846,5),(.785,5)):
        for i in range(n):
            x = .022*(i-n//2)
            bar('button',x,y,.020,.023,.007)
            bar('white',x,y+.003,.009,.002,.008)
    for sign in (-1,1):
        for y,x,r in ((.923,.108,.014),(.862,.091,.027)):
            x *= sign
            oval('light',x,y,2*r,2*r,.008,1)
            add('button',turn(sweep([(0,0,0),(0,0,.018)],circle(r-.004,14)),
                              rx=-.226,at=(x,y,face(y)+.009)),False,'knob')
            oval('black',x,y,1.32*r,1.32*r,.029,1)
            bar('red glow',x,y+.008,.008,.003,.030)
    oval('light',mid+.19,.917,.040,.040,.004,1)
    oval('black',mid+.19,.917,.033,.033,.005,1)

    hood = []
    for u in np.linspace(-1,1,25):
        h = 1.013+.199*np.sqrt(1-u**4)
        hood.append([(mid+.193*u,y,face(1.10)+ds) for y,ds in
                     ((1.113,-.195),(h,-.087),(h,.048),(h-.012,.062),(h-.023,0))])
    panel('column','dash',inset(hood))
    oval('black',mid,1.084,.362,.176,.004,.61,'dials')
    for sign in (-1,1):
        for dx,r,y in ((.086,.072,1.084),):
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
    oval('screen',mid,1.116,.043,.021,.01,.3,'dials')
    oval('red glow',mid,1.116,.029,.006,.011,.3,'dials')

    # The round horn pad covers 120 of the wheel's 290 pixels.
    def wheel(part):
        return turn(part,rx=-tilt,at=centre)

    def rotating(tone,part):
        add(tone,wheel(part),False,'steering wheel')

    ring = [[((.169+r)*np.cos(a),(.169+r)*np.sin(a),z) for r,z in circle(.016,8)]
            for a in np.linspace(0,2*np.pi,45)]
    rotating('leather',two(sheet(np.array(ring),True)))
    rotating('dash',turn(pad((.16,.16,.073),.95,24,10),at=(0,-.009,0)))
    for sign in (-1,1):
        rotating('light',sweep([(sign*.066,-.031,0),(sign*.023,-.154,0)],
                               box(.028,.022),up=(0,0,1)))
        rotating('light',turn(pad((.107,.065,.039),.48,12,6),at=(sign*.109,-.005,0)))
        rotating('black',turn(pad((.071,.058,.016),.47,10,6),at=(sign*.111,-.005,.018)))
        for y in (-.022,-.004,.014):
            rotating('button',turn(pad((.055,.012,.006),.35,8,4),at=(sign*.111,y,.026)))
        add('black',wheel(turn(pad((.155,.029,.033),.43,10,5),
                               at=(sign*.124,.022,-.091))),False,'stalk')
    add('dash',wheel(sweep([(0,0,-.37),(0,0,-.025)],circle(.059,14))),False,'column')
    badge(lambda q: wheel((q+[0,-.009,.037],None))[0],.42,frame=True,tone='steel',name='steering wheel')

    panel('floor','lining',inset([[(x,y,s) for x in (-.806,-.54,0,.54,.806)]
          for s,y in ((.19,.82),(.315,.529),(.49,.371),(1.94,.371),(2.212,.49),
                      (2.47,.755),(3.24,.755))]))
    for x,w,h in ((-.545,.04,.058),(-.414,.095,.068),(-.304,.049,.149)):
        cushion('pedal','button',(x,.493,.474),(w,h,.027),.42)
    panel('tunnel','dash',[[(x,y,s) for x,y in ((-.148,.364),(-.139,h-.014),(-.127,h),
                           (.127,h),(.139,h-.014),(.148,.364))]
          for s,h in ((.51,.752),(.655,.733),(.773,.604),(1.521,.604),(1.589,.367))])
    cushion('cup holder','light',(-.047,.605,.925),(.144,.008,.234))
    cushion('cup holder','black',(-.047,.609,.925),(.128,.006,.217))
    for s in (.914,1.032):
        cushion('cup holder','hole',(.073,.605,s),(.098,.006,.103),e=.96)
    panel('gaiter','leather',[[(-.047+x,y,s+z) for x,z in circle(r,12)] for r,y,s in
          ((.059,.612,.933),(.038,.659,.915),(.017,.746,.897))],wrap=True)
    cushion('lever','steel',(-.047,.745,.897),(.04,.062,.044))
    cushion('lever','black',(-.047,.782,.891),(.079,.057,.077),e=.68)
    cushion('tunnel','leather',(0,.689,1.344),(.253,.188,.365),e=.49)

    cushion('seat','dash',(0.392,0.507,1.262),(.425,.174,.407),both=True)
    cushion('seat','cloth',(0.392,0.627,1.240),(.448,.134,.487),.095,True)
    cushion('seat','cloth',(0.392,0.909,1.468),(.439,.594,.151),.228,True)
    for x in (.213,.571):
        cushion('seat','dash',(x,.662,1.24),(.095,.109,.445),.095,True,.61)
        cushion('seat','dash',(x,.907,1.413),(.109,.504,.157),.228,True,.59)
    cushion('rear seat','cloth',(0.000,0.637,2.089),(1.308,.17,.456),.095)
    cushion('rear seat','cloth',(0.000,0.914,2.335),(1.299,.544,.164),.254)
    for x,y,s,name in ((0.392,1.299,1.537,'head rest'),(0.459,1.260,2.409,'rear head rest')):
        cushion(name,'dash',(x,y,s),(.214,.159,.122),.14,True,.52)
        for dx in (-.056,.056):
            add('steel',sweep([(x+dx,y-.139,s),(x+dx,y-.063,s)],circle(.006,6),up=(0,0,1)),True,name)
    panel('shelf','lining',inset([[(x,1.086,s) for x in (-.699,0,.699)] for s in (2.415,2.84,3.18)]))

    for key in ('body','trim','gap'):
        if key not in region:
            continue
        p,t = region[key][:2]
        x,y,s = p[t].mean(1).T
        keep = (s>.275) & (s<3.28) & ((y>1.015) | ((x>.54) & (y>.314)))
        keep &= ~((y<1.015) & (s>.447) & (s<2.32))
        if keep.any():
            q,tri = patch(p,t[keep,::-1])[:2]
            add('button' if key=='gap' else 'roof lining',(inset(q,.024),tri),True,'lining')

    b = np.asarray(c.JOINTS['B'])
    split = np.interp(.823,b[:,1],b[:,0])
    for start,end in ((.498,split-.012),(split+.012,2.412)):
        rows = []
        for s in np.linspace(start,end,16):
            top = 1.021+.032*s
            arm = .799+.026*(s-start)
            foot = .396+max(0,s-2.083)*1.22
            profile = [(top,.019),(top-.022,.06),(top-.137,.074),(arm+.013,.08),
                       (arm,.144),(arm-.051,.141),(arm-.09,.072),(.394,.062)]
            rows.append([(c.half(s,max(y,foot))-d,max(y,foot),s) for y,d in profile])
        card = inset(rows)
        for i,j,tone in ((0,2,'dash'),(2,4,'cloth'),(4,7,'button')):
            panel('door card',tone,card[:,i:j+1],True)
        for edge in (card[0],card[-1]):
            panel('door card','dash',[edge,inset(edge+[.095,0,0])],True)
        s = start+.31
        y = .938+.032*s
        x = c.half(s,y)-.071
        cushion('door pull','hole',(x,y,s),(.032,.067,.143),both=True,e=.73)
        cushion('door pull','light',(x-.016,y-.008,s),(.022,.026,.104),both=True)
        cushion('speaker','black',(.802,.579,start+.14),(.041,.153,.16),both=True,e=.9)
    panel('belt','lining',inset([[(x,y,s+ds) for ds in (-.022,.022)]
          for x,y,s in ((.673,1.395,split),(.722,1.028,split),(.711,.411,split))],.037),True)
    cushion('inside mirror','dash',(0,1.411,.953),(.223,.071,.044))
    cushion('inside mirror','steel',(0,1.411,.975),(.205,.056,.009))
    cushion('inside mirror','dash',(0,1.449,.925),(.032,.075,.032),-.53)
    cushion('sun visor','roof lining',(.336,1.494,1.121),(.416,.03,.148),.248,True)
    cushion('roof console','button',(0,1.515,1.151),(.136,.045,.168),.216)
