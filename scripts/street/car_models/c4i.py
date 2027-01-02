"""C4 I five-door, phase one. Right-hand flank, May 2007."""
import json
from pathlib import Path
import numpy as np
from cameras import project
from shell import Skin, surface, gradient, soft, join, inside, fair, curve, rounded

GAME = 'citroen_c4_1'
L, WIDTH, H, BASE = 4.260, 1.773, 1.458, 2.608
TYRE, ARCH, RIM, FRONT_END = .316, .365, .221, -.920
STEERING, PLATES = ([-.376, .90, .907], .36), (.288, .571)
CARDS = {'lamp':dict(look=(.54,0,-.84), dots=950), 'tail':dict(dots=950),
         'grille':dict(dots=900), 'wheel':dict(dots=650), 'dash':dict(dots=740),
         'cups':dict(dots=250), 'console':dict(dots=880), 'intake':dict(dots=700)}
ERRORS = {'street': {'flat lamp': 3, 'skin': 6, 'light': .085},
          'light': {'skin': 18, 'light': .034, 'badge': 16}, 'far': {'skin': 28, 'light': .025}}
KEEP_DISTANT = {'side indicator', 'high brake light'}
path = Path(__file__)
JOINTS = json.loads(path.with_name('c4i_joints.json').read_text())['joints']
CAM = json.loads(path.with_name('c4i_cameras.json').read_text())['cameras']
VIEWS = {n: ('photos/'+n+'.jpg', [0,0,*CAM[n]['size']]) for n in ('f','r')}
VIEWS['cabin'] = ('photos/alt.jpg', [0,0,3648,2736])
# Fair the measured lower seams. Rear edge, sill and upper frames estimated.
DOOR_FOOT = (.245,.258)
A = np.array([(.46,.245),(.442,.37),(.421,.61),(.405,.78),(.421,.97),(.77,1.18),(1.07,1.333),(1.35,1.395),(1.59,1.414)])
B = np.array([(1.66,.258),(1.66,.43),(1.666,.65),(1.672,.84),(1.694,.989),(1.76,1.413)])
C = np.array([(2.182,.276),(2.22,.512),(2.35,.69),(2.65,.901),(2.83,1.086),(2.73,1.207),(2.468,1.326)])
JOINT = {'A': A[:5], 'B': B[:5], 'C': C[:5]}
SHEET = np.vstack((A[:5], B[:5][::-1]))
WHOLE = np.vstack((A,B[::-1]))
REAR = np.vstack((B,[2.13,1.387],C[::-1]))
CURVES = ('roof','nose','tail','section')
SHAPE = {'front':.32,'back':.16}
roof = curve([(-.92,.68),(-.57,.806),(.05,.943),(.81,1.288),(1.27,1.423),(1.68,H),(2.35,1.411),(2.97,1.316)])
nose = curve([(.16,-.862),(.44,FRONT_END),(.64,-.886),(.77,-.65),(.95,.052)])
tail = curve([(.19,3.242),(.477,3.34),(.7,3.316),(.98,3.267),(1.34,2.974)])
section = fair([(.17,.794),(.34,.841),(.62,.878),(.818,.875),(.97,.823),(1.2,.727),(1.415,.597)])
fit = path.with_name('c4i_fit.json')
if fit.exists():
    fitted = json.loads(fit.read_text())
    for n,v in fitted['curves'].items():
        globals()[n] = globals()[n].make(v)
    SHAPE.update(fitted['shape'])

def half(s,y):
    return section(y-.029*(s-1.3)*soft(.42,.92,y))-.005*(s-1.35)**2

def plain(x,y,s):
    x = np.abs(x)
    d = join(x-half(s,y),y-roof(s)+.071*x*x,.068)
    d = join(d,nose(np.minimum(y,.925))-s+SHAPE['front']*x*x,.175)
    d = join(d,s-tail(y)+SHAPE['back']*x*x,.142)
    return join(d,.177+.051*soft(2.55,3.18,s)+.033*soft(.04,-.7,s)-y,.051)

def rear_plate(y):
    return 3.295-.12*(y-PLATES[1])

def recess(x,y):
    return join(np.abs(x)-.284,np.abs(y-PLATES[1])-.089,.034)

FOLDS = ((.805,.035,.008),(.355,.026,.007))

def body(x,y,s):
    d = join(plain(x,y,s),np.minimum(-recess(x,y),s-rear_plate(y)+.008),.007)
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

# Traced at half resolution, without flipping the right side.
PANELS = [
    ('f','headlamp',[(447,327),(525,371),(550,380),(673,396),(689,405),(735,467),(722,472),(625,475),(541,466),(510,455),(444,368),(442,351)]),
    ('f','grille',[(688,398),(856,358),(941,345),(964,392),(918,415),(752,465),(730,439)]),
    ('f','intake',[(669,587),(718,579),(757,554),(952,478),(986,459),(975,507),(946,539),(797,606),(764,621),(670,635)]),
    ('f','fog',[(540,577),(603,588),(670,587),(670,635),(600,632),(559,617)]),
    ('r','taillamp',[(240,119),(257,110),(274,119),(315,167),(378,242),(379,250),(353,264),(312,267),(249,262),(264,232)]),
    ('r','reflector',[(210,450),(219,448),(255,453),(292,478),(294,485),(267,485),(231,479),(216,467)]),
    ('f','windscreen',[(259,69),(322,58),(432,54),(524,62),(583,80),(683,139),(754,201),(610,211),(441,240),(350,250)]),
    ('r','rear glass',[(62,98),(168,106),(239,119),(263,231),(253,235),(145,216),(66,198)])]

def build(cell=.016):
    k = Skin(*surface(body,(-.03,.115,-1.06),(.97,1.67,3.57),cell))
    k.split(-k.p[:,0])
    keep = k.middle()[:,0]>0
    k.t,k.of = k.t[keep],k.of[keep]
    def lay(p):
        return p-normal(p)*body(*p.T)[:,None]
    for h,slope,_ in FOLDS:
        k.score(lambda p:p[:,1]-h-slope*p[:,2],.018,lay,where=lambda p:p[:,0]>.69)
    for key,part,poly in PANELS:
        edge = seen(key,2*np.asarray(poly))
        k.region(part, lambda p: np.maximum(edge(p), p[:,2]-1.22 if key=='f' else 2.3-p[:,2]),
                 where=lambda p,n: (n @ np.array([.6,.1,-.8 if key=='f' else .8]) > .03) &
                 (p[:,0] > (.30 if part in ('headlamp','taillamp','fog','reflector') else -.01)))
    side = rounded([(.431,.946),(.791,1.162),(1.08,1.306),(1.353,1.376),(1.76,1.394),
                    (2.117,1.369),(2.51,1.306),(2.978,1.112),(2.514,1.014),(1.68,.977)],.034)
    def window(p):
        return np.maximum(inside(side,p[:,[2,1]]),.55-p[:,0])
    k.region('trim',window)
    def glass(p):
        x,y,s = p.T
        return np.maximum.reduce([window(p)+.018,.064-abs(s-1.694-.156*(y-.989)),.017-abs(s-.694-.41*(y-.96))])
    k.region('side glass',glass)
    for door in (WHOLE,REAR):
        k.groove(lambda p:inside(door,p[:,[2,1]]),normal,where=lambda p,n:p[:,0]>.55)
    return k
