"""J11 ST, measured on the right side of the silver 2015 car."""
import json
from pathlib import Path
import numpy as np
from cameras import project
from shell import Skin, surface, gradient, soft, join, inside, fair, curve, rounded

GAME = 'nissan_qashqai_2'
L, WIDTH, H, BASE = 4.377, 1.806, 1.590, 2.646
TYRE, ARCH, RIM, FRONT_END = .348, .407, .226, -.93
STEERING, PLATES = ([-.375, .938, .91], .40), (.54, .90)
CARDS = {'lamp':dict(look=(.57,0,-.82), dots=950), 'tail':dict(dots=850),
         'grille':dict(dots=900), 'wheel':dict(dots=650), 'dash':dict(dots=740),
         'cups':dict(dots=250), 'console':dict(dots=880), 'intake':dict(dots=700)}
path = Path(__file__)
ERRORS = {'street': {'flat lamp': 3, 'skin': 6, 'light': .085},
          'light': {'skin': 14, 'light': .045}, 'far': {'skin': 28, 'light': .025}}
JOINTS = json.loads(path.with_name('qashqai_joints.json').read_text())['joints']
CAM = json.loads(path.with_name('qashqai_cameras.json').read_text())['cameras']
VIEWS = {n: ('photos/'+n+'.jpg', [0,0,*CAM[n]['size']]) for n in ('f','r')}
DOOR_FOOT = (.436,.498)
JOINT = {n: np.asarray(v)[:,:2] for n,v in JOINTS.items()}
A,B,C = (JOINT[n] for n in 'ABC')
SHEET = np.vstack((A[A[:,1]<1.07], [.54,1.075], [1.627,1.112], B[B[:,1]<1.11][::-1]))
WHOLE = np.vstack((A, [1.30,1.501], [1.702,1.514], B[::-1]))
REAR = np.vstack((B,[1.702,1.514],[2.09,1.504],C[::-1],[2.51,.77],
                  [(BASE-.47*np.cos(a), TYRE+.47*np.sin(a)) for a in np.linspace(1.22,.36,10)]))

CURVES = ('roof','nose','tail','section')
SHAPE = {'front':.27,'back':.19}
roof = curve([(-.93,.81),(-.54,.964),(.22,1.074),(1.14,1.532),(1.74,H),(2.48,1.555),(3.04,1.49)])
nose = curve([(.22,-.872),(.42,FRONT_END),(.66,-.897),(.86,-.787),(1.,-.44)])
tail = curve([(.31,3.36),(.56,3.447),(.95,3.406),(1.18,3.32),(1.53,2.99)])
section = fair([(.25,.856),(.48,.893),(.69,.897),(.94,.887),(1.10,.81),(1.32,.735),(1.55,.64)])
fit = path.with_name('qashqai_fit.json')
if fit.exists():
    fitted = json.loads(fit.read_text())
    for n,v in fitted['curves'].items():
        globals()[n] = globals()[n].make(v)
    SHAPE.update(fitted['shape'])

def half(s,y):
    return section(y-.059*(s-1.52)*soft(.52,.98,y))-.004*(s-1.65)**2

def plain(x,y,s):
    x = np.abs(x)
    d = join(x-half(s,y),y-roof(s)+.092*x*x,.105)
    d = join(d,nose(y)-s+SHAPE['front']*x*x-.073*x*x*soft(.70,.91,y),.166)
    d = join(d,s-tail(y)+SHAPE['back']*x*x,.162)
    return join(d,.207+.064*soft(2.89,3.39,s)-y,.045)

def rear_plate(y):
    return 3.351-.16*(y-PLATES[1])

def recess(x,y):
    return join(np.abs(x)-.302,np.abs(y-PLATES[1])-.094,.034)

def body(x,y,s):
    d = join(plain(x,y,s),np.minimum(-recess(x,y),s-rear_plate(y)+.010),.007)
    flank = soft(.73,.86,np.abs(x))
    d -= flank*(.008*np.exp(-abs(y-.864-.057*s)/.026)+.006*np.exp(-abs(y-.461-.033*s)/.028))
    for a in (0,BASE):
        arch = ARCH-np.hypot(s-a,np.maximum(y-TYRE,0))
        d = np.maximum(d,np.minimum(arch,np.abs(x)-.59))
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
    k.region('skirt',lambda p: p[:,1]-.403-.036*p[:,2]+.084*soft(.42,.05,p[:,2]))
    for a in (0,BASE):
        k.region('skirt',lambda p: np.maximum(.7-p[:,0],np.hypot(p[:,2]-a,np.maximum(p[:,1]-TYRE,0))-.472))
    for key,part,poly in [
        ('f','headlamp',[(1015,488),(1100,506),(1280,529),(1398,607),(1355,631),(1210,605),(1090,573)]),
        ('f','grille',[(1280,529),(1700,529),(1700,644),(1550,656),(1398,607)]),
        ('f','intake',[(1350,839),(1355,820),(1383,792),(1420,779),(1700,764),(1700,863),(1486,871),(1418,869)]),
        ('f','fog',[(1187,815),(1210,792),(1260,792),(1299,822),(1290,852),(1220,865)]),
        ('r','taillamp',[(325,428),(475,388),(607,366),(682,359),(710,358),(720,366),(717,382),(706,402),(679,418),(612,446),(604,457),(601,485),(365,486),(352,482)]),
        ('r','reflector',[(366,782),(457,783),(444,800),(393,800)]),
        ('f','windscreen',[(678,175),(1020,163),(1200,184),(1470,381),(1130,389),(861,378),(820,368)]),
        ('r','rear glass',[(129,388),(243,241),(528,214),(590,243),(522,326),(390,369)])]:
        edge = seen(key,poly)
        k.region(part,lambda p: np.maximum(edge(p),p[:,2]-1.24 if key=='f' else 2.6-p[:,2]),
                 where=lambda p,n: n @ np.array([.6,.1,-.8 if key=='f' else .8]) > .03)
    side = rounded([(.55,1.066),(.71,1.234),(1.11,1.445),(1.33,1.496),(1.70,1.514),
                    (2.42,1.476),(2.65,1.446),(2.78,1.337),(2.53,1.248),(2.08,1.131),(1.62,1.112)],.052)
    def window(p):
        return np.maximum(inside(side,p[:,[2,1]]),.55-p[:,0])
    k.region('trim',window)
    def glass(p):
        x,y,s = p.T
        return np.maximum.reduce([window(p)+.014,.082-abs(s-1.627-.19*(y-1.112)),
                                  .019-abs(s-2.533+.49*(y-1.248))])
    k.region('side glass',glass)
    for door in (WHOLE,REAR):
        k.groove(lambda p:inside(door,p[:,[2,1]]),normal,where=lambda p,n:p[:,0]>.55)
    return k
