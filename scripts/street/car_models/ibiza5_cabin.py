"""KJ 2018, console and driver photographs. Depths, rear trim and seat backs estimated."""
import numpy as np

import ibiza5 as c
from parts import box, circle, pad, sheet, sweep, turn


def build(add, two, aside, over, badge, region, IN, patch):
    centre, tilt = c.STEERING
    mid = centre[0]

    def inside(points, clearance=.021):
        rows = np.array(points, float)
        p = rows.reshape(-1, 3)
        for _ in range(8):
            d = c.body(*p.T) + clearance
            out = d > .00005
            if not out.any():
                break
            p[out] -= d[out, None]*c.normal(p[out])
        return rows

    def panel(name, tone, rows, both=False, wrap=False):
        add(tone, two(sheet(inside(rows), wrap)), both, name)

    def solid(name, tone, at, size, rx=0, both=False, e=.42):
        p,t = turn(pad(size,e,12,6), rx=rx, at=at)
        add(tone, (inside(p),t), both, name)

    def face(y):
        return .55 + .22*(.89-y)

    width = min(c.half(.54,.914)-.046, .785)
    dash = []
    for x in np.linspace(-width,width,39):
        h = .986-.026*(x/width)**4
        dash.append([(x,y,s) for y,s in ((.68,.23),(.893,.312),(h,.435),
                     (.952,face(.952)),(.858,face(.858)),(.592,face(.592)),(.55,.38),(.68,.23))])
    dash = inside(dash)
    panel('dashboard','dash light',dash[:,:5])
    panel('dashboard','dash',dash[:,4:])
    for edge in (dash[0],dash[-1]):
        panel('column','dash',[edge,np.tile(edge.mean(0),(len(edge),1))])

    def mark(tone, xy, z, name='glove box'):
        x,y = np.asarray(xy).T
        p = inside(np.column_stack((x,y,face(y)+z)))
        t = np.array([(0,i,i+1) for i in range(1,len(p)-1)])
        add(tone,two((p,t)),False,name)

    def bar(tone,x,y,w,h,z,name='glove box'):
        mark(tone,np.array(box(w,h))+[x,y],z,name)

    def disc(tone,x,y,r,z,name='dials'):
        mark(tone,np.array(circle(r,24))+[x,y],z,name)

    # Console view at 1008 px: 230 px vent pair, 199 to 134 px tapered bezel.
    scale = .00148
    def console(tone, points, z):
        mark(tone,[(scale*(u-520),.902-scale*(v-290)) for u,v in points],z)

    console('black',[(410,315),(998,301),(960,353),(586,421),(451,421)],.002)
    for side in (-1,1):
        for x,w in ((side*.091,.148),(side*(width-.111),.149)):
            bar('button',x,.902,w+.009,.056,.004)
            bar('hole',x,.902,w,.046,.005)
            for dy in (-.014,0,.014):
                bar('steel',x,.902+dy,w-.008,.002,.006)
            bar('button',x,.902,.034,.009,.007)
    bar('button',0,.902,.033,.034,.006)
    mark('red glow',[(-.008,.896),(.008,.896),(0,.911)],.007)
    console('steel',[(419,321),(618,321),(609,398),(586,421),(451,421),(430,397)],.004)
    console('hole',[(422,324),(615,324),(606,397),(585,418),(452,418),(433,396)],.005)
    console('screen',[(460,328),(580,328),(580,402),(460,402)],.006)
    for y in (.752,.821):
        bar('light',0,y,.156,.002,.007)
    for side in (-1,1):
        for x,y,r in ((side*.106,.794,.01),(side*.069,.659,.016)):
            disc('steel',x,y,r,.009,'knob')
            disc('black',x,y,r-.003,.011,'knob')
        for y in (.744,.763,.815,.834):
            bar('white',side*.106,y,.008,.003,.009)
    for x in np.linspace(-.082,.082,9):
        bar('red glow',x,.678,.009,.004,.006)
    bar('screen',0,.659,.084,.021,.006)

    # Driver crop: 110 px clocks, centres 191 px apart.
    hood = []
    for u in np.linspace(-1,1,25):
        h = .901+.132*np.sqrt(1-u**4)
        hood.append([(mid+.184*u,y,s) for y,s in ((.949,.398),(h,.487),
                     (h,.582),(h-.011,.597),(h-.019,.521))])
    panel('column','dash',hood)
    bar('black',mid,.914,.35,.146,.009,'dials')
    bar('screen',mid,.924,.052,.078,.011,'dials')
    for side in (-1,1):
        x,y = mid+side*.081,.924
        disc('steel',x,y,.048,.011)
        disc('dials',x,y,.046,.012)
        for i,a in enumerate(np.linspace(-2.45,2.45,31)):
            d = np.array([np.sin(a),np.cos(a)])
            tick = np.array(box(.0015,.006 if i%3==0 else .003))
            mark('white',tick@np.array([[d[1],-d[0]],d])+d*.041+[x,y],.013,'dials')
        mark('red glow',[(x-.039,y-.009),(x,y+.002),(x,y-.002)],.015,'needle')
        disc('button',x,y,.006,.016,'needle')

    def wheel(part):
        return turn(part,rx=-tilt,at=centre)

    def spoke(tone,at,size):
        add(tone,wheel(turn(pad(size,.45,12,6),at=at)),False,'steering wheel')

    # 292 × 274 px, flattened lower arc and split bright lower spoke.
    ring = [[((.166+r)*np.cos(a),max(.166*np.sin(a),-.144)+r*np.sin(a),z)
             for r,z in circle(.019,10)] for a in np.linspace(0,2*np.pi,49)]
    add('leather',wheel(two(sheet(np.array(ring),True))),False,'steering wheel')
    p,t = pad((.193,.128,.074),.55,20,10)
    p[:,0] *= .89+2.4*p[:,1]
    add('dash',wheel((p+[0,-.009,0],t)),False,'steering wheel')
    spoke('hole',(0,-.099,0),(.079,.096,.03))
    for side in (-1,1):
        spoke('dash',(side*.119,.001,0),(.101,.047,.036))
        spoke('button',(side*.12,.001,.018),(.055,.027,.006))
        strip = sweep([(side*.025,-.14,.016),(side*.058,-.051,.016)],circle(.003,6),up=(0,0,1))
        add('steel',wheel(strip),False,'steering wheel')
        add('black',wheel(turn(pad((.158,.028,.03),.45,10,6),
            at=(side*.133,.018,-.099))),False,'stalk')
    add('dash',wheel(sweep([(0,0,-.28),(0,0,-.024)],circle(.052,12))),False,'column')
    badge(lambda q: wheel((q+[0,0,.037],None))[0],.36,frame=False,tone='steel',name='steering wheel')

    panel('floor','lining',[[(x,y,s) for x in (-width,-.5,0,.5,width)]
          for s,y in ((.25,.71),(.48,.31),(1.85,.31),(2.25,.65),(2.91,.68))])
    for dx in (-.116,0,.116):
        solid('pedal','button',(mid+dx,.411,.464),(.062,.087,.025),.42)
    panel('tunnel','dash',[[(x,y,s) for x,y in ((-.116,.306),(-.095,h),(.095,h),(.116,.306))]
          for s,h in ((.55,.619),(.636,.613),(.74,.466),(1.446,.466),(1.55,.31))])
    panel('gaiter','leather',[[(x,y,s+z) for x,z in circle(r,12)]
          for r,y,s in ((.072,.467,.975),(.043,.51,.967),(.017,.559,.95))],wrap=True)
    solid('lever','black',(0,.585,.95),(.053,.081,.058),e=.72)
    solid('lever','steel',(0,.624,.95),(.042,.009,.044),e=.85)
    solid('hand brake','black',(-.049,.507,1.246),(.038,.038,.289),.33)
    solid('cup holder','hole',(.046,.466,1.255),(.083,.012,.092),e=.94)

    seat = abs(mid)
    solid('seat','dash',(seat,.41,1.153),(.441,.19,.425),both=True)
    solid('seat','cloth',(seat,.503,1.13),(.45,.141,.484),.09,True)
    solid('seat','cloth',(seat,.785,1.362),(.45,.595,.144),.23,True)
    for dx in (-.188,.188):
        solid('seat','dash',(seat+dx,.543,1.138),(.104,.111,.45),.09,True)
        solid('seat','dash',(seat+dx,.796,1.306),(.11,.52,.152),.23,True)
    for i in range(-2,3):
        panel('seat','red glow' if i==0 else 'button',
              [[(seat+x,.574-.09*z,1.13+z) for x in (-.027,.027)]
               for z in (.021*i-.006,.021*i+.006)],True)
    solid('rear seat','cloth',(0,.511,2.004),(1.32,.166,.46),.09)
    solid('rear seat','cloth',(0,.796,2.254),(1.32,.561,.157),.22)
    for name,x,y,s in (('head rest',seat,1.17,1.438),('rear head rest',.416,1.14,2.33)):
        solid(name,'dash',(x,y,s),(.218,.171,.126),.15,True)
        for dx in (-.055,.055):
            add('steel',sweep([(x+dx,y-.131,s),(x+dx,y-.064,s)],circle(.006,6),up=(0,0,1)),True,name)
    panel('shelf','lining',[[(x,.954,s) for x in (-.684,0,.684)] for s in (2.31,c.BASE,2.94)])

    for key in ('body','trim','gap'):
        if key not in region:
            continue
        p,t = region[key][:2]
        x,y,s = p[t].mean(1).T
        keep = (s>.33)&(s<c.BASE+.47)&((y>.916)|((x>.56)&(y>.306)&((s<.44)|(s>2.11))))
        if keep.any():
            q,tri = patch(p,t[keep,::-1])[:2]
            add('button' if key=='gap' else 'roof lining',(inside(q,.024),tri),True,'lining')

    for left,right in ((c.A,c.B),(c.B,c.C)):
        rows = []
        for f in np.linspace(.012,.988,16):
            row = []
            for y,d in ((.922,.022),(.892,.067),(.719,.083),(.695,.146),(.64,.14),(.596,.068),(.341,.055)):
                s = (1-f)*np.interp(y,left[:,1],left[:,0])+f*np.interp(y,right[:,1],right[:,0])
                row.append((c.half(s,y)-d,y,s))
            rows.append(row)
        card = inside(rows)
        for i,j,tone in ((0,2,'dash'),(2,4,'cloth'),(4,6,'button')):
            panel('door card',tone,card[:,i:j+1],True)
        for edge in (card[0],card[-1]):
            lip = edge.copy()
            lip[:,0] = c.half(edge[:,2],edge[:,1])-.015
            panel('door card','dash',[edge,lip],True)
        s = left[3,0]+.298
        x = c.half(s,.8)-.08
        solid('door pull','hole',(x,.8,s),(.035,.062,.149),both=True)
        solid('door pull','steel',(x-.018,.803,s),(.015,.019,.112),both=True)
    solid('inside mirror','dash',(0,1.227,.913),(.235,.064,.043))
    solid('inside mirror','steel',(0,1.227,.935),(.219,.052,.008))
    solid('inside mirror','dash',(0,1.265,.891),(.03,.082,.032),-.51)
    solid('sun visor','roof lining',(.35,1.319,1.145),(.447,.032,.159),.23,True)
