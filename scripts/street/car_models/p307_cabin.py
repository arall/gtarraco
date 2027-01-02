"""307 five-door. Wheel, vents and centre stack from cabin.jpg.
Depths, instruments, seating, tunnel, rear doors and solid roof trim are estimates.
"""
import numpy as np

import p307 as c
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

    # Raised centre stack, falling away towards the end vents.
    rows = []
    for x in np.linspace(-.738,.738,41):
        h = .986-.034*(x/.738)**4+.019*np.clip((.22-abs(x))/.081,0,1)
        section = [(.76,.14),(.903,.217),(h,.355),(h,.428),(h-.009,face(h-.009)),
                   (.64,face(.64)),(.586,.502),(.57,.26),(.76,.14)]
        rows.append([(x,y,s) for y,s in section])
    dash = inset(rows)
    panel('dashboard','dash light',dash[:,:5])
    panel('dashboard','dash',dash[:,4:])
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
    # Separate red display pod set back towards the windscreen.
    cushion('column','dash',(0,1.014,.345),(.209,.077,.136))
    cushion('column','hole',(0,1.025,.414),(.182,.046,.012))
    cushion('column','red glow',(0,1.025,.421),(.133,.031,.005))
    oval('steel',0,.807,.245,.372,.002,.24)
    for sign in (-1,1):
        oval('button',sign*.067,.956,.086,.031,.004,.45)
        oval('steel',sign*.642,.868,.132,.098,.003,.24)
        # Paired centre outlets and the wider single vents at each end.
        for x,y,w in ((sign*.058,.889,.117),(sign*.642,.868,.126)):
            oval('hole',x,y,w-.011,.082,.005,.23)
            for i in range(-2,3):
                bar('dash light',x,y+i*.015,w-.019-.005*i*i,.003,.006)
            bar('steel',x,y,.034,.006,.007)
    mark('red glow',[(-.021,.94),(.021,.94),(0,.974)],.008)
    mark('white',[(-.008,.947),(.008,.947),(0,.96)],.009)
    oval('black',0,.734,.209,.027,.004,.27)
    oval('black',0,.779,.209,.071,.004)
    bar('hole',0,.795,.154,.005,.006)
    bar('screen',0,.776,.093,.017,.006)
    for i in range(6):
        bar('button',.025*(i-2.5),.756,.021,.01,.007)
    oval('black',0,.671,.208,.089,.004,.32)
    for x in (-.063,0,.063):
        y = .675-.013*(x==0)
        oval('light',x,y,.057,.057,.005,1)
        add('button',turn(sweep([(0,0,0),(0,0,.023)],circle(.025,14)),
                          rx=-.235,at=(x,y,face(y)+.004)),False,'knob')
        cushion('knob','light',(x,y+.015,face(y)+.026),(.004,.014,.005))

    # Recessed dark clocks beneath a single rounded brow.
    hood = []
    for u in np.linspace(-1,1,25):
        h = .923+.158*np.sqrt(1-u**2)
        hood.append([(mid+.186*u,y,s) for y,s in ((.946,.321),(h,.432),(h,.536),
                                                   (h-.009,.551),(h-.018,.46))])
    panel('column','dash',inset(hood))
    oval('black',mid,.957,.353,.194,.004,.87,'dials')
    for sign in (-1,0,1):
        x = mid+sign*.098
        r,y = (.063,.953) if sign else (.033,1.007)
        oval('steel',x,y,2*r,2*r,.006,1,'dials')
        oval('dash',x,y,1.89*r,1.89*r,.007,1,'dials')
        for i,a in enumerate(np.linspace(-2.12,2.12,37 if sign else 11)):
            d = np.array([np.sin(a),np.cos(a)])
            tick = np.array(box(.002,.007 if i%3==0 else .003))
            mark('red glow' if sign<0 and i>=32 else 'white',
                 tick@np.array([[d[1],-d[0]],d])+d*r*.79+[x,y],.009,'dials')
        if sign:
            oval('dash',x,y-.034,.079,.035,.008,1,'dials')
        mark('red glow',[[x-.74*r,y-.29*r*(sign+1)/2],[x,y+.002],[x,y-.002]],.011,'needle')
        oval('black',x,y,.013,.013,.012,1,'needle')
    oval('screen',mid,.948,.05,.028,.01,.3,'dials')

    # Broad rounded horn pad and short horizontal spokes. Stalks stay fixed.
    def wheel(part):
        return turn(part,rx=-tilt,at=centre)

    def rotating(tone,part):
        add(tone,wheel(part),False,'steering wheel')

    ring = [[((.169+r)*np.cos(a),(.169+r)*np.sin(a),z) for r,z in circle(.016,8)]
            for a in np.linspace(0,2*np.pi,45)]
    rotating('leather',two(sheet(np.array(ring),True)))
    p,t = pad((.244,.174,.071),.64,20,10)
    p[:,0] *= .88+3.8*p[:,1]
    rotating('dash',(p+[0,-.008,0],t))
    rotating('dash',turn(pad((.056,.099,.033),.45,10,6),at=(0,-.122,0)))
    for sign in (-1,1):
        rotating('dash',turn(pad((.102,.067,.04),.49,10,6),at=(sign*.122,.012,0)))
        add('black',wheel(turn(pad((.155,.029,.033),.43,10,5),
                               at=(sign*.124,.022,-.091))),False,'stalk')
    add('dash',wheel(sweep([(0,0,-.295),(0,0,-.025)],circle(.059,14))),False,'column')
    badge(lambda q: wheel((q+[0,.004,.036],None))[0],.36,frame=False,tone='steel',name='steering wheel')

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
    cushion('lever','steel',(0,.647,.929),(.045,.012,.046),e=.86)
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

    pillar = min(c.JOINTS['B'],key=lambda p: abs(p[1]-.86))[0]
    for start,end in ((.437,pillar-.012),(pillar+.012,2.252)):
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
        s = start+(.21 if start > pillar else .31)
        y = .805+.032*s
        x = c.half(s,y)-.071
        cushion('door pull','steel',(x+.006,y,s),(.035,.081,.164),both=True,e=.62)
        cushion('door pull','hole',(x,y,s),(.032,.067,.143),both=True,e=.73)
        cushion('door pull','steel',(x-.016,y-.008,s),(.022,.026,.104),both=True)
        cushion('speaker','black',(c.half(start+.14,.493)-.07,.493,start+.14),(.041,.153,.16),both=True,e=.9)
    panel('belt','lining',inset([[(x,y,s+ds) for ds in (-.022,.022)]
          for x,y,s in ((.673,1.234,pillar+.1),(.722,.916,pillar+.05),(.711,.364,pillar+.04))],.037),True)
    cushion('inside mirror','dash',(0,1.218,.847),(.223,.071,.044))
    cushion('inside mirror','steel',(0,1.218,.869),(.205,.056,.009))
    cushion('inside mirror','dash',(0,1.25,.819),(.032,.075,.032),-.53)
    cushion('sun visor','roof lining',(.336,1.39,1.13),(.416,.03,.148),.248,True)
    cushion('roof console','button',(0,1.315,1.062),(.136,.045,.168),.216)
