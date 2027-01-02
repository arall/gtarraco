"""Citroën C3 I, pre-facelift Exclusive. Right flank measured in c3i_sources.json."""
import json
from pathlib import Path
import numpy as np
from cameras import project
from shell import Skin, surface, gradient, soft, join, inside, fair, curve, rounded

GAME = 'citroen_c3_1'
L, WIDTH, H, BASE = 3.850, 1.667, 1.519, 2.460
TYRE, ARCH, RIM, FRONT_END = .294, .345, .205, -.735
STEERING, PLATES = ([-.345, .878, .85], .37), (.418, .818)
CARDS = {'lamp':dict(look=(.57,0,-.82), dots=950), 'tail':dict(dots=850),
         'grille':dict(dots=900), 'wheel':dict(dots=650), 'dash':dict(dots=740),
         'cups':dict(dots=250), 'console':dict(dots=880), 'intake':dict(dots=700)}
path = Path(__file__)
ERRORS = {'street': {'flat lamp': 3, 'skin': 6, 'light': .085},
          'light': {'skin': 18, 'light': .034, 'badge': 16}, 'far': {'skin': 28, 'light': .025}}
JOINTS = json.loads(path.with_name('c3i_joints.json').read_text())['joints']
CAM = json.loads(path.with_name('c3i_cameras.json').read_text())['cameras']
VIEWS = {n: ('photos/'+n+'.jpg', [0,0,*CAM[n]['size']]) for n in ('f','r')}
DOOR_FOOT = (.287,.323)
KEEP_DISTANT = {'side indicator', 'high brake light'}
# Fair the measured joints, especially the part hidden by the mirror.
A = np.array([(.467,.287),(.438,.452),(.42,.589),(.404,.765),(.392,.935),(.55,1.116),(.759,1.282),(.97,1.389),(1.23,1.44)])
B = np.array([(1.416,.323),(1.428,.502),(1.416,.66),(1.417,.817),(1.453,.968),(1.522,1.458)])
C = np.array([(2.012,.348),(2.041,.503),(2.135,.623),(2.29,.72),(2.302,.84),(2.264,.991),(2.166,1.368),(1.974,1.425)])
JOINT = {'A': A[:5], 'B': B[:5], 'C': C[:6]}
SHEET = np.vstack((A[:5], B[:5][::-1]))
WHOLE = np.vstack((A,B[::-1]))
REAR = np.vstack((B,[1.76,1.456],C[::-1]))

CURVES = ('roof','nose','tail','section')
SHAPE = {'front':.29,'back':.18}
roof = curve([(-.74,.65),(-.435,.82),(.24,.991),(.91,1.377),(1.51,H),(1.94,1.498),(2.54,1.343)])
nose = curve([(.18,-.666),(.44,FRONT_END),(.65,-.656),(.82,-.407),(.98,.24)])
tail = curve([(.25,3.021),(.502,3.115),(.736,3.026),(.974,2.948),(1.16,2.795),(1.384,2.49)])
section = fair([(.18,.78),(.34,.803),(.636,.834),(.814,.82),(.974,.766),(1.21,.686),(1.44,.593)])
fit = path.with_name('c3i_fit.json')
if fit.exists():
    fitted = json.loads(fit.read_text())
    for n,v in fitted['curves'].items():
        globals()[n] = globals()[n].make(v)
    SHAPE.update(fitted['shape'])

def half(s,y):
    return section(y-.034*(s-1.42)*soft(.3,.93,y))-.019*(s-1.28)**2

def plain(x,y,s):
    x = np.abs(x)
    d = join(x-half(s,y),y-roof(s)+.068*x*x-.008,.061)
    d = join(d,nose(np.minimum(y,.978))-s+SHAPE['front']*x*x,.162)
    d = join(d,s-tail(y)+SHAPE['back']*x*x-.02*soft(.75,.55,y),.145)
    return join(d,.201+.069*soft(2.57,3.,s)+.042*soft(.08,-.6,s)-y,.046)

def rear_plate(y):
    return 2.915-.33*(y-PLATES[1])

def recess(x,y):
    return join(np.abs(x)-.278,np.abs(y-PLATES[1])-.096,.04)

def body(x,y,s):
    d = join(plain(x,y,s),np.minimum(-recess(x,y),s-rear_plate(y)+.010),.007)
    flank = soft(.64,.78,np.abs(x))
    d -= flank*(.009*np.exp(-abs(y-.889-.043*s)/.031)+.006*np.exp(-abs(y-.295-.031*s)/.032))
    for a in (0,BASE):
        arch = ARCH-np.hypot(s-a,np.maximum(y-TYRE,0))
        d -= .019*flank*np.exp(-((arch+.037)/.078)**2)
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
    for h,slope in [(.889,.043),(.295,.031)]:
        k.score(lambda p:p[:,1]-h-slope*p[:,2],.018,lay,where=lambda p:p[:,0]>.69)
    for key, part, poly in [
        ('f','headlamp',[(536,422),(531,378),(536,368),(573,361),(644,355),(668,371),(751,433),(708,440),(628,440),(569,431)]),
        ('f','grille',[(660,362),(793,333),(898,298),(918,348),(915,386),(897,406),(852,428),(795,445),(771,443),(742,425)]),
        ('f','intake',[(724,565),(739,536),(765,516),(862,488),(947,451),(939,473),(912,495),(838,533),(768,557)]),
        ('f','fog',[(642,554),(648,538),(665,531),(688,531),(699,541),(694,558),(680,570),(651,573),(642,566)]),
        ('r','taillamp',[(403,380),(418,320),(448,249),(478,202),(502,170),(501,240),(510,384),(450,384)]),
        ('f','windscreen',[(305,79),(438,61),(551,50),(573,52),(617,75),(670,116),(727,175),(684,192),(562,207),(478,236),(416,254),(384,244),(361,171),(336,119)]),
        ('r','rear glass',[(86,197),(119,153),(166,106),(202,70),(277,68),(396,74),(518,90),(502,169),(474,208),(448,249),(333,226),(187,205)])]:
        edge = seen(key,np.array(poly)*CAM[key]['size'][0]/1000)
        k.region(part, lambda p: np.maximum(edge(p), p[:,2]-1.22 if key=='f' else 2.3-p[:,2]),
                 where=lambda p,n: (n @ np.array([.6,.1,-.8 if key=='f' else .8]) > .03) &
                 (p[:,0] > (.30 if part in ('headlamp','taillamp','fog','reflector') else -.01)))
    side = rounded([(.41,.936),(.572,1.116),(.776,1.278),(.98,1.373),(1.23,1.421),
                    (1.52,1.437),(1.76,1.432),(1.98,1.393),(2.166,1.337),(2.33,1.245),
                    (2.474,1.076),(2.468,1.023),(2.38,.999),(1.453,.968)],.033)
    def window(p):
        return np.maximum(inside(side,p[:,[2,1]]),.55-p[:,0])
    k.region('trim',window)
    def glass(p):
        x,y,s = p.T
        return np.maximum.reduce([window(p)+.018,.068-abs(s-1.453-.14*(y-.968)),
                                  .024-abs(s-2.264+.26*(y-.991)),.016-abs(s-.589-.17*(y-.94))])
    k.region('side glass',glass)
    for door in (WHOLE,REAR):
        k.groove(lambda p:inside(door,p[:,[2,1]]),normal,
                 where=lambda p,n:(p[:,0]>.55) & (n[:,0]>.45))
    return k
