"""C4 I. Controls from alt.jpg at 800 x 600; depths, seats and unseen trim
estimated from the Fiesta cabin template and C4 shell."""
import numpy as np

import c4i as c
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
    for x in np.linspace(-.775,.775,41):
        h = .964-.023*(x/.775)**4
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
    # Console on the sloping fascia, centred at u=494 in the photograph.
    def strip(tone,u,v,w,h,z):
        bar(tone,(u-494)*.00135,.923-(v-252)*.00134,w*.00135,h*.00134,z)

    strip('button',494,321,214,135,.002)
    for u in (448,541,22,966):
        strip('light',u,273,93,34,.003)
        strip('hole',u,273,90,31,.004)
        for v in (264,271,278,285):
            strip('button',u,v,88,2,.006)
        strip('steel',u,273,17,4,.007)
    strip('hole',494,338,137,76,.004)
    strip('orange',494,320,96,19,.006)
    strip('button',494,337,146,7,.008)
    oval('red glow',.126,.810,.025,.025,.006,1)
    mark('white',[(.119,.806),(.133,.806),(.126,.817)],.008)
    oval('black',-.126,.810,.025,.025,.006,1)
    strip('black',494,453,184,123,.003)
    strip('hole',494,432,136,5,.005)
    for i in range(6):
        oval('light',(i-2.5)*.017,.657,.009,.009,.006,1)
    for x in (-.068,0,.068):
        oval('button',x,.601,.056,.056,.005,1)
        oval('dash',x,.601,.048,.048,.007,1)
        bar('white',x,.618,.003,.009,.009)

    # High, wide speedometer hood (312 px) with a 130 px pale LCD.
    cushion('column','dash',(0,.986,.372),(.433,.081,.193),e=.68)
    cushion('column','black',(0,.986,.458),(.394,.056,.035),e=.62)
    cushion('dials','light',(0,.986,.476),(.181,.036,.006))
    cushion('column','dash',(mid,.940,.568),(.168,.067,.142),e=.58)
    cushion('dials','screen',(mid,.943,.634),(.137,.034,.014))
    cushion('dials','orange',(mid,.943,.641),(.102,.014,.004))

    # Only the rim and its two rear spokes turn behind the control pod.
    def wheel(part):
        return turn(part,rx=-tilt,at=centre)

    def rotating(tone,part):
        add(tone,wheel(part),False,'steering wheel')

    ring = [[((.169+r)*np.cos(a),(.169+r)*np.sin(a),z) for r,z in circle(.016,8)]
            for a in np.linspace(0,2*np.pi,45)]
    rotating('leather',two(sheet(np.array(ring),True)))
    def fixed(tone,at,size,e=.5):
        add(tone,wheel(turn(pad(size,e,12,6),at=at)),False,'column')

    fixed('dash',(0,-.009,.008),(.217,.159,.064),.74)
    fixed('leather',(0,-.006,.031),(.163,.143,.031),.76)
    for sign in (-1,1):
        rotating('dash',turn(pad((.132,.052,.043),.53,10,6),at=(sign*.104,0,-.018)))
        fixed('black',(sign*.088,.004,.029),(.031,.090,.021))
        for y in (-.018,.008,.034):
            fixed('button',(sign*.088,y,.040),(.022,.015,.004))
        add('black',wheel(turn(pad((.155,.029,.033),.43,10,5),
                               at=(sign*.124,.022,-.091))),False,'stalk')
    add('dash',wheel(sweep([(0,0,-.295),(0,0,-.025)],circle(.059,14))),False,'column')
    badge(lambda q: wheel((q+[0,.015,.047],None))[0],.36,frame=False,tone='steel',name='column')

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
    cushion('seat','cloth',(.36,.794,1.455),(.439,.594,.151),.228,True)
    for x in (.181,.539):
        cushion('seat','dash',(x,.547,1.09),(.095,.109,.445),.095,True,.61)
        cushion('seat','dash',(x,.792,1.400),(.109,.504,.157),.228,True,.59)
    cushion('rear seat','cloth',(0,.522,2.029),(1.308,.17,.456),.095)
    cushion('rear seat','cloth',(0,.799,2.275),(1.299,.544,.164),.254)
    for x,y,s,name in ((.36,1.184,1.535,'head rest'),(.421,1.145,2.349,'rear head rest')):
        cushion(name,'dash',(x,y,s),(.214,.159,.122),.14,True,.52)
        for dx in (-.056,.056):
            add('steel',sweep([(x+dx,y-.139,s),(x+dx,y-.063,s)],circle(.006,6),up=(0,0,1)),True,name)
    panel('shelf','lining',inset([[(x,.971,s) for x in (-.699,0,.699)] for s in (2.327,2.63,2.916)]))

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

    b = np.asarray(c.JOINTS['B'])
    b = b[b[:,1].argsort()]
    split = np.interp(.72,b[:,1],b[:,0])
    for start,end in ((.437,split-.012),(split+.012,2.352)):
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
            panel('door card','dash',[edge,inset(edge+[.095,0,0],margin=.03)],True)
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
    cushion('sun visor','roof lining',(.336,1.294,1.04),(.416,.03,.148),.248,True)
    cushion('roof console','button',(0,1.315,1.062),(.136,.045,.168),.216)
