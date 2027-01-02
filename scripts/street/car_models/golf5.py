"""Golf V GOAL, left flank of the five-door."""
import json
from pathlib import Path
import numpy as np
from cameras import project
from shell import Skin, surface, gradient, soft, join, inside, fair, curve, rounded

GAME = 'volkswagen_golf_5'
L, WIDTH, H, BASE = 4.204, 1.759, 1.485, 2.578
TYRE, ARCH, RIM, FRONT_END = .306, .362, .236, -.875
STEERING, PLATES = ([-.36, .85, .78], .37), (.493, .546)
CARDS = {'lamp':dict(look=(.57,0,-.82), dots=950), 'tail':dict(dots=850),
         'grille':dict(dots=900), 'wheel':dict(dots=650), 'dash':dict(dots=740),
         'cups':dict(dots=250), 'console':dict(dots=880), 'intake':dict(dots=700)}
path = Path(__file__)
ERRORS = {'street': {'flat lamp': 3, 'skin': 6, 'light': .085},
          'light': {'skin': 18, 'light': .034, 'badge': 16}, 'far': {'skin': 28, 'light': .025}}
JOINTS = json.loads(path.with_name('golf5_joints.json').read_text())['joints']
CAM = json.loads(path.with_name('golf5_cameras.json').read_text())['cameras']
VIEWS = {n: ('photos/'+n+'.jpg', [0,0,*CAM[n]['size']]) for n in ('f','r')}
DOOR_FOOT = (.30,.32)
KEEP_DISTANT = {'side indicator', 'high brake light'}
# Fair the measured joints, especially the part hidden by the mirror.
A = np.array([(.48,.30),(.46,.42),(.43,.59),(.42,.74),(.42,.92),(.60,1.12),(.94,1.32),(1.22,1.406),(1.41,1.428)])
B = np.array([(1.495,.32),(1.45,.55),(1.44,.69),(1.45,.85),(1.52,.97),(1.58,1.44)])
C = np.array([(2.03,.33),(2.16,.51),(2.27,.69),(2.38,.85),(2.47,1.03),(2.58,1.32),(2.51,1.388)])
JOINT = {'A': A[:5], 'B': B[:5], 'C': C[:5]}
SHEET = np.vstack((A[:5], B[:5][::-1]))
WHOLE = np.vstack((A,B[::-1]))
REAR = np.vstack((B,[1.90,1.404],C[::-1]))

CURVES = ('roof','nose','tail','section')
SHAPE = {'front':.29,'back':.18}
roof = curve([(-.875,.69),(-.55,.80),(.18,.952),(1.09,1.42),(1.63,H),(2.35,1.473),(2.97,1.395)])
nose = curve([(.18,-.827),(.48,FRONT_END),(.68,-.817),(.81,-.55),(.96,.15)])
tail = curve([(.23,3.21),(.48,3.329),(.76,3.27),(1.03,3.232),(1.42,2.92)])
section = fair([(.19,.785),(.34,.835),(.56,.867),(.79,.873),(.96,.818),(1.18,.753),(1.43,.654)])
fit = path.with_name('golf5_fit.json')
if fit.exists():
    fitted = json.loads(fit.read_text())
    for n,v in fitted['curves'].items():
        globals()[n] = globals()[n].make(v)
    SHAPE.update(fitted['shape'])

def half(s,y):
    waist = section(y-.036*(s-1.37)*soft(.36,.88,y))-.005*(s-1.35)**2
    return waist-.025*soft(.78,.20,s)*soft(.78,.89,y)+.022*soft(1.12,1.24,y)*soft(2.36,2.65,s)

def plain(x,y,s):
    x = np.abs(x)
    d = join(x-half(s,y),y-roof(s)+.068*x*x,.061)
    d = join(d,nose(np.minimum(y,.94))-s+SHAPE['front']*x*x,.162)
    d = join(d,s-tail(y)+SHAPE['back']*x*x,.145)
    return join(d,.201+.069*soft(2.57,3.,s)+.042*soft(.08,-.6,s)-y,.046)

def rear_plate(y):
    return 3.29-.19*(y-PLATES[1])

def recess(x,y):
    return join(np.abs(x)-.278,np.abs(y-PLATES[1])-.096,.04)

def body(x,y,s):
    d = join(plain(x,y,s),np.minimum(-recess(x,y),s-rear_plate(y)+.010),.007)
    flank = soft(.64,.78,np.abs(x))
    d -= flank*(.009*np.exp(-abs(y-.795-.032*s)/.031)+.006*np.exp(-abs(y-.526-.049*s)/.032))
    for a in (0,BASE):
        arch = ARCH-np.hypot(s-a,np.maximum(y-TYRE,0))
        d -= .012*flank*np.exp(-((arch+.028)/.082)**2)
        d = np.maximum(d,np.minimum(arch,np.abs(x)-.56))
    return d

def normal(p):
    g,l = gradient(body,p)
    return g/l

def seen(key,points):
    return lambda p: inside(np.asarray(points),project(CAM[key],p*[-1,1,1]))*.0009

def build(cell=.016):
    k = Skin(*surface(body,(-.03,.125,-1.02),(.97,1.67,3.57),cell))
    k.split(-k.p[:,0])
    keep = k.middle()[:,0]>0
    k.t,k.of = k.t[keep],k.of[keep]
    def lay(p):
        return p-normal(p)*body(*p.T)[:,None]
    for h,slope in [(.795,.032),(.526,.049)]:
        k.score(lambda p:p[:,1]-h-slope*p[:,2],.018,lay,where=lambda p:p[:,0]>.69)
    for key, part, poly in [
        ('f','headlamp',[(257,399),(268,373),(289,351),(339,328),(445,306),(484,307),(501,320),(498,355),(474,409),(359,417),(273,409)]),
        ('f','grille',[(69,324),(113,332),(126,324),(148,328),(161,345),(285,360),(252,398),(143,384),(100,384),(62,372)]),
        ('f','intake',[(47,458),(244,510),(252,566),(61,503)]),
        ('f','fog',[(277,517),(394,531),(403,584),(284,576)]),
        ('r','taillamp',[(602,354),(649,268),(679,227),(763,234),(833,251),(861,269),(872,301),(862,332),(848,348),(802,357),(691,360)]),
        ('r','trim',[(589,541),(765,545),(968,525),(1147,460),(1112,540),(925,651),(637,659)]),
        ('f','windscreen',[(333,177),(459,94),(533,62),(605,50),(761,43),(853,53),(736,199),(574,199),(396,189)]),
        ('r','rear glass',[(691,57),(986,83),(1099,219),(987,226),(747,208)])]:
        edge = seen(key,np.asarray(poly)*CAM[key]['size'][0]/1200)
        k.region(part, lambda p: np.maximum(edge(p), p[:,2]-1.22 if key=='f' else 2.3-p[:,2]),
                 where=lambda p,n: (n @ np.array([.6,.1,-.8 if key=='f' else .8]) > .03) &
                 (p[:,0] > (.30 if part in ('headlamp','taillamp','fog','reflector') else -.01)))
    side = rounded([(.42,.924),(.66,1.139),(.99,1.312),(1.23,1.383),(1.52,1.41),
                    (1.98,1.411),(2.37,1.38),(2.54,1.35),(2.48,1.05),(1.52,.97)],.036)
    def window(p):
        return np.maximum(inside(side,p[:,[2,1]]),.55-p[:,0])
    k.region('trim',window)
    def glass(p):
        x,y,s = p.T
        return np.maximum.reduce([window(p)+.019,.062-abs(s-1.52-.135*(y-.96)),.021-abs(s-2.25-.02*(y-1.0))])
    k.region('side glass',glass)
    for door in (WHOLE,REAR):
        k.groove(lambda p:inside(door,p[:,[2,1]]),normal,where=lambda p,n:p[:,0]>.55)
    return k
