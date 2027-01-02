"""Hyundai Tucson TL Trend, right flank, February 2016."""
import json
from pathlib import Path
import numpy as np
from cameras import project
from shell import Skin, surface, gradient, soft, join, inside, fair, curve, rounded

GAME = 'hyundai_tucson_3'
L, WIDTH, H, BASE = 4.475, 1.850, 1.650, 2.670
TYRE, ARCH, RIM, FRONT_END = .340, .417, .225, -.910
STEERING, PLATES = ([-.395, 1.009, .825], .36), (.484, .793)
CARDS = {'lamp':dict(look=(.54,0,-.84), dots=720), 'tail':dict(dots=760),
         'grille':dict(dots=650), 'wheel':dict(dots=600), 'dash':dict(dots=610),
         'cups':dict(dots=220), 'console':dict(dots=760), 'intake':dict(dots=500)}
CARDS['intake'].update(draw=['intake net', ('intake','hole'), 'fog','fog lamp','day light'], wear=[('intake','hole'),'fog'])
ERRORS = {'street': {'flat lamp': 3, 'skin': 6, 'light': .085, 'roof rail': 7, 'side indicator': 4},
          'light': {'skin': 18, 'light': .034, 'badge': 16}, 'far': {'skin': 28, 'light': .025}}
KEEP_DISTANT = {'side indicator', 'high brake light'}
path = Path(__file__)
JOINTS = json.loads(path.with_name('tucson3_joints.json').read_text())['joints']
CAM = json.loads(path.with_name('tucson3_cameras.json').read_text())['cameras']
VIEWS = {'f': ('photos/fview.jpg',[0,0,1000,526]), 'r': ('photos/rview.jpg',[0,0,1000,519]),
         'cabin': ('photos/cview.jpg',[0,0,850,566])}
# Fair lower joints from triangulation; estimate continuations below the sill and around the glass.
DOOR_FOOT = (.316,.338)
A = np.array([(.537,.316),(.516,.437),(.489,.776),(.499,.949),(.555,1.103),(.89,1.394),(1.10,1.523),(1.31,1.568),(1.626,1.573)])
B = np.array([(1.55,.338),(1.542,.457),(1.544,.817),(1.554,.995),(1.578,1.163),(1.626,1.573)])
C = np.array([(2.206,.359),(2.235,.55),(2.337,.72),(2.487,.846),(2.54,.945),(2.586,1.148),(2.477,1.246),(2.318,1.553)])
JOINT = {'A': A[:5], 'B': B[:5], 'C': C[:6]}
SHEET = np.vstack((A[:5], B[:5][::-1]))
WHOLE = np.vstack((A,B[-2::-1]))
REAR = np.vstack((B,[2.05,1.571],C[::-1]))
CURVES = ('roof','nose','tail','section')
SHAPE = {'front':.395,'back':.255}
roof = curve([(-.91,.862),(-.68,.973),(-.14,1.077),(.35,1.137),(.95,1.533),(1.32,1.629),(1.85,H),(2.65,1.619),(3.19,1.545)])
nose = curve([(.21,-.826),(.455,FRONT_END),(.76,-.884),(.91,-.813),(1.08,-.31)])
tail = curve([(.26,3.43),(.54,3.565),(.82,3.536),(1.08,3.55),(1.23,3.48),(1.54,3.125)])
section = fair([(.23,.803),(.43,.843),(.77,.872),(.947,.857),(1.096,.802),(1.25,.749),(1.55,.632),(1.65,.565)])
fit = path.with_name('tucson3_fit.json')
if fit.exists():
    fitted = json.loads(fit.read_text())
    for n,v in fitted['curves'].items():
        globals()[n] = globals()[n].make(v)
    SHAPE.update(fitted['shape'])

def half(s,y):
    wings = np.exp(-(s/.51)**2)+np.exp(-((s-BASE)/.56)**2)
    taper = (.054+.052*np.exp(-((s-2.44)/.20)**2))*soft(1.75,2.34,s)*soft(1.09,1.23,y)
    taper += .026*soft(.81,.44,s)*soft(.60,.42,y)+.024*soft(1.69,2.23,s)*np.exp(-((y-1.035)/.092)**2)
    return section(y-.048*(s-1.3)*soft(.52,1.05,y))+.042*wings*soft(1.32,.85,y)-taper

def plain(x,y,s):
    x = np.abs(x)
    d = join(x-half(s,y),y-roof(s)+.084*x*x,.062)
    d = join(d,nose(np.minimum(y,1.065))-s+SHAPE['front']*x*x,.161)
    d = join(d,s-tail(y)+SHAPE['back']*x*x,.146)
    return join(d,.224+.096*soft(2.55,3.24,s)+.045*soft(.04,-.72,s)-y,.044)

FOLDS = ((.919,.061,.010),(.414,.029,.008))

def body(x,y,s):
    d = plain(x,y,s)
    flank = soft(.68,.8,np.abs(x))
    for h,slope,depth in FOLDS:
        d -= flank*depth*np.exp(-abs(y-h-slope*s)/.029)
    for a in (0,BASE):
        arch = ARCH-np.hypot(s-a,np.maximum(y-TYRE,0))
        d -= .011*flank*np.exp(-((arch+.032)/.067)**2)
        d = np.maximum(d,np.minimum(arch,np.abs(x)-.56))
    return d

def normal(p):
    g,l = gradient(body,p)
    return g/l

def seen(key,points):
    return lambda p: inside(np.asarray(points),project(CAM[key],p))*.0009

# Right-hand panels in the calibrated 1000 px views.
PANELS = [
    ('f','headlamp',[(552,224),(563,216),(587,216),(658,229),(767,255),(772,261),(743,283),(657,277),(608,266),(579,249)]),
    ('f','grille',[(757,286),(783,260),(914,245),(940,254),(918,325),(900,335),(812,347),(799,343)]),
    ('f','intake',[(759,410),(804,382),(940,355),(957,379),(921,400),(758,427)]),
    ('f','fog',[(636,362),(651,337),(663,330),(740,343),(771,364),(760,386),(661,381)]),
    ('r','taillamp',[(190,180),(218,174),(307,166),(343,168),(389,192),(388,196),(279,223),(251,209),(203,201)]),
    ('r','reflector',[(234,318),(339,316),(326,332),(313,337),(264,336)]),
    ('f','windscreen',[(379,65),(484,58),(578,59),(620,72),(744,157),(468,178)]),
    ('r','rear glass',[(85,145),(144,90),(330,91),(347,109),(300,143),(264,157),(155,163),(100,157)])]

def build(cell=.016):
    k = Skin(*surface(body,(-.03,.115,-1.06),(1.01,1.73,3.67),cell))
    k.split(-k.p[:,0])
    keep = k.middle()[:,0]>0
    k.t,k.of = k.t[keep],k.of[keep]
    def lay(p):
        return p-normal(p)*body(*p.T)[:,None]
    for h,slope,_ in FOLDS:
        k.score(lambda p:p[:,1]-h-slope*p[:,2],.018,lay,where=lambda p:p[:,0]>.69)
    for key,part,poly in PANELS:
        edge = seen(key,np.asarray(poly))
        k.region(part, lambda p: np.maximum(edge(p), p[:,2]-1.22 if key=='f' else 2.3-p[:,2]),
                 where=lambda p,n: (n @ np.array([.6,.1,-.8 if key=='f' else .8]) > .03) &
                 (p[:,0] > (.30 if part in ('headlamp','taillamp','fog','reflector') else -.01)))
    side = rounded([(.555,1.103),(.904,1.378),(1.115,1.497),(1.34,1.541),(1.626,1.549),
                    (2.318,1.526),(2.585,1.489),(2.827,1.405),(2.477,1.246),(1.578,1.163)],.029)
    def window(p):
        return np.maximum(inside(side,p[:,[2,1]]),.55-p[:,0])
    k.region('trim',window)
    def glass(p):
        x,y,s = p.T
        return np.maximum.reduce([window(p)+.018,.063-abs(s-1.578-.117*(y-1.163)),.016-abs(s-2.477+.565*(y-1.246))])
    k.region('side glass',glass)
    for door in (WHOLE,REAR):
        k.groove(lambda p:inside(door,p[:,[2,1]]),normal,where=lambda p,n:p[:,0]>.55)
    return k
