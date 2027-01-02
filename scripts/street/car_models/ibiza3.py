"""SEAT Ibiza 6L Sport, left flank of the 2005 five-door."""
import json
from pathlib import Path
import numpy as np
from cameras import project
from shell import Skin, surface, gradient, soft, join, inside, fair, curve, rounded

GAME = 'seat_ibiza_3'
L, WIDTH, H, BASE = 3.953, 1.698, 1.441, 2.460
TYRE, ARCH, RIM, FRONT_END = .286, .339, .203, -.822
STEERING, PLATES = ([-.365, .864, .825], .37), (.465, .509)
CARDS = {'lamp':dict(look=(.57,0,-.82), dots=950), 'tail':dict(dots=850),
         'grille':dict(dots=900), 'wheel':dict(dots=650), 'dash':dict(dots=740),
         'cups':dict(dots=250), 'console':dict(dots=880), 'intake':dict(dots=700)}
path = Path(__file__)
ERRORS = {'street': {'flat lamp': 3, 'skin': 6, 'light': .085},
          'light': {'skin': 18, 'light': .034, 'badge': 16}, 'far': {'skin': 28, 'light': .025}}
JOINTS = json.loads(path.with_name('ibiza3_joints.json').read_text())['joints']
CAM = json.loads(path.with_name('ibiza3_cameras.json').read_text())['cameras']
VIEWS = {n: ('photos/'+n+'.jpg', [0,0,*CAM[n]['size']]) for n in ('f','r')}
DOOR_FOOT = (.292,.303)
KEEP_DISTANT = {'side indicator', 'high brake light'}
# Fair the measured joints, especially the part hidden by the mirror.
A = np.array([(.375,.292),(.372,.43),(.38,.66),(.407,.818),(.445,.923),(.72,1.118),(1.06,1.317),(1.29,1.387)])
B = np.array([(1.5,.303),(1.482,.45),(1.474,.60),(1.49,.85),(1.522,.982),(1.592,1.403)])
C = np.array([(2.09,.316),(2.117,.468),(2.245,.621),(2.406,.774),(2.44,1.018),(2.55,1.09),(2.56,1.18),(2.485,1.29),(2.31,1.356)])
JOINT = {'A': A[:5], 'B': B[:5], 'C': C[:5]}
SHEET = np.vstack((A[:5], B[:5][::-1]))
WHOLE = np.vstack((A,B[::-1]))
REAR = np.vstack((B,[1.90,1.394],C[::-1]))

CURVES = ('roof','nose','tail','section')
SHAPE = {'front':.29,'back':.18}
roof = curve([(-.82,.725),(-.42,.827),(.23,.965),(1.03,1.357),(1.64,H),(2.13,1.428),(2.72,1.355)])
nose = curve([(.18,-.752),(.45,FRONT_END),(.68,-.794),(.82,-.43),(.96,.224)])
tail = curve([(.25,3.05),(.48,3.131),(.72,3.074),(1.027,2.983),(1.37,2.655)])
section = fair([(.19,.765),(.33,.807),(.58,.841),(.778,.828),(.97,.755),(1.17,.679),(1.39,.574)])
fit = path.with_name('ibiza3_fit.json')
if fit.exists():
    fitted = json.loads(fit.read_text())
    for n,v in fitted['curves'].items():
        globals()[n] = globals()[n].make(v)
    SHAPE.update(fitted['shape'])

def half(s,y):
    waist = section(y-.034*(s-1.37)*soft(.36,.88,y))-.006*(s-1.55)**2
    return waist-.025*soft(.78,.20,s)*soft(.78,.89,y)+.022*soft(1.12,1.24,y)*soft(2.36,2.65,s)

def plain(x,y,s):
    x = np.abs(x)
    d = join(x-half(s,y),y-roof(s)+.068*x*x,.061)
    d = join(d,nose(np.minimum(y,.94))-s+SHAPE['front']*x*x,.162)
    d = join(d,s-tail(y)+SHAPE['back']*x*x,.145)
    return join(d,.201+.069*soft(2.57,3.,s)+.042*soft(.08,-.6,s)-y,.046)

def rear_plate(y):
    return 3.078-.06*(y-PLATES[1])

def recess(x,y):
    return join(np.abs(x)-.278,np.abs(y-PLATES[1])-.096,.04)

def body(x,y,s):
    d = join(plain(x,y,s),np.minimum(-recess(x,y),s-rear_plate(y)+.010),.007)
    flank = soft(.64,.78,np.abs(x))
    d -= flank*(.009*np.exp(-abs(y-.791-.038*s)/.031)+.006*np.exp(-abs(y-.305-.012*s)/.032))
    for a in (0,BASE):
        arch = ARCH-np.hypot(s-a,np.maximum(y-TYRE,0))
        d -= .012*flank*np.exp(-((arch+.028)/.082)**2)
        d = np.maximum(d,np.minimum(arch,np.abs(x)-.56))
    return d

def normal(p):
    g,l = gradient(body,p)
    return g/l

def seen(key,points):
    return lambda p: inside(np.asarray(points),project(CAM[key],p*[-1,1,1])/3)*.0009

def build(cell=.016):
    k = Skin(*surface(body,(-.03,.125,-1.02),(.97,1.67,3.57),cell))
    k.split(-k.p[:,0])
    keep = k.middle()[:,0]>0
    k.t,k.of = k.t[keep],k.of[keep]
    def lay(p):
        return p-normal(p)*body(*p.T)[:,None]
    for h,slope in [(.791,.038),(.305,.012)]:
        k.score(lambda p:p[:,1]-h-slope*p[:,2],.018,lay,where=lambda p:p[:,0]>.69)
    for key, part, poly in [
        ('f','headlamp',[(270,386),(295,346),(348,333),(375,331),(396,338),(415,354),(434,377),(392,384),(340,387)]),
        ('f','grille',[(113,338),(143,345),(184,342),(210,349),(198,380),(187,401),(143,402)]),
        ('f','grille',[(222,385),(242,354),(294,346),(269,385)]),
        ('f','intake',[(56,449),(201,458),(367,460),(378,466),(374,493),(366,502),(197,501),(88,495)]),
        ('f','fog',[(342,478),(350,471),(360,472),(366,480),(364,489),(353,494),(344,489)]),
        ('r','taillamp',[(696,350),(698,318),(708,311),(745,303),(792,302),(838,306),(864,312),(878,322),(885,341),(880,347),(798,351)]),
        ('r','reflector',[(812,554),(866,551),(857,560),(818,564)]),
        ('f','windscreen',[(272,239),(389,158),(454,123),(525,113),(634,110),(679,115),(599,244),(415,239)]),
        ('r','rear glass',[(696,179),(766,170),(932,174),(981,205),(1068,272),(983,285),(768,278)])]:
        edge = seen(key,poly)
        k.region(part, lambda p: np.maximum(edge(p), p[:,2]-1.22 if key=='f' else 2.3-p[:,2]),
                 where=lambda p,n: (n @ np.array([.6,.1,-.8 if key=='f' else .8]) > .03) &
                 (p[:,0] > (.30 if part in ('headlamp','taillamp','fog','reflector') else -.01)))
    side = rounded([(.48,.945),(.76,1.132),(1.09,1.316),(1.28,1.365),(1.57,1.381),
                    (1.99,1.371),(2.26,1.338),(2.412,1.278),(2.528,1.164),(2.516,1.085),
                    (2.44,1.037),(1.52,.99)],.035)
    def window(p):
        return np.maximum(inside(side,p[:,[2,1]]),.55-p[:,0])
    k.region('trim',window)
    def glass(p):
        x,y,s = p.T
        return np.maximum.reduce([window(p)+.019,.077-abs(s-1.51-.19*(y-.99)),.022-abs(s-2.335+.14*(y-1.04))])
    k.region('side glass',glass)
    for door in (WHOLE,REAR):
        k.groove(lambda p:inside(door,p[:,[2,1]]),normal,where=lambda p,n:p[:,0]>.55)
    return k
