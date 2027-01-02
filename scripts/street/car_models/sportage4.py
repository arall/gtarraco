"""Sportage QL pre-facelift. UK First Edition right flank, LHD cabin.

External coordinates refer to the original Makizox pair in sportage4_sources.json.
The dark Moscow car is for profile comparison only. Steering and plate heights,
hidden lower edges and depths of pressed details are estimates.
"""
import json
from pathlib import Path
import numpy as np
from cameras import project
from shell import Skin, surface, gradient, soft, join, inside, fair, curve, rounded

GAME = 'kia_sportage_4'
L, WIDTH, H, BASE = 4.480, 1.855, 1.645, 2.670
TYRE, ARCH, RIM, FRONT_END = .344, .422, .254, -.905
STEERING, PLATES = ([-.39, 1.045, .91], .33), (.50, .55)
CARDS = {'lamp':dict(look=(.57,0,-.82), dots=950), 'tail':dict(dots=850),
         'grille':dict(dots=900), 'wheel':dict(dots=650), 'dash':dict(dots=740),
         'cups':dict(dots=250), 'console':dict(dots=880), 'intake':dict(dots=700)}
path = Path(__file__)
ERRORS = {'street': {'flat lamp': 3, 'skin': 6, 'light': .085},
          'light': {'skin': 18, 'light': .034, 'badge': 16}, 'far': {'skin': 28, 'light': .025}}
JOINTS = json.loads(path.with_name('sportage4_joints.json').read_text())['joints']
CAM = json.loads(path.with_name('sportage4_cameras.json').read_text())['cameras']
VIEWS = {n: ('photos/'+n+'.jpg', [0,0,*CAM[n]['size']]) for n in ('f','r')}
DOOR_FOOT = (.365,.385)
KEEP_DISTANT = {'side indicator', 'high brake light'}
# Faired from the two photographs. Extend C down along the wheel opening.
A = np.array([(.5,.365),(.497,.50),(.487,.68),(.492,.82),(.508,.96),(.46,1.04),(.79,1.31),(1.09,1.49),(1.32,1.539)])
B = np.array([(1.54,.385),(1.529,.53),(1.527,.75),(1.536,.89),(1.558,1.038),(1.564,1.099),(1.659,1.51)])
C = np.array([(2.18,.386),(2.214,.55),(2.34,.703),(2.548,.808),(2.607,.985),(2.63,1.159),(2.628,1.416),(2.52,1.47)])
JOINT = {'A': A[:5], 'B': B[:5], 'C': C[:5]}
SHEET = np.vstack((A[:5], B[:5][::-1]))
WHOLE = np.vstack((A,B[::-1]))
REAR = np.vstack((B,[2.02,1.51],C[::-1]))

CURVES = ('roof','nose','tail','section')
SHAPE = {'front':.27,'back':.17}
roof = curve([(-.905,.843),(-.52,.978),(.29,1.095),(1.075,1.533),(1.48,1.622),(2.07,H),(2.75,1.6),(3.21,1.555)])
nose = curve([(.25,-.86),(.48,FRONT_END),(.76,-.881),(.93,-.742),(1.08,.24)])
tail = curve([(.26,3.452),(.53,3.575),(.835,3.522),(1.15,3.47),(1.57,3.156)])
section = fair([(.305,.773),(.40,.817),(.49,.854),(.69,.894),(.966,.913),(1.087,.88),(1.18,.836),(1.514,.785)])
fit = path.with_name('sportage4_fit.json')
if fit.exists():
    fitted = json.loads(fit.read_text())
    for n,v in fitted['curves'].items():
        globals()[n] = globals()[n].make(v)
    SHAPE.update(fitted['shape'])

def half(s,y):
    waist = section(y-.045*(s-1.5)*soft(.51,.93,y))
    return waist+.010-.005*(s-1.5)**2+.005*soft(1.9,2.52,s)

def plain(x,y,s):
    x = np.abs(x)
    d = join(x-half(s,y),y-roof(s)+.076*x*x,.078)
    d = join(d,nose(np.minimum(y,1.015))-.012-s+SHAPE['front']*x*x,.163)
    d = join(d,s-tail(y)+SHAPE['back']*x*x,.16)
    return join(d,.277+.056*soft(2.55,3.55,s)+.035*soft(.12,-.73,s)-y,.052)


def rear_plate(y):
    return 3.48-.12*(y-PLATES[1])

def recess(x,y):
    return join(np.abs(x)-.278,np.abs(y-PLATES[1])-.096,.04)

def body(x,y,s):
    d = join(plain(x,y,s),np.minimum(-recess(x,y),s-rear_plate(y)+.010),.007)
    flank = soft(.64,.78,np.abs(x))
    d -= flank*(.009*np.exp(-abs(y-.986-.046*s)/.031)+.006*np.exp(-abs(y-.463-.028*s)/.032))
    for a in (0,BASE):
        arch = ARCH-np.hypot(s-a,np.maximum(y-TYRE,0))
        d -= .012*flank*np.exp(-((arch+.028)/.082)**2)
        d = np.maximum(d,np.minimum(arch,np.abs(x)-.61))
    return d

def normal(p):
    g,l = gradient(body,p)
    return g/l

def seen(key,points):
    return lambda p: inside(np.asarray(points),project(CAM[key],p))*.0009

def build(cell=.016):
    k = Skin(*surface(body,(-.03,.125,-1.02),(1.04,1.79,3.71),cell))
    k.split(-k.p[:,0])
    keep = k.middle()[:,0]>0
    k.t,k.of = k.t[keep],k.of[keep]
    def lay(p):
        return p-normal(p)*body(*p.T)[:,None]
    for h,slope in [(.986,.046),(.463,.028)]:
        k.score(lambda p:p[:,1]-h-slope*p[:,2],.018,lay,where=lambda p:p[:,0]>.69)
    for key, part, poly in [
        ('f', 'headlamp', [(1131, 528), (1155, 516), (1212, 528), (1470, 606), (1551, 633), (1620, 690), (1599, 705), (1515, 723), (1365, 702), (1287, 684), (1185, 597)]),
        ('f', 'grille', [(1620, 759), (1641, 741), (1830, 711), (1872, 723), (1968, 702), (1983, 684), (2067, 648), (2085, 663), (2088, 756), (2064, 795), (1992, 843), (1968, 831), (1872, 855), (1836, 888), (1701, 891), (1653, 879), (1632, 843)]),
        ('f', 'intake', [(1614, 1134), (1659, 1074), (1683, 1059), (2064, 945), (2103, 924), (2118, 993), (1965, 1062), (1704, 1149)]),
        ('f', 'fog', [(1341, 894), (1356, 855), (1437, 855), (1509, 864), (1551, 900), (1569, 948), (1518, 1056), (1491, 1077), (1431, 1074), (1380, 1053), (1350, 1020)]),
        ('r', 'taillamp', [(576, 492), (627, 474), (762, 489), (957, 489), (1068, 480), (1092, 492), (1086, 510), (942, 582), (873, 603), (762, 603), (660, 591), (630, 567)]),
        ('r', 'reflector', [(573, 891), (711, 909), (918, 921), (891, 966), (819, 972), (678, 957), (609, 939)]),
        ('r', 'trim', [(69, 801), (120, 819), (630, 966), (843, 987), (1032, 981), (1002, 1080), (672, 1107), (150, 933), (84, 891)]),
        ('f', 'windscreen', [(741, 189), (822, 168), (1098, 162), (1179, 168), (1302, 219), (1557, 363), (1596, 393), (1539, 411), (1203, 447), (1002, 444), (927, 420)]),
        ('r', 'rear glass', [(180, 381), (288, 237), (297, 165), (459, 153), (690, 177), (834, 216), (945, 276), (903, 354), (858, 396), (768, 420), (642, 432), (462, 423), (249, 393)])]:
        edge = seen(key,poly)
        k.region(part, lambda p: np.maximum(edge(p), p[:,2]-1.35 if key=='f' else 2.62-p[:,2]),
                 where=lambda p,n: (n @ np.array([.6,.1,-.8 if key=='f' else .8]) > .03) &
                 (p[:,0] > (.30 if part in ('headlamp','taillamp','fog','reflector') else -.01)))
    side = rounded([(.44,1.026),(.76,1.265),(1.045,1.43),(1.24,1.487),(1.659,1.494),
                    (2.07,1.476),(2.35,1.443),(2.628,1.416),(2.63,1.159),(1.564,1.099)],.043)
    def window(p):
        return np.maximum(inside(side,p[:,[2,1]]),.58-p[:,0])
    k.region('trim',window)
    def glass(p):
        x,y,s = p.T
        return np.maximum.reduce([window(p)+.018,.066-abs(s-1.564-.24*(y-1.099)),
                                  .017-abs(s-2.332-.064*(y-1.161)),.019-abs(s-.62-.38*(y-1.04))])

    k.region('side glass',glass)
    for door in (WHOLE,REAR):
        k.groove(lambda p:inside(door,p[:,[2,1]]),normal,where=lambda p,n:p[:,0]>.55)
    return k
