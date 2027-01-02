"""Polo V Comfortline, 2014 facelift. Both cameras see the driver's side."""
import json
from pathlib import Path
import numpy as np
from cameras import project
from shell import Skin, surface, gradient, soft, join, inside, fair, curve, rounded

GAME = 'volkswagen_polo_5'
L, WIDTH, H, BASE = 3.970, 1.682, 1.462, 2.456
TYRE, ARCH, RIM, FRONT_END = .292, .348, .201, -.81
STEERING, PLATES = ([-.365,.856,.804],.37), (.505,.532)
CARDS = {'lamp':dict(look=(.49,0,-.87),dots=950), 'tail':dict(dots=850),
         'grille':dict(dots=900), 'wheel':dict(dots=650), 'dash':dict(dots=740),
         'cups':dict(dots=250), 'console':dict(dots=880), 'intake':dict(dots=700)}
ERRORS = {'street': {'flat lamp':3,'skin':6,'light':.085},
          'light': {'skin':18,'light':.034,'badge':16}, 'far': {'skin':28,'light':.025}}
KEEP_DISTANT = {'side indicator','high brake light'}
path = Path(__file__)
JOINTS = json.loads(path.with_name('polo5_joints.json').read_text())['joints']
CAM = json.loads(path.with_name('polo5_cameras.json').read_text())['cameras']
VIEWS = {n: ('photos/'+n+'.jpg',[0,0,*CAM[n]['size']]) for n in ('f','r')}
DOOR_FOOT = (.280,.291)
A = np.array([(.392,.280),(.371,.41),(.352,.68),(.335,.80),(.31,.907),(.632,1.15),(.922,1.31),(1.18,1.392),(1.35,1.411)])
B = np.array([(1.395,.291),(1.38,.48),(1.386,.72),(1.41,.89),(1.477,.984),(1.51,1.411)])
C = np.array([(1.937,.30),(2.025,.48),(2.24,.73),(2.31,.95),(2.30,1.05),(2.25,1.343),(2.19,1.378)])
JOINT = {'A':A[:5], 'B':B[:5], 'C':C[:5]}
SHEET = np.vstack((A[:5],B[:5][::-1]))
WHOLE = np.vstack((A,B[::-1]))
REAR = np.vstack((B,[1.86,1.409],C[::-1]))
CURVES = ('roof','nose','tail','section')
SHAPE = {'front':.265,'back':.18}
roof = curve([(-.81,.706),(-.48,.824),(.143,.931),(.946,1.367),(1.59,H),(2.12,1.45),(2.75,1.391)])
nose = curve([(.18,-.768),(.49,FRONT_END),(.72,-.739),(.82,-.48),(.94,.11)])
tail = curve([(.24,3.092),(.49,3.16),(.68,3.075),(.996,3.013),(1.395,2.745)])
section = fair([(.20,.78),(.34,.817),(.59,.834),(.805,.835),(.982,.763),(1.19,.694),(1.403,.623)])
fit = path.with_name('polo5_fit.json')
if fit.exists():
    fitted = json.loads(fit.read_text())
    for n,v in fitted['curves'].items():
        globals()[n] = globals()[n].make(v)
    SHAPE.update(fitted['shape'])

def half(s,y):
    return section(y-.055*(s-1.4)*soft(.4,.92,y))-.005*(s-1.42)**2

def plain(x,y,s):
    x = np.abs(x)
    d = join(x-half(s,y), y-roof(s)+.071*x*x,.059)
    d = join(d,nose(np.minimum(y,.94))-s+SHAPE['front']*x*x,.15)
    d = join(d,s-tail(y)+SHAPE['back']*x*x,.128)
    return join(d,.193+.074*soft(2.55,3.,s)+.03*soft(0,-.63,s)-y,.038)

def rear_plate(y):
    return 3.083-.13*(y-PLATES[1])

FOLDS = ((.778,.056),(.341,.023))

def body(x,y,s):
    recess = join(abs(x)-.291,abs(y-PLATES[1])-.09,.028)
    d = join(plain(x,y,s),np.minimum(-recess,s-rear_plate(y)+.008),.007)
    flank = soft(.65,.79,abs(x))
    for (h,m),depth in zip(FOLDS,(.008,.005)):
        d -= flank*depth*np.exp(-abs(y-h-m*s)/.029)
    for a in (0,BASE):
        arch = ARCH-np.hypot(s-a,np.maximum(y-TYRE,0))
        d -= .013*flank*np.exp(-((arch+.022)/.063)**2)
        d = np.maximum(d,np.minimum(arch,abs(x)-.56))
    return d

def normal(p):
    g,l = gradient(body,p)
    return g/l

def seen(key,points):
    return lambda p: inside(np.asarray(points),project(CAM[key],p*[-1,1,1]))*.0009

# Outlines read at 1200 pixels wide, then projected at camera resolution.
PANELS = [
    ('f','headlamp',[(299,424),(325,386),(383,369),(456,357),(509,351),(525,357),(523,372),(497,424),(462,429),(332,442)]),
    ('f','grille',[(71,354),(152,366),(172,363),(192,373),(324,386),(299,425),(72,398)]),
    ('f','intake',[(42,485),(280,522),(338,550),(465,545),(475,567),(302,585),(189,573),(42,541)]),
    ('f','fog',[(347,545),(354,515),(435,510),(452,517),(471,545)]),
    ('r','taillamp',[(629,300),(646,293),(688,289),(742,296),(753,304),(779,352),(784,375),(759,401),(653,403),(635,350)]),
    ('r','reflector',[(677,593),(701,579),(802,568),(792,584)]),
    ('r','trim',[(649,608),(807,595),(1144,546),(1121,579),(752,643),(669,642)]),
    ('f','windscreen',[(279,228),(468,96),(567,93),(733,100),(784,106),(676,237),(650,251),(472,246),(354,237)]),
    ('r','rear glass',[(648,153),(761,147),(994,143),(1095,244),(1015,253),(711,276)])]

def build(cell=.016):
    k = Skin(*surface(body,(-.03,.125,-1.02),(.97,1.67,3.57),cell))
    k.split(-k.p[:,0])
    keep = k.middle()[:,0]>0
    k.t,k.of = k.t[keep],k.of[keep]
    def lay(p):
        return p-normal(p)*body(*p.T)[:,None]
    for h,m in FOLDS:
        k.score(lambda p:p[:,1]-h-m*p[:,2],.018,lay,where=lambda p:p[:,0]>.69)
    for key,part,poly in PANELS:
        edge = seen(key,np.array(poly)*CAM[key]['size'][0]/1200)
        k.region(part,lambda p: np.maximum(edge(p),p[:,2]-1.22 if key=='f' else 2.3-p[:,2]),
                 where=lambda p,n: (n @ np.array([.6,.1,-.8 if key=='f' else .8]) > .03) &
                 (p[:,0] > (.30 if part in ('headlamp','taillamp','fog','reflector') else -.01)))
    side = rounded([(.36,.913),(.64,1.135),(.946,1.292),(1.17,1.36),(1.46,1.387),
                    (1.88,1.384),(2.22,1.359),(2.32,1.319),(2.493,1.133),(2.30,1.031),(1.46,.966)],.029)
    def window(p):
        return np.maximum(inside(side,p[:,[2,1]]),.55-p[:,0])
    k.region('trim',window)
    def glass(p):
        x,y,s = p.T
        return np.maximum.reduce([window(p)+.018,.069-abs(s-1.45-.095*(y-.984)),.021-abs(s-2.28+.21*(y-1.05))])
    k.region('side glass',glass)
    for door in (WHOLE,REAR):
        k.groove(lambda p:inside(door,p[:,[2,1]]),normal,where=lambda p,n:p[:,0]>.55)
    return k
