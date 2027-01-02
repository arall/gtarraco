"""Launch Sandero III: two left quarters, measured on the silver hatch."""
import json
from pathlib import Path
import numpy as np
from cameras import project
from shell import Skin, surface, gradient, soft, join, inside, fair, curve, rounded

GAME = 'dacia_sandero_3'
L, WIDTH, H, BASE = 4.088, 1.848, 1.499, 2.604
TYRE, ARCH, RIM, FRONT_END = .302, .384, .211, -.830
STEERING, PLATES = ([-.365, .864, .825], .37), (.518, .554)
CARDS = {'lamp':dict(look=(.57,0,-.82), dots=950), 'tail':dict(dots=850),
         'grille':dict(dots=900), 'wheel':dict(dots=650), 'dash':dict(dots=740),
         'cups':dict(dots=250), 'console':dict(dots=880), 'intake':dict(dots=700)}
path = Path(__file__)
ERRORS = {'street': {'flat lamp': 3, 'skin': 6, 'light': .085},
          'light': {'skin': 18, 'light': .034, 'badge': 16}, 'far': {'skin': 28, 'light': .025}}
JOINTS = json.loads(path.with_name('sandero3_joints.json').read_text())['joints']
CAM = json.loads(path.with_name('sandero3_cameras.json').read_text())['cameras']
VIEWS = {n: ('photos/'+n+'.jpg', [0,0,*CAM[n]['size']]) for n in ('f','r')}
DOOR_FOOT = (.285,.289)
KEEP_DISTANT = {'side indicator', 'high brake light'}
# Fitted through the paired joint samples. The mirror hides the A return.
A = np.array([(.480,.285),(.463,.42),(.437,.62),(.430,.74),(.461,.949),(.75,1.161),(1.07,1.351),(1.25,1.406),(1.42,1.429)])
B = np.array([(1.447,.289),(1.442,.52),(1.44,.69),(1.452,.875),(1.483,1.004),(1.571,1.435)])
C = np.array([(2.034,.298),(2.088,.338),(2.164,.505),(2.36,.80),(2.439,1.03),(2.467,1.191),(2.524,1.35),(2.31,1.395)])
JOINT = {'A': A[:5], 'B': B[:5], 'C': C[:5]}
SHEET = np.vstack((A[:5], B[:5][::-1]))
WHOLE = np.vstack((A,B[::-1]))
REAR = np.vstack((B,[1.93,1.43],C[::-1]))

CURVES = ('roof','nose','tail','section')
SHAPE = {'front':.26,'back':.154}
roof = curve([(-.83,.772),(-.56,.88),(.18,1.048),(.97,1.404),(1.56,H),(2.27,1.477),(2.83,1.416)])
nose = curve([(.19,-.81),(.50,FRONT_END),(.702,-.794),(.795,-.735),(.90,-.49),(1.05,.16)])
tail = curve([(.24,3.201),(.46,L+FRONT_END),(.676,3.236),(.94,3.189),(1.105,3.127),(1.436,2.82)])
section = fair([(.21,.795),(.31,.822),(.52,.833),(.69,.839),(.844,.829),(.96,.793),(1.18,.709),(1.43,.615)])

def half(s,y):
    shoulder = section(y-.046*(s-1.4)*soft(.5,.96,y))
    wings = .077*np.exp(-(s/.344)**2)+.076*np.exp(-((s-BASE)/.442)**2)
    return shoulder+wings*soft(.96,.68,y)

def plain(x,y,s):
    x = np.abs(x)
    d = join(x-half(s,y),y-roof(s)+.068*x*x,.061)
    d = join(d,nose(np.minimum(y,1.045))-s+SHAPE['front']*x*x,.162)
    d = join(d,s-tail(y)+SHAPE['back']*x*x,.145)
    return join(d,.201+.069*soft(2.57,3.,s)+.042*soft(.08,-.6,s)-y,.046)

def rear_plate(y):
    return 3.204-.09*(y-PLATES[1])

def recess(x,y):
    return join(np.abs(x)-.278,np.abs(y-PLATES[1])-.096,.04)

def body(x,y,s):
    d = join(plain(x,y,s),np.minimum(-recess(x,y),s-rear_plate(y)+.010),.007)
    flank = soft(.64,.78,np.abs(x))
    d -= flank*(.009*np.exp(-abs(y-.77-.049*s)/.031)+.006*np.exp(-abs(y-.365-.012*s)/.032))
    for a in (0,BASE):
        arch = ARCH-np.hypot(s-a,np.maximum(y-TYRE,0))
        d -= .012*flank*np.exp(-((arch+.028)/.082)**2)
        d = np.maximum(d,np.minimum(arch,np.abs(x)-.56))
    return d

def normal(p):
    g,l = gradient(body,p)
    return g/l

def seen(key,points):
    return lambda p: inside(np.asarray(points),project(CAM[key],p*[-1,1,1])*1200/CAM[key]['size'][0])*.003

def build(cell=.016):
    k = Skin(*surface(body,(-.03,.125,-1.02),(.97,1.67,3.57),cell))
    k.split(-k.p[:,0])
    keep = k.middle()[:,0]>0
    k.t,k.of = k.t[keep],k.of[keep]
    def lay(p):
        return p-normal(p)*body(*p.T)[:,None]
    for h,slope in [(.77,.049),(.365,.012)]:
        k.score(lambda p:p[:,1]-h-slope*p[:,2],.018,lay,where=lambda p:p[:,0]>.69)
    for key, part, poly in [
        ('f','headlamp',[(302,388),(325,371),(472,355),(532,345),(523,377),(503,395),(456,402),(330,422)]),
        ('f','grille',[(118,360),(327,369),(302,388),(330,423),(286,454),(126,443)]),
        ('f','intake',[(115,485),(232,500),(286,506),(356,563),(121,541)]),
        ('f','fog',[(334,519),(381,515),(414,495),(449,494),(474,550),(406,553),(385,536),(350,535)]),
        ('r','taillamp',[(688,294),(694,288),(803,286),(834,291),(852,302),(853,322),(819,351),(733,352),(717,339)]),
        ('r','reflector',[(778,526),(853,520),(832,546),(817,550),(783,550)]),
        ('r','trim',[(751,552),(817,550),(884,515),(1090,496),(1085,548),(754,574)]),
        ('f','windscreen',[(279,246),(385,169),(469,132),(561,129),(753,138),(635,269),(595,272)]),
        ('r','rear glass',[(766,163),(866,151),(1012,160),(1092,250),(876,259),(790,243),(747,203)])]:
        edge = seen(key,poly)
        k.region(part, lambda p: np.maximum(edge(p), p[:,2]-1.22 if key=='f' else 2.3-p[:,2]),
                 where=lambda p,n: (n @ np.array([.6,.1,-.8 if key=='f' else .8]) > .03) &
                 (p[:,0] > (.30 if part in ('headlamp','taillamp','fog','reflector') else -.01)))
    side = rounded([(.444,.958),(.78,1.18),(1.065,1.332),(1.245,1.385),(1.57,1.416),
                    (1.94,1.408),(2.30,1.376),(2.524,1.335),(2.467,1.191),(2.274,1.074),(2.12,1.04),(1.483,1.004),(.55,.942)],.032)
    def window(p):
        return np.maximum(inside(side,p[:,[2,1]]),.55-p[:,0])
    k.region('trim',window)
    def glass(p):
        x,y,s = p.T
        return np.maximum.reduce([window(p)+.019,.062-abs(s-1.483-.204*(y-1.004)),.021-abs(s-2.30-.52*(y-1.11)),.627-s])
    k.region('side glass',glass)
    for door in (WHOLE,REAR):
        k.groove(lambda p:inside(door,p[:,[2,1]]),normal,where=lambda p,n:p[:,0]>.55)
    return k
