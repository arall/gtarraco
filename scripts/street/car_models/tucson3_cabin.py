"""Tucson TL. Front elevations from cabin.jpg scaled to 850 px wide.
Depths, seats, hidden instruments, door cards and roof trim estimated.
"""
import numpy as np

import tucson3 as c
from parts import box, circle, pad, sheet, sweep, turn


def build(add, two, aside, over, badge, region, IN, patch):
    centre, tilt = c.STEERING
    mid = centre[0]

    def inset(rows, margin=.019):
        rows = np.array(rows, float)
        p = rows.reshape(-1,3)
        for _ in range(6):
            d = c.body(*p.T)+margin
            out = d>.00005
            if not out.any():
                break
            p[out] -= d[out,None]*c.normal(p[out])
        return rows

    def panel(name, tone, rows, both=False, wrap=False):
        add(tone,two(sheet(np.asarray(rows,float),wrap)),both,name)

    def soft(name,tone,at,size,rx=0,both=False,e=.4):
        p,t = turn(pad(size,e,10,6),rx=rx,at=at)
        add(tone,(inset(p),t),both,name)

    # Centre stack spans 340..592 at the upper lip; passenger vent 782..837.
    def height(v):
        return 1.108-(v-200)*.00181

    def face(y):
        return .543+.215*(1.05-y)

    rows = []
    for x in np.linspace(-.795,.795,43):
        seam = height(np.interp(abs(x),[0,.122,.186,.277,.62,.795],[326,325,311,293,280,280]))
        top = 1.151-.026*(x/.795)**4
        section = [(.89,.19),(1.04,.29),(top,.412),(top,.497)]
        section.extend((y,face(y)) for y in (1.11,seam+.007,seam,.705))
        section.extend([(.668,.558),(.653,.31),(.89,.19)])
        rows.append([(x,y,s) for y,s in section])
    dash = inset(rows)
    for i,j,tone in ((0,5,'dash'),(5,6,'hole'),(6,10,'roof lining')):
        panel('dashboard',tone,dash[:,i:j+1])
    for edge in (dash[0],dash[-1]):
        panel('column','dash',[edge,np.tile(edge.mean(0),(len(edge),1))])

    def mark(tone,xy,z,name='glove box'):
        x,y = np.asarray(xy).T
        p = np.column_stack((x,y,face(y)+z))
        t = np.array([(0,i,i+1) for i in range(1,len(p)-1)])
        add(tone,two((p,t)),False,name)

    def oval(tone,x,y,w,h,z,e=.45,name='glove box'):
        q = np.array(circle(1,20))
        mark(tone,np.sign(q)*abs(q)**e*[w/2,h/2]+[x,y],z,name)

    def trace(tone,points,z):
        mark(tone,[((u-465)*.00187,height(v)) for u,v in points],z)

    trace('button',[(590,337),(643,319),(812,312),(812,315),(643,322)],.002)
    trace('button',[(630,347),(698,339),(682,362),(622,364)],.003)
    trace('dash light',[(633,349),(679,343),(671,359),(626,362)],.004)
    trace('light',[(340,201),(592,201),(580,269),(558,297),(535,311),
                   (395,311),(372,297),(350,269)],.002)
    trace('black',[(398,202),(532,202),(525,299),(405,299)],.004)
    oval('screen',0,height(241),.201,.103,.006,.24)
    oval('black',0,height(374),.348,.131,.002,.38)
    oval('screen',0,height(372),.193,.038,.004)
    trace('red glow',[(452,353),(458,342),(465,353)],.005)
    for v,n,step in ((284,6,.035),(295,6,.035),(392,7,.029),(405,10,.028)):
        for i in range(n):
            x = (i-(n-1)/2)*step
            mark('button',np.array(box(step-.002,.015))+[x,height(v)],.006)
            mark('light',np.array(box(.008,.002))+[x,height(v)],.007)
    for sign in (-1,1):
        def wing(tone,points,z):
            trace(tone,[(465+sign*u,v) for u,v in points],z)
        wing('light',[(330,210),(366,220),(373,275),(317,277)],.002)
        for u,v,a,b,w in ((94,214,70,118,34),(344,220,333,363,36)):
            wing('hole',[(a,v+3),(b,v),(a+w,v+52),(a-4,v+54)],.005)
            for i in range(5):
                y = v+8+i*8
                wing('dash light',[(a,y),(b-3-i,y-2),(b-3-i,y),(a,y+2)],.006)
            wing('steel',[(u-10,v+19),(u+5,v+18),(u+5,v+21),(u-10,v+22)],.007)
        for x,y,r in ((sign*.135,height(286),.016),(sign*.129,height(373),.025)):
            oval('steel',x,y,2.2*r,2.2*r,.006,1)
            add('black',turn(sweep([(0,0,0),(0,0,.017)],circle(r,14)),
                             rx=-.212,at=(x,y,face(y)+.007)),False,'knob')
    oval('steel',-.244,height(324),.046,.046,.003,1)
    oval('button',-.244,height(324),.036,.036,.005,1)

    hood = []
    for u in np.linspace(-1,1,21):
        h = 1.048+.138*np.sqrt(1-u**4)
        hood.append([(mid+.19*u,y,s) for y,s in ((1.11,.366),(h,.469),(h,.581),
                                                  (h-.01,.596),(h-.022,.496))])
    panel('column','dash',inset(hood))
    oval('black',mid,1.025,.36,.164,.005,.56,'dials')
    oval('screen',mid,1.051,.047,.055,.008,.35,'dials')
    for sign in (-1,1):
        x,y = mid+sign*.094,1.029
        oval('steel',x,y,.137,.137,.007,1,'dials')
        oval('dials',x,y,.131,.131,.008,1,'dials')
        for i,a in enumerate(np.linspace(-2.25,2.25,25)):
            d = np.array([np.sin(a),np.cos(a)])
            tick = np.array(box(.002,.008 if i%3==0 else .004))
            mark('white',tick@np.array([[d[1],-d[0]],d])+d*.056+[x,y],.01,'dials')
        mark('red glow',[(x-.045,y-.03),(x-.002,y+.002),(x+.002,y-.002)],.012,'needle')

    # Rim 48..320, airbag 115..239, split lower silver spokes.
    def wheel(part):
        return turn(part,rx=-tilt,at=centre)

    def rotate(tone,part):
        add(tone,wheel(part),False,'steering wheel')

    ring = [[((.173+r)*np.cos(a),(.173+r)*np.sin(a),z) for r,z in circle(.017,8)]
            for a in np.linspace(0,2*np.pi,45)]
    rotate('leather',two(sheet(np.array(ring),True)))
    p,t = pad((.178,.157,.074),.63,18,9)
    p[:,0] *= .92+2.4*p[:,1]
    rotate('dash',(p+[0,-.026,0],t))
    for sign in (-1,1):
        rotate('light',turn(pad((.025,.136,.029),.45,8,5),rz=-sign*.55,at=(sign*.052,-.106,0)))
        rotate('leather',turn(pad((.106,.069,.044),.48,10,5),at=(sign*.121,-.009,0)))
        for y in (-.026,-.006,.014):
            rotate('button',turn(pad((.046,.015,.009),.4,8,4),at=(sign*.115,y,.022)))
        add('black',wheel(turn(pad((.159,.028,.032),.44,10,5),
                               at=(sign*.124,.023,-.091))),False,'stalk')
    add('dash',wheel(sweep([(0,0,-.31),(0,0,-.025)],circle(.055,14))),False,'column')
    badge(lambda q: wheel((q+[0,-.004,.038],None))[0],.36,frame=False,tone='steel',name='steering wheel')

    panel('floor','lining',inset([[(x,y,s) for x in (-.795,-.52,0,.52,.795)]
          for s,y in ((.21,.83),(.323,.494),(.54,.373),(1.91,.373),(2.19,.53),
                      (2.46,.739),(3.26,.739))]))
    for x in (mid-.06,mid+.101):
        soft('pedal','button',(x,.486,.447),(.081,.094,.026),.42)
    panel('tunnel','dash',[[(x,y,s) for x,y in ((-.143,.361),(-.131,h-.012),(-.115,h),
                           (.115,h),(.131,h-.012),(.143,.361))]
          for s,h in ((.506,.701),(.624,.698),(.729,.571),(1.512,.571),(1.587,.382))])
    for x,s,w,l in ((0,.823,.212,.143),(-.052,1.012,.113,.183),(.061,1.137,.089,.211)):
        panel('cup holder','hole',[[(x+dx,.573,s+ds) for dx in (-w/2,w/2)] for ds in (-l/2,l/2)])
    panel('gaiter','leather',[[(-.052+x,y,s+z) for x,z in circle(r,12)] for r,y,s in
          ((.053,.573,1.012),(.04,.622,1.005),(.017,.671,.988))],wrap=True)
    soft('lever','black',(-.052,.711,.988),(.059,.096,.068),e=.62)
    soft('lever','steel',(-.052,.741,1.014),(.024,.034,.017))
    soft('tunnel','leather',(0,.618,1.388),(.236,.107,.286))

    seat = abs(mid)
    soft('seat','dash',(seat,.477,1.164),(.448,.198,.427),both=True)
    soft('seat','roof lining',(seat,.607,1.139),(.484,.15,.508),.095,True)
    soft('seat','roof lining',(seat,.912,1.387),(.471,.624,.163),.228,True)
    for x in (seat-.19,seat+.19):
        soft('seat','cloth',(x,.644,1.147),(.106,.122,.455),.095,True,.61)
        soft('seat','cloth',(x,.915,1.332),(.115,.531,.164),.228,True,.59)
    soft('rear seat','roof lining',(0,.624,2.063),(1.403,.18,.486),.095)
    soft('rear seat','roof lining',(0,.922,2.322),(1.382,.573,.174),.254)
    for x,y,s,name in ((seat,1.314,1.465,'head rest'),(.447,1.293,2.397,'rear head rest')):
        soft(name,'roof lining',(x,y,s),(.232,.178,.143),.14,True,.52)
        for dx in (-.06,.06):
            add('steel',sweep([(x+dx,y-.15,s),(x+dx,y-.068,s)],circle(.006,6),up=(0,0,1)),True,name)
    panel('shelf','lining',inset([[(x,1.064,s) for x in (-.721,0,.721)] for s in (2.39,2.81,3.197)]))

    for key in ('body','trim','gap'):
        if key not in region:
            continue
        p,t = region[key][:2]
        x,y,s = p[t].mean(1).T
        keep = (s>.29) & (s<3.31) & ((y>1.004) | ((x>.58) & (y>.375)))
        keep &= ~((y<1.004) & (s>.48) & (s<2.192))
        if keep.any():
            q,tri = patch(p,t[keep,::-1])[:2]
            add('button' if key=='gap' else 'roof lining',(inset(q,.024),tri),True,'lining')

    split = np.interp(.79,c.B[:,1],c.B[:,0])
    for start,end in ((.464,split-.012),(split+.012,2.387)):
        rows = []
        for s in np.linspace(start,end,16):
            top = .992+.044*s
            arm = .776+.028*(s-start)
            foot = .394+max(0,s-2.087)*1.22
            profile = [(top,.019),(top-.022,.06),(top-.137,.074),(arm+.013,.08),
                       (arm,.152),(arm-.051,.149),(arm-.09,.072),(.398,.062)]
            rows.append([(c.half(s,max(y,foot))-d,max(y,foot),s) for y,d in profile])
        card = inset(rows)
        for i,j,tone in ((0,2,'dash'),(2,4,'roof lining'),(4,7,'button')):
            panel('door card',tone,card[:,i:j+1],True)
        for edge in (card[0],card[-1]):
            panel('door card','dash',[edge,inset(edge+[.095,0,0])],True)
        s = start+.341
        y = .906+.044*s
        x = c.half(s,y)-.071
        soft('door pull','hole',(x,y,s),(.032,.067,.153),both=True,e=.73)
        soft('door pull','steel',(x-.016,y-.008,s),(.022,.026,.114),both=True)
        soft('speaker','black',(c.half(s,.556)-.067,.556,start+.159),(.041,.166,.17),both=True,e=.9)
    panel('belt','lining',inset([[(x,y,s+ds) for ds in (-.022,.022)]
          for x,y,s in ((.704,1.365,split+.09),(.765,1.023,split),(.753,.421,split))],.037),True)
    soft('inside mirror','dash',(0,1.394,.925),(.249,.079,.044))
    soft('inside mirror','steel',(0,1.394,.947),(.231,.064,.009))
    soft('inside mirror','dash',(0,1.433,.897),(.032,.092,.032),-.53)
    soft('sun visor','roof lining',(.369,1.486,1.103),(.448,.03,.159),.248,True)
    soft('roof console','button',(0,1.509,1.136),(.147,.045,.181),.216)
