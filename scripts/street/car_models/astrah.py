"""Opel Astra H five-door, before the 2007 facelift. Right flank of the blue pair."""
import json
from pathlib import Path

import numpy as np
from cameras import project
from shell import Skin, surface, gradient, soft, join, inside, fair, curve, rounded

GAME = 'opel_astra_h'
L, WIDTH, H, BASE = 4.249, 1.753, 1.460, 2.614
TYRE, ARCH, RIM, FRONT_END = .310, .365, .219, -.883
STEERING, PLATES = ([-.365, .875, .84], .37), (.508, .499)
CARDS = {'lamp':dict(look=(.56,0,-.83), dots=950), 'tail':dict(dots=850),
         'grille':dict(dots=900), 'wheel':dict(dots=650), 'dash':dict(dots=740),
         'cups':dict(dots=250), 'console':dict(dots=880), 'intake':dict(dots=700)}
ERRORS = {'street': {'flat lamp': 3, 'skin': 6, 'light': .085},
          'light': {'skin': 18, 'light': .034, 'badge': 16}, 'far': {'skin': 28, 'light': .025}}
KEEP_DISTANT = {'side indicator', 'high brake light'}
path = Path(__file__)
JOINTS = json.loads(path.with_name('astrah_joints.json').read_text())['joints']
CAM = json.loads(path.with_name('astrah_cameras.json').read_text())['cameras']
VIEWS = {n: ('photos/'+n+'.jpg', [0,0,*CAM[n]['size']]) for n in ('f','r')}

# Door bottoms and shoulders are stereo landmarks; the mirror hides the A-post foot.
A = np.array([(.439,.313),(.414,.48),(.401,.69),(.414,.855),(.428,.929),
              (.76,1.155),(1.04,1.326),(1.28,1.398)])
B = np.array([(1.513,.327),(1.498,.50),(1.485,.714),(1.489,.93),(1.536,1.013),(1.622,1.422)])
C = np.array([(2.056,.323),(2.183,.512),(2.313,.73),(2.43,.94),(2.49,1.05),
              (2.57,1.255),(2.535,1.326),(2.32,1.38)])
JOINT = {'A': A[:5], 'B': B[:5], 'C': C[:5]}
DOOR_FOOT = (A[0,1], B[0,1])
SHEET = np.vstack((A[:5], B[:5][::-1]))
WHOLE = np.vstack((A,B[::-1]))
REAR = np.vstack((B,[1.96,1.414],C[::-1]))

CURVES = ('roof','nose','tail','section')
SHAPE = {'front':.27,'back':.19}
roof = curve([(-.883,.698),(-.52,.82),(.13,.957),(1.04,1.39),(1.61,H),(2.16,1.449),(2.91,1.375)])
nose = curve([(.19,-.803),(.46,FRONT_END),(.692,-.828),(.815,-.548),(.96,.08)])
tail = curve([(.25,3.278),(.50,FRONT_END+L),(.735,3.299),(1.025,3.24),(1.405,2.91)])
section = fair([(.21,.782),(.32,.823),(.578,.849),(.802,.846),(.929,.797),(1.02,.748),(1.36,.603),(1.45,.55)])
fit = path.with_name('astrah_fit.json')
if fit.exists():
    fitted = json.loads(fit.read_text())
    for n,v in fitted['curves'].items():
        globals()[n] = globals()[n].make(v)
    SHAPE.update(fitted['shape'])

def half(s,y):
    return section(y-.042*(s-1.45)*soft(.46,.98,y))-.012*(s-1.28)**2

def plain(x,y,s):
    x = np.abs(x)
    d = join(x-half(s,y), y-roof(s)+.039*soft(1.02,1.4,y)+.075*x*x, .065)
    d = join(d,nose(np.minimum(y,.96))-.014-s+SHAPE['front']*x*x,.16)
    d = join(d,s-tail(y)+SHAPE['back']*x*x,.142)
    return join(d,.24+.042*soft(2.48,3.1,s)-y,.042)

def rear_plate(y):
    return 3.339-.125*(y-PLATES[1])

def recess(x,y):
    return join(np.abs(x)-.286,np.abs(y-PLATES[1])-.091,.032)

FOLDS = ((.854,.043),(.349,.009))

def body(x,y,s):
    d = join(plain(x,y,s),np.minimum(-recess(x,y),s-rear_plate(y)+.008),.006)
    flank = soft(.64,.79,np.abs(x))
    for (h,slope),depth in zip(FOLDS,(.009,.005)):
        d -= flank*depth*np.exp(-abs(y-h-slope*s)/.032)
    for a in (0,BASE):
        arch = ARCH-np.hypot(s-a,np.maximum(y-TYRE,0))
        d -= flank*.045*soft(-.102,-.021,arch)
        d = np.maximum(d,np.minimum(arch,np.abs(x)-.56))
    return d

def normal(p):
    g,length = gradient(body,p)
    return g/length

def seen(key,points):
    return lambda p: inside(np.asarray(points),project(CAM[key],p))*.0009

# Traces in original pixels. The outer lower vents have slats but no fog lamps.
PANELS = [
    ('f','headlamp',[(986,587),(997,578),(1042,580),(1144,598),(1256,629),(1305,652),(1347,693),(1423,806),(1280,804),(1153,790),(1108,770),(1060,730),(994,642),(982,615)]),
    ('f','grille',[(1350,695),(1501,681),(1640,654),(1748,615),(1767,704),(1672,751),(1544,784),(1424,803)]),
    ('f','intake',[(1489,927),(1547,911),(1768,844),(1739,920),(1663,965),(1575,996),(1518,1009)]),
    ('f','trim',[(1114,911),(1148,910),(1391,930),(1426,950),(1465,1025),(1368,1040),(1211,1042),(1175,1028),(1133,967)]),
    ('r','taillamp',[(482,635),(542,536),(589,483),(644,450),(699,435),(769,430),(819,440),(856,459),(827,522),(787,583),(747,619),(701,635),(619,644)]),
    ('f','windscreen',[(563,135),(697,126),(901,128),(1034,141),(1100,176),(1248,290),(1351,371),(726,398)]),
    ('r','rear glass',[(119,346),(279,146),(414,136),(672,152),(810,172),(759,400),(562,411),(329,405),(188,379)])]

def build(cell=.016):
    k = Skin(*surface(body,(-.03,.125,-1.02),(.97,1.67,3.57),cell))
    k.split(-k.p[:,0])
    keep = k.middle()[:,0]>0
    k.t,k.of = k.t[keep],k.of[keep]
    def lay(p):
        return p-normal(p)*body(*p.T)[:,None]
    for h,slope in FOLDS:
        k.score(lambda p:p[:,1]-h-slope*p[:,2],.018,lay,where=lambda p:p[:,0]>.69)
    for key,part,poly in PANELS:
        edge = seen(key,poly)
        k.region(part, lambda p: np.maximum(edge(p),p[:,2]-1.22 if key=='f' else 2.3-p[:,2]),
                 where=lambda p,n: (n @ np.array([.6,.1,-.8 if key=='f' else .8]) > .03) &
                 (p[:,0] > (.30 if part in ('headlamp','taillamp','trim') else -.01)))
    side = rounded([(.489,.941),(.819,1.157),(1.085,1.302),(1.321,1.367),(1.61,1.388),
                    (2.033,1.375),(2.314,1.343),(2.473,1.296),(2.514,1.244),(2.432,1.05),(1.536,1.013)],.033)
    def window(p):
        return np.maximum(inside(side,p[:,[2,1]]),.55-p[:,0])
    k.region('trim',window)
    def glass(p):
        x,y,s = p.T
        return np.maximum.reduce([window(p)+.018,.067-abs(s-1.536-.21*(y-1.013)),
                                  .014-abs(s-2.239-.19*(y-1.048))])
    k.region('side glass',glass)
    for door in (WHOLE,REAR):
        k.groove(lambda p:inside(door,p[:,[2,1]]),normal,where=lambda p,n:p[:,0]>.54)
    return k
