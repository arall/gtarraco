"""206 XT, right flank of the 2004 five-door."""
import json
from pathlib import Path
import numpy as np
from cameras import project
from shell import Skin, surface, gradient, soft, join, inside, fair, curve, rounded

GAME = 'peugeot_206'
L, WIDTH, H, BASE = 3.835, 1.652, 1.428, 2.442
TYRE, ARCH, RIM, FRONT_END = .282, .346, .189, -.786
STEERING, PLATES = ([-.36, .86, .79], .37), (.342, .784)
CARDS = {'lamp':dict(look=(.57,0,-.82), dots=950), 'tail':dict(dots=850),
         'grille':dict(dots=900), 'wheel':dict(dots=650), 'dash':dict(dots=740),
         'cups':dict(dots=250), 'console':dict(dots=880), 'intake':dict(dots=700)}
path = Path(__file__)
ERRORS = {'street': {'flat lamp': 3, 'skin': 6, 'light': .085},
          'light': {'skin': 18, 'light': .034, 'badge': 16}, 'far': {'skin': 28, 'light': .025}}
JOINTS = json.loads(path.with_name('p206_joints.json').read_text())['joints']
CAM = json.loads(path.with_name('p206_cameras.json').read_text())['cameras']
VIEWS = {n: ('photos/'+n+'.jpg', [0,0,*CAM[n]['size']]) for n in ('f','r')}
DOOR_FOOT = (.35,.39)
KEEP_DISTANT = {'repeater', 'high brake light'}
# Fair the measured joints, especially the part hidden by the mirror.
A = np.array([(.443,.348),(.39,.425),(.365,.67),(.40,.84),(.425,.92),(.53,1.02),(.71,1.17),(.91,1.31),(1.06,1.365)])
B = np.array([(1.386,.382),(1.34,.55),(1.343,.72),(1.37,.90),(1.42,1.06),(1.48,1.23),(1.545,1.38)])
C = np.array([(1.96,.41),(2.11,.61),(2.22,.77),(2.276,.924),(2.292,1.08),(2.288,1.235),(2.255,1.30),(2.16,1.344)])
A[:,0] += .03
B[:,0] += .044
C[:,0] += .017
JOINT = {'A': A[:5], 'B': B[:4], 'C': C[:4]}
SHEET = np.vstack((A[:5], B[:4][::-1]))
WHOLE = np.vstack((A, [1.28,1.386], B[::-1]))
REAR = np.vstack((B,[1.86,1.376],C[::-1]))

CURVES = ('roof','nose','tail','section')
SHAPE = {'front':.27,'back':.19}
roof = curve([(-.79,.67),(-.53,.777),(.14,.933),(.99,1.356),(1.52,H),(2.12,1.407),(2.59,1.325)])
nose = curve([(.18,-.691),(.421,FRONT_END),(.634,-.739),(.82,-.47),(.94,.06)])
tail = curve([(.24,2.964),(.519,3.049),(.77,2.979),(.982,2.925),(1.36,2.55)])
section = fair([(.19,.742),(.38,.766),(.57,.804),(.73,.82),(.90,.784),(1.13,.719),(1.39,.614)])
fit = path.with_name('p206_fit.json')
if fit.exists():
    fitted = json.loads(fit.read_text())
    for n,v in fitted['curves'].items():
        globals()[n] = globals()[n].make(v)
    SHAPE.update(fitted['shape'])

def half(s,y):
    return section(y-.026*(s-1.37)*soft(.36,.88,y))-.006*(s-1.43)**2

def plain(x,y,s):
    x = np.abs(x)
    d = join(x-half(s,y),y-roof(s)+.068*x*x,.061)
    d = join(d,nose(np.minimum(y,.94))-s+SHAPE['front']*x*x,.162)
    d = join(d,s-tail(y)+SHAPE['back']*x*x,.145)
    return join(d,.201+.069*soft(2.57,3.,s)+.042*soft(.08,-.6,s)-y,.046)

def rear_plate(y):
    return 2.964-.19*(y-PLATES[1])

def recess(x,y):
    return join(np.abs(x)-.278,np.abs(y-PLATES[1])-.096,.04)

def body(x,y,s):
    d = join(plain(x,y,s),np.minimum(-recess(x,y),s-rear_plate(y)+.010),.007)
    flank = soft(.64,.78,np.abs(x))
    d -= flank*(.006*np.exp(-abs(y-.775-.031*s)/.034)+.007*np.exp(-abs(y-.265-.027*s)/.028))
    for a in (0,BASE):
        arch = ARCH-np.hypot(s-a,np.maximum(y-TYRE,0))
        d -= .021*flank*np.exp(-((arch+.028)/.082)**2)
        d = np.maximum(d,np.minimum(arch,np.abs(x)-.56))
    return d

def normal(p):
    g,l = gradient(body,p)
    return g/l

def seen(key,points):
    return lambda p: inside(np.asarray(points),project(CAM[key],p))*.0018

def build(cell=.016):
    k = Skin(*surface(body,(-.03,.125,-1.02),(.97,1.67,3.57),cell))
    k.split(-k.p[:,0])
    keep = k.middle()[:,0]>0
    k.t,k.of = k.t[keep],k.of[keep]
    for key,poly in [('f',[(460,511),(475,503),(569,509),(711,485),(830,443),(836,480),(720,531),(604,557),(543,555),(479,538),(461,521)]),
                     ('r',[(163,409),(352,450),(475,455),(482,466),(469,486),(405,502),(346,501),(150,462)])]:
        edge = seen(key,np.asarray(poly)*2)
        k.region('trim',lambda p:np.maximum(edge(p),p[:,2] if key=='f' else BASE-p[:,2]))
    k.region('trim',lambda p:np.maximum.reduce([abs(p[:,1]-.495-.042*p[:,2])-.032,.44-p[:,2],p[:,2]-2.06,.73-p[:,0]]))
    for key, part, poly in [
        ('f','headlamp',[(469,400),(474,398),(558,417),(626,438),(684,460),(700,474),(684,480),(582,485),(548,480),(511,460),(488,440),(473,418)]),
        ('f','grille',[(678,457),(764,433),(820,418),(818,449),(781,469),(697,488),(700,474)]),
        ('f','intake',[(603,552),(660,533),(779,492),(813,475),(816,506),(706,552),(645,563)]),
        ('f','fog',[(516,574),(524,565),(547,561),(565,565),(573,577),(560,587),(537,589),(520,583)]),
        ('r','taillamp',[(340,402),(347,370),(359,349),(387,336),(440,327),(501,323),(513,326),(515,339),(509,353),(486,374),(456,391),(426,402),(397,407),(351,408)]),
        ('r','reflector',[(159,485),(193,490),(205,499),(206,507),(199,513),(174,511),(160,504)]),
        ('f','windscreen',[(268,124),(371,116),(467,116),(519,123),(685,232),(643,242),(512,258),(359,272),(327,271)]),
        ('r','rear glass',[(117,267),(131,241),(215,165),(283,158),(391,162),(482,171),(488,177),(468,226),(443,276),(424,294),(390,302),(348,304),(235,294),(158,284)])]:
        edge = seen(key, np.asarray(poly)*2)
        k.region(part, lambda p: np.maximum(edge(p), p[:,2]-1.22 if key=='f' else 2.3-p[:,2]),
                 where=lambda p,n: n @ np.array([.6,.1,-.8 if key=='f' else .8]) > .03)
    side = rounded([(.49,.902),(.692,1.104),(.965,1.291),(1.165,1.345),(1.55,1.353),
                    (1.94,1.327),(2.187,1.264),(2.19,1.14),(2.112,.973),(1.855,.937),(1.392,.911)],.055)
    side[:,0] += .035
    def window(p):
        return np.maximum(inside(side,p[:,[2,1]]),.55-p[:,0])
    k.region('trim',window)
    def glass(p):
        x,y,s = p.T
        return np.maximum.reduce([window(p)+.014,.065-abs(s-1.414-.34*(y-.90))])
    k.region('side glass',glass)
    for door in (WHOLE,REAR):
        k.groove(lambda p:inside(door,p[:,[2,1]]),normal,where=lambda p,n:p[:,0]>.55)
    return k
