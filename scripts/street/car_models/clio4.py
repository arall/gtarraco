"""Renault Clio IV, five doors, phase I. Left-hand photographs."""
import json
from pathlib import Path
import numpy as np
from cameras import project
from shell import Skin, surface, gradient, soft, join, inside, fair, curve, rounded

GAME = 'renault_clio_4'
L, WIDTH, H, BASE = 4.062, 1.732, 1.448, 2.589
TYRE, ARCH, RIM, FRONT_END = .306, .365, .226, -.853
STEERING, PLATES = ([-.38,.865,.82],.35), (.328,.50)
KEEP_DISTANT = {'side indicator', 'high brake light'}
CARDS = {'lamp':dict(look=(.57,0,-.82), dots=950), 'tail':dict(dots=850),
         'grille':dict(dots=900), 'wheel':dict(dots=650), 'dash':dict(dots=740),
         'cups':dict(dots=250), 'console':dict(dots=880), 'intake':dict(dots=700)}
ERRORS = {'street': {'flat lamp': 3, 'skin': 6, 'light': .085},
          'light': {'skin': 18, 'light': .034, 'badge': 16}, 'far': {'skin': 28, 'light': .025}}
path = Path(__file__)
JOINTS = json.loads(path.with_name('clio4_joints.json').read_text())['joints']
CAM = json.loads(path.with_name('clio4_cameras.json').read_text())['cameras']
VIEWS = {n: ('photos/'+n+'.jpg', [0,0,*CAM[n]['size']]) for n in ('f','r')}

def seam(name):
    s,y,x = np.array(JOINTS[name]).T
    return np.column_stack((np.polyval(np.polyfit(y,s,4),y),y))

A,B,C = map(seam,'ABC')
DOOR_FOOT = (A[0,1],B[0,1])
JOINT = {n:a[a[:,1]<.974] for n,a in zip('ABC',(A,B,C))}
SHEET = np.vstack((JOINT['A'],JOINT['B'][::-1]))
WHOLE = np.vstack((A,[1.33,1.394],B[::-1]))
REAR = np.vstack((B,[2,1.374],C[::-1]))

CURVES = ('roof','nose','tail','section')
SHAPE = {'front':.29,'back':.18}
roof = curve([(-.85,.71),(-.54,.81),(.16,.937),(1.09,1.396),(1.60,H),(2.25,1.425),(2.83,1.354)])
nose = curve([(.17,-.79),(.38,FRONT_END),(.655,-.837),(.805,-.48),(.95,.18)])
tail = curve([(.22,3.085),(.47,3.209),(.74,3.183),(.988,3.157),(1.37,2.82)])
section = fair([(.18,.796),(.35,.827),(.59,.852),(.78,.855),(.955,.813),(1.175,.732),(1.41,.63)])
fit = path.with_name('clio4_fit.json')
if fit.exists():
    fitted = json.loads(fit.read_text())
    for n,v in fitted['curves'].items():
        globals()[n] = globals()[n].make(v)
    SHAPE.update(fitted['shape'])

def half(s,y):
    return section(y-.045*(s-1.38)*soft(.38,.94,y))-.005*(s-1.38)**2

def plain(x,y,s):
    x = np.abs(x)
    d = join(x-half(s,y),y-roof(s)+.07*x*x,.065)
    d = join(d,nose(np.minimum(y,.95))-s+SHAPE['front']*x*x,.155)
    d = join(d,s-tail(y)+SHAPE['back']*x*x,.135)
    return join(d,.18+.08*soft(2.6,3.18,s)+.03*soft(.03,-.65,s)-y,.042)

def body(x,y,s):
    d = plain(x,y,s)
    flank = soft(.665,.798,np.abs(x))
    d -= flank*.009*np.exp(-abs(y-.745-.073*s)/.032)
    d += flank*.022*np.exp(-((y-.36-.04*s)/.122)**2)*soft(.33,.89,s)*soft(2.42,1.94,s)
    for a in (0,BASE):
        arch = ARCH-np.hypot(s-a,np.maximum(y-TYRE,0))
        d -= .019*flank*np.exp(-((arch+.037)/.085)**2)
        d = np.maximum(d,np.minimum(arch,np.abs(x)-.57))
    return d

def normal(p):
    g,l = gradient(body,p)
    return g/l

def seen(key,points):
    return lambda p: inside(np.asarray(points),project(CAM[key],p*[-1,1,1]))*.0018

def build(cell=.016):
    k = Skin(*surface(body,(-.03,.115,-1.02),(.99,1.67,3.57),cell))
    k.split(-k.p[:,0])
    keep = k.middle()[:,0]>0
    k.t,k.of = k.t[keep],k.of[keep]
    for key,part,poly in [
        ('f','headlamp',[(244,316),(296,294),(363,272),(437,249),(438,279),(427,304),(405,332),(361,341),(293,346),(266,340)]),
        ('f','grille',[(99,275),(146,280),(149,301),(269,304),(245,324),(163,337),(133,357),(101,365)]),
        ('f','intake',[(71,369),(220,409),(267,424),(287,447),(246,461),(103,470)]),
        ('r','taillamp',[(514,270),(601,275),(703,286),(680,322),(664,333),(602,332),(563,326),(534,304)]),
        ('r','reflector',[(552,504),(645,503),(635,515),(580,517)]),
        ('f','windscreen',[(216,166),(380,70),(494,70),(584,77),(637,85),(550,179),(510,199)]),
        ('r','rear glass',[(559,145),(646,127),(804,111),(858,216),(816,232),(711,243),(664,231),(597,197)])]:
        edge = seen(key,np.asarray(poly)*2)
        k.region(part,lambda p:np.maximum(edge(p),p[:,2]-1.22 if key=='f' else 2.46-p[:,2]),
                 where=lambda p,n:n @ np.array([.6,.1,-.8 if key=='f' else .8])>.03)
    side = rounded([(.48,.92),(.70,1.105),(1.03,1.292),(1.25,1.36),(1.68,1.37),
                    (2.15,1.326),(2.42,1.255),(2.49,1.164),(2.26,1.063),(1.91,1.005),(1.41,.968)],.05)
    def window(p):
        return np.maximum(inside(side,p[:,[2,1]]),.55-p[:,0])
    k.region('trim',window)
    def glass(p):
        x,y,s = p.T
        return np.maximum.reduce([window(p)+.014,.065-abs(s-1.48-.38*(y-.97)),.066-abs(s-2.267-.33*(y-1.06))])
    k.region('side glass',glass)
    for door in (WHOLE,REAR):
        k.groove(lambda p:inside(door,p[:,[2,1]]),normal,where=lambda p,n:p[:,0]>.55)
    return k
