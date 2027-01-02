"""2007 Clio III Phase I, five doors. Right flank measured in two views."""
import json
from pathlib import Path
import numpy as np
from cameras import project
from shell import Skin, surface, gradient, soft, join, inside, fair, curve, rounded

GAME = 'renault_clio_3'
L, WIDTH, H, BASE = 3.986, 1.707, 1.493, 2.575
TYRE, ARCH, RIM, FRONT_END = .296, .351, .203, -.805
STEERING, PLATES = ([-.372, .87, .81], .37), (.437, .467)
CARDS = {'lamp':dict(look=(.57,0,-.82), dots=950), 'tail':dict(dots=850),
         'grille':dict(dots=900), 'wheel':dict(dots=650), 'dash':dict(dots=740),
         'cups':dict(dots=250), 'console':dict(dots=880), 'intake':dict(dots=700)}
ERRORS = {'street': {'flat lamp': 3, 'skin': 6, 'light': .085},
          'light': {'skin': 18, 'light': .034, 'badge': 16}, 'far': {'skin': 28, 'light': .025}}
KEEP_DISTANT = {'side indicator', 'high brake light'}
path = Path(__file__)
CAM = json.loads(path.with_name('clio3_cameras.json').read_text())['cameras']
LINES = json.loads(path.with_name('clio3_lines.json').read_text())
VIEWS = {n: ('photos/'+n+'.jpg', [0,0,*CAM[n]['size']]) for n in ('f','r')}
DOOR_FOOT = (.313,.305)
# Sill depth and the upper ends of A and C are inferred; no orthogonal side view.
A = np.array([(.417,.313),(.385,.375),(.372,.548),(.383,.745),(.335,.937),
              (.62,1.123),(.943,1.333),(1.1,1.401),(1.32,1.439),(1.584,1.443)])
B = np.array([(1.435,.305),(1.433,.414),(1.441,.584),(1.46,.79),(1.504,.978),(1.584,1.443)])
C = np.array([(1.936,.313),(2.029,.342),(2.177,.496),(2.411,.803),(2.524,1.04),
              (2.558,1.373),(2.262,1.422),(1.926,1.442)])
JOINT = {'A': A[:5], 'B': B[:5], 'C': C[:5]}
SHEET = np.vstack((A[:5], B[:5][::-1]))
WHOLE = np.vstack((A,B[-2::-1]))
REAR = np.vstack((B,C[::-1]))
CURVES = ('roof','nose','tail','section')
SHAPE = {'front':.318, 'back':.192}
roof = curve([(-.805,.663),(-.54,.783),(.137,.953),(.785,1.346),(1.104,1.464),
              (1.65,H),(2.197,1.475),(2.765,1.405),(3.12,1.16)])
nose = curve([(.207,-.748),(.447,FRONT_END),(.637,-.772),(.793,-.53),(.947,.106)])
tail = curve([(.222,3.097),(.504,L+FRONT_END),(.695,3.127),(.973,3.086),(1.425,2.752)])
section = fair([(.21,.733),(.311,.767),(.56,.837),(.754,.85),(.91,.839),(1.026,.808),
                (1.223,.76),(1.437,.705),(1.497,.638)])

def half(s,y):
    return section(y-.034*(s-1.48)*soft(.43,.97,y))-.006*(s-1.37)**2

JOINTS = {k:np.column_stack((v,half(*v.T))).tolist() for k,v in zip('ABC',(A,B,C))}

def plain(x,y,s):
    d = join(np.abs(x)-half(s,y), y-roof(s)+.075*x*x,.064)
    d = join(d,nose(np.minimum(y,.932))-s+SHAPE['front']*x*x,.151)
    d = join(d,s-tail(y)+SHAPE['back']*x*x,.132)
    return join(d,.219+.046*soft(2.56,3.06,s)-y,.052)

def rear_plate(y):
    return 3.137-.032*(y-PLATES[1])

def recess(x,y):
    return join(np.abs(x)-.281,np.abs(y-PLATES[1])-.086,.025)

FOLDS = ((.707,.053),(.324,.004))

def body(x,y,s):
    d = join(plain(x,y,s),np.minimum(-recess(x,y),s-rear_plate(y)+.009),.006)
    flank = soft(.645,.775,np.abs(x))
    for h,slope in FOLDS:
        d -= flank*.005*np.exp(-abs(y-h-slope*s)/.032)
    for a in (0,BASE):
        arch = ARCH-np.hypot(s-a,np.maximum(y-TYRE,0))
        d -= .012*flank*np.exp(-((arch+.035)/.073)**2)
        d = np.maximum(d,np.minimum(arch,np.abs(x)-.56))
    return d

def normal(p):
    g,l = gradient(body,p)
    return g/l

def seen(key,points):
    return lambda p: inside(np.asarray(points),project(CAM[key],p))*.0009

def build(cell=.016):
    k = Skin(*surface(body,(-.03,.125,-1.02),(.97,1.67,3.45),cell))
    k.split(-k.p[:,0])
    keep = k.middle()[:,0]>0
    k.t,k.of = k.t[keep],k.of[keep]
    def lay(p):
        return p-normal(p)*body(*p.T)[:,None]
    for h,slope in FOLDS:
        k.score(lambda p:p[:,1]-h-slope*p[:,2],.018,lay,where=lambda p:p[:,0]>.69)
    for key in ('f','r'):
        for part,poly in LINES[key].items():
            edge = seen(key,2*np.asarray(poly))
            k.region(part, lambda p: np.maximum(edge(p), p[:,2]-1.24 if key=='f' else 2.3-p[:,2]),
                     where=lambda p,n: (n @ np.array([.6,.1,-.8 if key=='f' else .8]) > .03) &
                     (p[:,0] > (.30 if part in ('headlamp','taillamp','fog','trim') else -.01)))
    side = rounded([(.303,.923),(.568,1.105),(.936,1.321),(1.092,1.387),(1.299,1.426),
                    (1.58,1.44),(1.96,1.432),(2.225,1.41),(2.425,1.368),(2.399,1.056),
                    (2.33,1.026),(2.169,1.015),(1.5,.978)],.041)
    def window(p):
        return np.maximum(inside(side,p[:,[2,1]]),.55-p[:,0])
    k.region('trim',window)
    def glass(p):
        x,y,s = p.T
        return np.maximum.reduce([window(p)+.018,.092-abs(s-1.504-.18*(y-.978)),
                                  .016-abs(s-2.169-.115*(y-1.02)),.488-s])
    k.region('side glass',glass)
    for door in (WHOLE,REAR):
        k.groove(lambda p:inside(door,p[:,[2,1]]),normal,where=lambda p,n:p[:,0]>.55)
    return k
