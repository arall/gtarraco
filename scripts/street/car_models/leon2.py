"""SEAT Leon 1P Stylance, left flank, November 2008."""
import json
from pathlib import Path
import numpy as np
from cameras import project
from shell import Skin, surface, gradient, soft, join, inside, fair, curve, rounded

GAME = 'seat_leon_2'
L, WIDTH, H, BASE = 4.315, 1.768, 1.455, 2.578
TYRE, ARCH, RIM, FRONT_END = .305, .365, .215, -.905
STEERING, PLATES = ([-.37,.88,.87],.38), (.43,.45)
KEEP_DISTANT = {'side indicator', 'high brake light'}
CARDS = {'lamp':dict(look=(.57,0,-.82), dots=950), 'tail':dict(dots=850),
         'grille':dict(dots=900), 'wheel':dict(dots=650), 'dash':dict(dots=740),
         'cups':dict(dots=250), 'console':dict(dots=880), 'intake':dict(dots=700)}
ERRORS = {'street': {'flat lamp': 3, 'skin': 6, 'light': .085},
          'light': {'skin': 18, 'light': .034, 'badge': 16}, 'far': {'skin': 28, 'light': .025}}
path = Path(__file__)
JOINTS = json.loads(path.with_name('leon2_joints.json').read_text())['joints']
CAM = json.loads(path.with_name('leon2_cameras.json').read_text())['cameras']
VIEWS = {n: ('photos/'+n+'.jpg', [0,0,*CAM[n]['size']]) for n in ('f','r')}
DOOR_FOOT = (.286,.289)
A = np.array([(.49,.286),(.48,.43),(.48,.7),(.495,.886),(.565,1.049),(.99,1.256),(1.28,1.334)])
B = np.array([(1.442,.289),(1.46,.49),(1.44,.82),(1.475,.946),(1.535,1.342)])
C = np.array([(2.148,.308),(2.14,.48),(2.19,.57),(2.3,.65),(2.345,.996),(2.282,1.284)])
JOINT = {'A': A[:4], 'B': B[:4], 'C': C[:5]}
SHEET = np.vstack((A[:4],B[:4][::-1]))
WHOLE = np.vstack((A,B[::-1]))
REAR = np.vstack((B,[1.91,1.328],C[::-1]))

CURVES = ('roof','nose','tail','section')
SHAPE = {'front':.32,'back':.25}
roof = curve([(-.905,.65),(-.47,.793),(.18,.913),(1.09,1.337),(1.64,H),(2.18,1.424),(2.95,1.312)])
nose = curve([(.18,-.844),(.43,FRONT_END),(.64,-.858),(.78,-.53),(.95,.17)])
tail = curve([(.25,3.31),(.5,3.41),(.75,3.35),(.96,3.29),(1.32,2.919)])
section = fair([(.19,.806),(.31,.844),(.62,.884),(.79,.874),(.955,.835),(1.14,.796),(1.34,.719)])
fit = path.with_name('leon2_fit.json')
if fit.exists():
    fitted = json.loads(fit.read_text())
    for n,v in fitted['curves'].items():
        globals()[n] = globals()[n].make(v)
    SHAPE.update(fitted['shape'])

def half(s,y):
    return section(y-.045*(s-1.45)*soft(.6,.97,y))-.012*(s-1.32)**2-.038*soft(1.6,2.5,s)*soft(.63,1.,y)

def plain(x,y,s):
    x = np.abs(x)
    crown = np.minimum(roof(s),H-.048*(s-1.68)**2)
    d = join(x-half(s,y),y-crown+.129*x*x,.072)
    front = FRONT_END+np.minimum(.9*(y-.43)**2,np.maximum(0,nose(np.minimum(y,.935))-FRONT_END))
    front += .62*soft(.68,.99,y)
    back = L+FRONT_END-np.minimum(.94*(y-.51)**2,np.maximum(0,L+FRONT_END-tail(y)))
    d = join(d,front-s+np.maximum(.17,SHAPE['front'])*x*x,.168)
    d = join(d,s-back+np.maximum(.15,SHAPE['back'])*x*x,.178)
    return join(d,.204+.076*soft(2.55,3.3,s)+.026*soft(0,-.65,s)-y,.046)

def rear_plate(y):
    return 3.363-.08*(y-PLATES[1])

def recess(x,y):
    return join(np.abs(x)-.301,np.abs(y-PLATES[1])-.102,.032)

def shoulder(s):
    return .746+.132*s-.058*s*s

def body(x,y,s):
    d = join(plain(x,y,s),np.minimum(-recess(x,y),s-rear_plate(y)+.01),.008)
    flank = soft(.64,.8,np.abs(x))
    d -= flank*(.008*np.exp(-abs(y-shoulder(s))/.032)+.005*np.exp(-abs(y-.305-.014*s)/.025))
    for a in (0,BASE):
        arch = ARCH-np.hypot(s-a,np.maximum(y-TYRE,0))
        d -= .013*flank*np.exp(-((arch+.031)/.068)**2)
        d = np.maximum(d,np.minimum(arch,np.abs(x)-.56))
    return d

def normal(p):
    g,l = gradient(body,p)
    return g/l

def build(cell=.016):
    k = Skin(*surface(body,(-.03,.125,-1.1),(.99,1.67,3.64),cell))
    k.split(-k.p[:,0])
    keep = k.middle()[:,0]>0
    k.t,k.of = k.t[keep],k.of[keep]
    def lay(p):
        return p-normal(p)*body(*p.T)[:,None]
    for fold in (shoulder,lambda s:.305+.014*s):
        k.score(lambda p:p[:,1]-fold(p[:,2]),.018,lay,where=lambda p:p[:,0]>.69)
    for key,part,poly in [
        ('f','headlamp',[(187,334),(197,309),(227,296),(274,282),(307,282),(379,297),(360,315),(326,333),(288,342),(237,345)]),
        ('f','grille',[(60,306),(68,268),(76,252),(88,249),(125,257),(159,275),(156,289),(119,330),(102,333),(71,322)]),
        ('f','intake',[(25,349),(142,395),(185,406),(151,425),(112,421),(58,395)]),
        ('f','fog',[(215,399),(305,402),(290,422),(261,431),(230,425)]),
        ('r','taillamp',[(400,264),(426,244),(465,231),(503,228),(542,231),(567,240),(581,255),(576,266),(551,273),(469,281),(422,279)]),
        ('r','reflector',[(454,442),(503,445),(551,438),(545,448),(488,454),(461,451)]),
        ('f','windscreen',[(197,139),(323,57),(353,53),(439,57),(532,73),(500,122),(456,176),(371,175),(264,159)]),
        ('r','rear glass',[(423,117),(431,102),(509,88),(596,84),(633,96),(687,169),(655,190),(584,203),(492,209),(465,191)])]:
        def edge(p):
            uv = project(CAM[key],p*[-1,1,1])
            return np.maximum(inside(np.array(poly)*2,uv)*.001,p[:,2]-1.22 if key=='f' else 2.3-p[:,2])
        k.region(part,edge,where=lambda p,n:(n@np.array([.6,.1,-.8 if key=='f' else .8])>.03)&
                 (p[:,0]>(.3 if part in ('headlamp','taillamp','fog','reflector') else -.01)))
    side = rounded([(.29,.875),(.565,1.049),(.96,1.22),(1.23,1.29),(1.535,1.309),
                    (1.92,1.298),(2.282,1.256),(2.52,1.172),(2.55,1.116),(2.345,.996),(1.475,.946)],.028)
    def window(p):
        return np.maximum(inside(side,p[:,[2,1]]),.55-p[:,0])
    k.region('trim',window)
    def glass(p):
        x,y,s = p.T
        return np.maximum.reduce([window(p)+.018,.056-abs(s-1.475-.17*(y-.946)),
                                  .033-abs(s-2.345+.24*(y-.996)),.016-abs(s-.495-.43*(y-.886))])
    k.region('side glass',glass)
    for door in (WHOLE,REAR):
        k.groove(lambda p:inside(door,p[:,[2,1]]),normal,where=lambda p,n:p[:,0]>.55)
    return k
