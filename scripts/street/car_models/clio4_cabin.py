"""Clio IV red interior. Depths, pedal box, seats and rear trim are estimates."""
import numpy as np

import clio4 as c
from parts import box, circle, pad, sheet, sweep, turn


def build(add, two, aside, over, badge, region, IN, patch):
    centre, tilt = c.STEERING
    mid, height, station = centre

    def inset(rows, margin=.019):
        rows = np.array(rows, float)
        p = rows.reshape(-1, 3)
        for _ in range(7):
            d = c.body(*p.T) + margin
            out = d > .00005
            if not out.any():
                break
            p[out] -= d[out, None]*c.normal(p[out])
        return rows

    def panel(name, tone, rows, both=False, wrap=False):
        add(tone, two(sheet(inset(rows), wrap)), both, name)

    def soft(name, tone, at, size, rx=0, both=False, e=.42):
        p, t = turn(pad(size, e, 10, 6), rx=rx, at=at)
        add(tone, (inset(p), t), both, name)

    def face(y):
        return station-.271+.24*(height-y)

    # Rolled red fascia with an open shelf on the passenger side.
    rows = []
    for x in np.linspace(-.762,.762,39):
        h = .983-.023*(x/.762)**4
        tray = .084*np.clip((.216-abs(x-.409))/.05,0,1)
        section = [(.74,.195),(.9,.31),(h,.413),(h,.477),(.945,face(.945)),
                   (.796,face(.796)),(.781,face(.781)-tray),(.715,face(.715)-tray),
                   (.703,face(.703)),(.59,face(.59)),(.541,.378),(.74,.195)]
        rows.append([(x,y,s) for y,s in section])
    dash = np.array(rows)
    for i,j,tone in ((0,2,'dash'),(2,5,'red'),(5,11,'dash')):
        panel('dashboard',tone,dash[:,i:j+1])
    for end in (dash[0],dash[-1]):
        panel('column','dash',[end,np.tile(end.mean(0),(len(end),1))])

    def mark(tone, xy, z, name='glove box'):
        x,y = np.asarray(xy).T
        p = np.column_stack((x,y,face(y)+z))
        t = np.array([(0,i,i+1) for i in range(1,len(p)-1)])
        add(tone,two((inset(p),t)),False,name)

    def oval(tone,x,y,w,h,z,e=.45,name='glove box'):
        q = np.array(circle(1,20))
        mark(tone,np.sign(q)*abs(q)**e*[w/2,h/2]+[x,y],z,name)

    def bar(tone,x,y,w,h,z):
        mark(tone,np.array(box(w,h))+[x,y],z)

    # 423 x 526 px stack. The display occupies 56% of its width.
    oval('steel',0,.771,.298,.371,.004)
    oval('black',0,.771,.289,.363,.006)
    oval('button',0,.936,.082,.023,.008)
    mark('red glow',[(-.025,.93),(-.013,.93),(-.019,.942)],.01)
    oval('screen',0,.855,.168,.098,.009,.18)
    bar('light',0,.814,.161,.009,.011)
    for x in (-.038,0,.038):
        bar('button',x,.843,.034,.016,.011)
        mark('white',[(x-.003,.839),(x-.003,.847),(x+.004,.843)],.013)
    for sign in (-1,1):
        x = sign*.654
        oval('steel',x,.868,.102,.102,.004,1)
        oval('hole',x,.868,.091,.091,.006,1)
        mark('steel',np.array(box(.078,.006))@np.array([[.86,.5],[-.5,.86]])+[x,.868],.008)
        x = sign*.058
        oval('button',x,.744,.114,.061,.008)
        oval('hole',x,.744,.109,.056,.01)
        for dy in (-.014,0,.014):
            bar('dash',x,.744+dy,.1,.002,.012)
        bar('steel',x,.744,.027,.004,.014)
        for x,y,r in ((sign*.079,.648,.027),(sign*.102,.885,.012)):
            oval('steel',x,y,2*r,2*r,.009,1)
            add('button',turn(sweep([(0,0,0),(0,0,.014)],circle(r-.003,14)),
                              rx=-.235,at=(x,y,face(y)+.01)),False,'knob')
    for y in (.637,.655):
        for x in (-.028,0,.028):
            bar('button',x,y,.024,.015,.01)

    # Twin pods behind the horizontal digital speed window.
    cy = height+.048
    hood = []
    for u in np.linspace(-1,1,25):
        h = cy+.126*np.sqrt(1-u**4)
        hood.append([(mid+.183*u,y,s) for y,s in ((.963,.393),(h,.465),
                     (h,.561),(h-.009,.582),(h-.018,.523))])
    panel('column','red',np.array(hood)[:,:4])
    panel('column','black',np.array(hood)[:,3:])
    oval('black',mid,cy,.36,.176,.005,.58,'dials')
    for sign in (-1,1):
        x = mid+sign*.101
        oval('steel',x,cy,.137,.137,.007,1,'dials')
        oval('dials',x,cy,.129,.129,.009,1,'dials')
        for i,a in enumerate(np.linspace(-2.34,2.34,25)):
            d = np.array([np.sin(a),np.cos(a)])
            tick = np.array(box(.002,.008 if i%3==0 else .004))
            mark('red glow' if i>20 else 'white',
                 tick@np.array([[d[1],-d[0]],d])+d*.054+[x,cy],.011,'dials')
        mark('red glow',[(x-.047,cy-.023),(x,cy+.002),(x,cy-.002)],.013,'needle')
    oval('steel',mid,cy,.176,.055,.015,.8,'dials')
    oval('screen',mid,cy,.168,.048,.017,.8,'dials')
    oval('white',mid,cy,.019,.027,.019,.5,'dials')
    oval('screen',mid,cy,.012,.021,.021,.5,'dials')

    def wheel(part):
        return turn(part,rx=-tilt,at=centre)

    def rotating(tone,part):
        add(tone,wheel(part),False,'steering wheel')

    ring = [[((.169+r)*np.cos(a),(.169+r)*np.sin(a),z) for r,z in circle(.016,8)]
            for a in np.linspace(0,2*np.pi,45)]
    rotating('leather',two(sheet(np.array(ring),True)))
    p,t = pad((.198,.163,.071),.53,18,9)
    p[:,0] *= .84+2.45*p[:,1]
    rotating('dash',(p+[0,-.021,0],t))
    rotating('steel',turn(pad((.056,.095,.029),.45,10,6),at=(0,-.121,0)))
    for sign in (-1,1):
        for tone,x,y,z,size in [('black',.122,.006,0,(.105,.068,.039)),
                                ('steel',.119,.007,.018,(.04,.046,.009)),
                                ('button',.119,.007,.023,(.034,.04,.009))]:
            rotating(tone,turn(pad(size,.46,10,5),at=(sign*x,y,z)))
        add('black',wheel(turn(pad((.155,.029,.033),.43,10,5),
                               at=(sign*.124,.022,-.091))),False,'stalk')
    add('dash',wheel(sweep([(0,0,-.295),(0,0,-.025)],circle(.059,14))),False,'column')
    badge(lambda q: wheel((q+[0,-.005,.036],None))[0],.36,frame=False,tone='steel',name='steering wheel')

    panel('floor','lining',[[(x,y,s) for x in (-.79,-.52,0,.52,.79)] for s,y in
          ((.25,.73),(.32,.425),(.52,.304),(1.81,.304),(2.35,.63),(c.BASE+.35,.68))])
    for dx in (-.116,0,.105):
        soft('pedal','button',(mid+dx,.411,.435),(.064,.081,.023),.42)
    panel('tunnel','dash',[[(x,y,s) for x,y in ((-.121,.3),(-.095,h),(.095,h),(.121,.3))]
          for s,h in ((.52,.605),(.63,.582),(.742,.46),(1.41,.46),(1.52,.31))])
    panel('gaiter','leather',[[(x,y,s+z) for x,z in circle(r,12)] for r,y,s in
          ((.074,.46,.949),(.047,.513,.944),(.018,.572,.921))],wrap=True)
    soft('lever','black',(0,.611,.921),(.057,.095,.062),e=.67)
    soft('lever','steel',(0,.656,.921),(.045,.012,.046),e=.86)
    soft('hand brake','black',(0,.508,1.25),(.039,.043,.31),.37)

    soft('seat','dash',(-mid,.397,1.136),(.432,.182,.424),both=True)
    soft('seat','red',(-mid,.522,1.117),(.418,.134,.487),.095,True)
    soft('seat','cloth',(-mid,.804,1.354),(.445,.607,.152),.228,True)
    for x in (-mid-.18,-mid+.18):
        soft('seat','dash',(x,.55,1.117),(.102,.119,.466),.095,True)
        soft('seat','dash',(x,.8,1.296),(.108,.513,.154),.228,True)
    rear = c.BASE-.314
    soft('rear seat','cloth',(0,.534,rear-.24),(1.322,.172,.472),.095)
    soft('rear seat','cloth',(0,.817,rear),(1.31,.553,.169),.254)
    for name,x,s in (('head rest',-mid,1.43),('rear head rest',.427,rear+.081)):
        soft(name,'dash',(x,1.18,s),(.215,.167,.127),.14,True)
    panel('shelf','lining',[[(x,.987,s) for x in (-.72,0,.72)] for s in (rear+.06,c.BASE,c.BASE+.37)])

    for key in ('body','trim','gap'):
        if key not in region:
            continue
        p,t = region[key][:2]
        x,y,s = p[t].mean(1).T
        keep = (s>.28) & (s<c.BASE+.46) & ((y>.93) | ((x>.56) & (y>.315)))
        keep &= ~((y<.93) & (s>.46) & (s<rear-.15))
        if keep.any():
            q,tri = patch(p,t[keep,::-1])[:2]
            add('button' if key=='gap' else 'roof lining',(inset(q,.024),tri),True,'lining')

    for left,right in ((c.A,c.B),(c.B,c.C)):
        rows = []
        for u in np.linspace(.02,.98,15):
            row = []
            for y,d in ((.946,.018),(.915,.065),(.717,.083),(.701,.15),(.644,.14),(.36,.063)):
                a,b = (np.interp(y,j[:,1],j[:,0]) for j in (left,right))
                s = a+u*(b-a)
                row.append((c.half(s,y)-d,y,s))
            rows.append(row)
        card = np.array(rows)
        for i,j,tone in ((0,1,'dash'),(1,2,'red'),(2,5,'black')):
            panel('door card',tone,card[:,i:j+1],True)
        s = card[4,1,2]
        x = c.half(s,.817)-.075
        soft('door pull','hole',(x,.817,s),(.032,.073,.142),both=True)
        soft('door pull','steel',(x-.017,.81,s),(.021,.019,.103),both=True)

    soft('inside mirror','dash',(0,1.226,.893),(.225,.083,.04))
    soft('inside mirror','steel',(0,1.226,.913),(.212,.071,.009))
    soft('inside mirror','dash',(0,1.257,.855),(.038,.101,.04),-.61)
    soft('sun visor','roof lining',(.344,1.318,1.084),(.431,.031,.151),.242,True)
