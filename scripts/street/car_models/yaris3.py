"""XP130 Hybrid, European facelift, right side of WK 64879."""
import json
from pathlib import Path
import numpy as np
from cameras import project
from shell import Skin, surface, gradient, soft, join, inside, fair, curve, rounded

GAME = 'toyota_yaris_3'
L, WIDTH, H, BASE = 3.945, 1.695, 1.510, 2.510
TYRE, ARCH, RIM, FRONT_END = .291, .346, .205, -.840
STEERING, PLATES = ([-.355, .84, .79], .35), (.499, .842)
CARDS = {'lamp':dict(look=(.57,0,-.82), dots=950), 'tail':dict(dots=850),
         'grille':dict(dots=900), 'wheel':dict(dots=650), 'dash':dict(dots=740),
         'cups':dict(dots=250), 'console':dict(dots=880), 'intake':dict(dots=700)}
path = Path(__file__)
ERRORS = {'street': {'flat lamp': 3, 'skin': 6, 'light': .085},
          'light': {'skin': 18, 'light': .034, 'badge': 16}, 'far': {'skin': 28, 'light': .025}}
JOINTS = json.loads(path.with_name('yaris3_joints.json').read_text())['joints']
CAM = json.loads(path.with_name('yaris3_cameras.json').read_text())['cameras']
VIEWS = {n: ('photos/'+n+'.jpg', [0,0,*CAM[n]['size']]) for n in ('f','r')}
DOOR_FOOT = (.28,.31)
KEEP_DISTANT = {'side indicator', 'high brake light'}
A = np.array([(.423,.28),(.415,.51),(.413,.719),(.423,.868),(.427,.914),(.457,1.115),(.81,1.338),(1.14,1.451),(1.35,1.473)])
B = np.array([(1.433,.31),(1.428,.49),(1.445,.72),(1.461,.88),(1.471,1.015),(1.58,1.462)])
C = np.array([(2.067,.344),(2.078,.515),(2.265,.745),(2.392,.934),(2.406,1.101),(2.398,1.37),(2.27,1.408)])
JOINT = {'A': A[:5], 'B': B[:5], 'C': C[:5]}
SHEET = np.vstack((A[:5], B[:5][::-1]))
WHOLE = np.vstack((A,B[::-1]))
REAR = np.vstack((B,[1.98,1.445],C[::-1]))

CURVES = ('roof','nose','tail','section')
SHAPE = {'front':.285,'back':.143}
roof = curve([(-.84,.695),(-.53,.821),(.17,.984),(.92,1.396),(1.49,H),(2.11,1.484),(2.73,1.409)])
nose = curve([(.19,-.762),(.46,FRONT_END),(.698,-.817),(.84,-.462),(.98,.161)])
tail = curve([(.25,3.028),(.505,3.105),(.786,3.052),(1.032,3.025),(1.424,2.708)])
section = fair([(.19,.783),(.34,.825),(.57,.838),(.757,.832),(.984,.769),(1.18,.699),(1.42,.612)])
fit = path.with_name('yaris3_fit.json')
if fit.exists():
    fitted = json.loads(fit.read_text())
    for n,v in fitted['curves'].items():
        globals()[n] = globals()[n].make(v)
    SHAPE.update(fitted['shape'])

def half(s,y):
    waist = section(y-.051*(s-1.37)*soft(.36,.88,y))-.004*(s-1.55)**2
    shoulder = .012*soft(.6,.91,y)*soft(1.15,1.02,y)
    sill = .013*soft(.54,.4,y)*soft(1.56,2.04,s)
    return (waist-.041*soft(.78,.20,s)*soft(.78,.89,y)
            + shoulder*soft(.85,1.36,s) - sill
            - .022*soft(1.15,1.36,y)*soft(1.83,2.29,s))

def plain(x,y,s):
    x = np.abs(x)
    d = join(x-half(s,y),y-roof(s)+.068*x*x,.061)
    d = join(d,nose(np.minimum(y,.94))-s+SHAPE['front']*x*x,.162)
    d = join(d,s-tail(y)+SHAPE['back']*x*x,.145)
    return join(d,.201+.069*soft(2.57,3.,s)+.042*soft(.08,-.6,s)-y,.046)

def rear_plate(y):
    return 3.006-.19*(y-PLATES[1])

def recess(x,y):
    return join(np.abs(x)-.278,np.abs(y-PLATES[1])-.096,.04)

def body(x,y,s):
    d = join(plain(x,y,s),np.minimum(-recess(x,y),s-rear_plate(y)+.010),.007)
    flank = soft(.64,.78,np.abs(x))
    d -= flank*(.009*np.exp(-abs(y-.746-.086*s)/.031)+.006*np.exp(-abs(y-.268-.052*s)/.032))
    for a in (0,BASE):
        arch = ARCH-np.hypot(s-a,np.maximum(y-TYRE,0))
        d -= .012*flank*np.exp(-((arch+.028)/.082)**2)
        d = np.maximum(d,np.minimum(arch,np.abs(x)-.56))
    return d

def normal(p):
    g,l = gradient(body,p)
    return g/l

def seen(key,points):
    return lambda p: inside(np.asarray(points),project(CAM[key],p))*.0009

def build(cell=.016):
    k = Skin(*surface(body,(-.03,.125,-1.02),(.97,1.67,3.57),cell))
    k.split(-k.p[:,0])
    keep = k.middle()[:,0]>0
    k.t,k.of = k.t[keep],k.of[keep]
    def lay(p):
        return p-normal(p)*body(*p.T)[:,None]
    for h,slope in [(.746,.086),(.268,.052)]:
        k.score(lambda p:p[:,1]-h-slope*p[:,2],.018,lay,where=lambda p:p[:,0]>.69)
    # Image coordinates on the 520-wide review copies of WK 64879.
    for key, part, points in [
        ('f','headlamp',[(259,202),(267,195),(289,198),(342,211),(359,229),(319,229),(301,235),(278,224)]),
        ('f','grille',[(339,211),(382,215),(410,207),(432,208),(428,220),(403,225),(361,220)]),
        ('f','intake',[(380,229),(412,224),(432,217),(443,229),(444,254),(401,278),(340,295),(357,266)]),
        ('f','fog',[(296,293),(299,267),(309,244),(304,269),(320,277),(317,289),(308,294)]),
        ('r','taillamp',[(199,185),(214,183),(312,186),(318,191),(299,218),(278,232),(266,234),(242,209),(215,202)]),
        ('r','reflector',[(232,314),(266,304),(273,330),(249,327)]),
        ('f','windscreen',[(192,136),(224,131),(267,132),(296,136),(357,165),(244,183),(214,154)]),
        ('r','rear glass',[(121,161),(156,120),(174,115),(290,116),(303,124),(300,159),(293,171),(193,174),(142,168)])]:
        edge=seen(key,np.array(points)*1920/520)
        k.region(part, lambda p: np.maximum(edge(p), p[:,2]-1.22 if key=='f' else 2.3-p[:,2]),
                 where=lambda p,n: (n @ np.array([.6,.1,-.8 if key=='f' else .8]) > .03) &
                 (p[:,0] > (.30 if part in ('headlamp','taillamp','fog','reflector') else -.01)))
    side = rounded([(.25,.889),(.54,1.144),(.915,1.345),(1.21,1.423),(1.58,1.443),
                    (1.94,1.42),(2.291,1.369),(2.205,1.081),(1.471,1.015)],.036)
    def window(p):
        return np.maximum(inside(side,p[:,[2,1]]),.55-p[:,0])
    k.region('trim',window)
    def glass(p):
        x,y,s = p.T
        return np.maximum.reduce([window(p)+.019,.062-abs(s-1.46-.195*(y-1.01)),.021-abs(s-.52-.36*(y-.91))])
    k.region('side glass',glass)
    for door in (WHOLE,REAR):
        k.groove(lambda p:inside(door,p[:,[2,1]]),normal,where=lambda p,n:p[:,0]>.55)
    return k
