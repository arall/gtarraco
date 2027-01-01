"""Golf VII 2.0 TDI, right-hand side measured from the white hatchback."""
import json
from pathlib import Path
import numpy as np
from cameras import project
from shell import Skin, surface, gradient, soft, join, inside, fair, curve, rounded

GAME = 'volkswagen_golf_7'
ERRORS = {'street': {'flat lamp': 3, 'skin': 5.8, 'light': .085},
          'light': {'skin': 13.5, 'light': .045}, 'far': {'skin': 27, 'light': .026}}
L, WIDTH, H, BASE = 4.255, 1.799, 1.452, 2.620
TYRE, ARCH, RIM, FRONT_END = .316, .356, .222, -.88
STEERING, PLATES = ([-.37, .81, .88], .4), (.455, .535)
CARDS = {'lamp': dict(look=(.57,0,-.82), dots=950), 'tail': dict(dots=850),
         'intake': dict(dots=720), 'grille': dict(dots=900), 'wheel': dict(dots=650),
         'cups': dict(dots=260), 'dash': dict(dots=740), 'console': dict(dots=900)}
path = Path(__file__)
JOINTS = json.loads(path.with_name('golf7_joints.json').read_text())['joints']
CAM = json.loads(path.with_name('golf7_cameras.json').read_text())['cameras']
VIEWS = {n: ('photos/'+n+'.jpg', [0, 0, *c['size']]) for n,c in CAM.items()}
DOOR_FOOT = (.265,.30)
JOINT = {n: np.asarray(v)[:, :2] for n, v in JOINTS.items()}
SHEET = [(s,y) for s,y,x in JOINTS['A']] + [(.48,.95),(1.57,.99)] + [(s,y) for s,y,x in JOINTS['B'][::-1]]
WHOLE = [(s,y) for s,y,x in JOINTS['A']] + [(.48,.95),(.97,1.32),(1.13,1.385),(1.68,1.402)] + [(s,y) for s,y,x in JOINTS['B'][::-1]]
SHEET, WHOLE = np.asarray(SHEET), np.asarray(WHOLE)

CURVES = ('roof','nose','tail','section')
SHAPE = {'front':.19,'back':.14}
roof = curve([(-.88,.67),(-.55,.795),(.24,.943),(1.04,1.39),(1.59,H),(2.36,1.445),(2.99,1.39)])
nose = curve([(.18,-.838),(.43,FRONT_END),(.64,-.832),(.82,-.63)])
tail = curve([(.24,3.325),(.47,3.375),(.8,3.31),(1.02,3.27),(1.41,2.995)])
section = fair([(.23,.861),(.40,.886),(.64,.895),(.83,.896),(.99,.831),(1.25,.727),(1.425,.64)])
fit = path.with_name('golf7_fit.json')
if fit.exists():
    fitted = json.loads(fit.read_text())
    for n,v in fitted['curves'].items():
        globals()[n] = globals()[n].make(v)
    SHAPE.update(fitted['shape'])

def half(s,y):
    return section(y - .052*(s-1.5)*soft(.4,.9,y)) - .006*(s-1.5)**2

def plain(x,y,s):
    x = np.abs(x)
    d = join(x-half(s,y), y-roof(s)+.084*x*x, .092)
    d = join(d,nose(y)-s+SHAPE['front']*x*x,.185)
    rear = tail(y)-SHAPE['back']*x*x
    bumper = 3.375-.36*np.maximum(x-.20,0)**2-.52*np.maximum(.435-y,0)-.15*np.maximum(y-.48,0)
    rear += (bumper-rear)*soft(.71,.62,y)
    d = join(d,s-rear,.15)
    return join(d,.192+.122*soft(2.91,3.26,s)-y,.045)

def recess(x,y):
    return join(np.abs(x)-.30, np.abs(y-PLATES[1])-.086, .033)

def rear_plate(y):
    return 3.339-.20*(y-PLATES[1])

def body(x,y,s):
    d = plain(x,y,s)
    d = join(d,np.minimum(-recess(x,y),s-rear_plate(y)+.010),.007)
    crease = y-.732-.058*s
    d -= soft(.74,.86,np.abs(x))*(.009*np.exp(-abs(crease)/.025)+.007*np.exp(-abs(y-.345-.018*s)/.023))
    for a in (0,BASE):
        arch = ARCH-np.hypot(s-a,np.maximum(y-TYRE,0))
        d = np.maximum(d,np.minimum(arch,np.abs(x)-.59))
    return d

def normal(p):
    g,l = gradient(body,p)
    return g/l

def seen(key, points):
    def distance(p):
        return inside(np.asarray(points)*3,project(CAM[key],p))*.0018
    return distance

def build(cell=.016):
    k = Skin(*surface(body,(-.03,.125,-.99),(.96,1.53,3.5),cell))
    k.split(-k.p[:,0])
    keep = k.middle()[:,0]>0
    k.t,k.of = k.t[keep],k.of[keep]
    flank = lambda p,n: p[:,0]>.55
    for key,part,poly in [
        ('whitef','headlamp',[(351,248),(368,241),(460,259),(482,266),(496,290),(461,297),(375,287)]),
        ('whitef','grille',[(480,266),(600,252),(600,281),(495,291)]),
        ('whitef','intake',[(479,342),(624,316),(624,348),(496,366)]),
        ('whitef','fog',[(375,333),(444,338),(452,370),(383,366)]),
        ('whiter','taillamp',[(109,178),(122,162),(203,155),(242,196),(153,195)]),
        ('whiter','reflector',[(138,300),(214,306),(183,315)]),
        ('whitef','windscreen',[(157,69),(292,67),(349,81),(459,156),(260,172),(196,91)]),
        ('whiter','rear glass',[(29,137),(88,72),(218,70),(201,144)])]:
        edge = seen(key,poly)
        k.region(part,lambda p: np.maximum(edge(p), p[:,2]-1.2 if key=='whitef' else 2.6-p[:,2]))
    side = rounded([(.41,.935),(.71,1.17),(.97,1.326),(1.18,1.379),(1.68,1.401),(2.35,1.374),(2.45,1.35),(2.60,1.079),(2.58,1.032),(1.57,.99)],.075)
    def window(p):
        return np.maximum(inside(side,p[:,[2,1]]),.55-p[:,0])
    k.region('trim',window)
    def glass(p):
        x,y,s = p.T
        return np.maximum.reduce([window(p)+.011,.082-abs(s-1.585-.24*(y-1)),.014-abs(s-2.30-.15*(y-1)),.013-abs(s-.596-.27*(y-.94))])
    k.region('side glass',glass)
    k.region('skirt',lambda p: np.maximum(3.04-p[:,2],p[:,1]-.391+.048*p[:,0]**2))
    for door in (WHOLE,[(s,y) for s,y,x in JOINTS['C']]+[(2.62,1.05),(2.48,1.38),(1.68,1.402),(1.57,.99)]+[(s,y) for s,y,x in JOINTS['B'][::-1]]):
        k.groove(lambda p:inside(door,p[:,[2,1]]),normal,where=flank)
    return k
