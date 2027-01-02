"""Peugeot 307 facelift five-door. Left-hand pair; cabin phase and trim uncertain."""
import json
from pathlib import Path
import numpy as np
from cameras import project
from shell import Skin, surface, gradient, soft, join, inside, fair, curve, rounded

GAME = 'peugeot_307'
L, WIDTH, H, BASE = 4.202, 1.746, 1.510, 2.608
TYRE, ARCH, RIM, FRONT_END = .307, .368, .211, -.904
STEERING, PLATES = ([-.37,.90,.77],.37), (.318,.513)
CARDS = {'lamp':dict(look=(.57,0,-.82), dots=950), 'tail':dict(dots=850),
         'grille':dict(dots=900), 'wheel':dict(dots=650), 'dash':dict(dots=740),
         'cups':dict(dots=250), 'console':dict(dots=880)}
ERRORS = {'street': {'flat lamp':3,'skin':6,'light':.085},
          'light': {'skin':18,'light':.034,'badge':16}, 'far': {'skin':28,'light':.025}}
KEEP_DISTANT = {'side indicator','high brake light'}
path = Path(__file__)
JOINTS = json.loads(path.with_name('p307_joints.json').read_text())['joints']
CAM = json.loads(path.with_name('p307_cameras.json').read_text())['cameras']
VIEWS = {n: ('photos/'+n+'.jpg',[0,0,*CAM[n]['size']]) for n in ('f','r')}

# Smooth the traces where door guards and handles interrupt the seams.
A = np.array([(.46,.328),(.407,.485),(.375,.600),(.35,.79),(.362,.946),(.42,1.045),(.81,1.276),(1.08,1.395),(1.32,1.45),(1.608,1.466)])
B = np.array([(1.446,.351),(1.426,.552),(1.429,.729),(1.454,.904),(1.484,.976),(1.51,1.084),(1.558,1.262),(1.608,1.466)])
C = np.array([(2.05,.366),(2.224,.573),(2.347,.735),(2.419,.896),(2.46,1.024),(2.47,1.219),(2.47,1.365),(2.40,1.412)])
JOINT = {'A':A[:5], 'B':B[:5], 'C':C[:5]}
DOOR_FOOT = (A[0,1],B[0,1])
SHEET = np.vstack((A[:5],B[:5][::-1]))
WHOLE = np.vstack((A,B[::-1]))
REAR = np.vstack((B,[2.01,1.451],C[::-1]))

CURVES = ('roof','nose','tail','section')
SHAPE = {'front':.27,'back':.17}
roof = curve([(-.91,.697),(-.62,.803),(.15,1.001),(.97,1.403),(1.36,1.497),(1.72,H),(2.35,1.483),(2.82,1.417)])
nose = curve([(.18,-.852),(.41,FRONT_END),(.6,-.881),(.71,-.823),(.81,-.583),(.98,.09)])
tail = curve([(.244,3.185),(.56,3.298),(.69,3.277),(.78,3.218),(1.03,3.165),(1.43,2.794)])
section = fair([(.19,.792),(.36,.837),(.56,.865),(.72,.867),(.85,.848),(.98,.799),(1.26,.708),(1.47,.608)])

def half(s,y):
    return section(y-.033*(s-1.45)*soft(.69,.96,y))-.016*soft(1.28,.23,s)-.022*soft(2.48,3.16,s)

def plain(x,y,s):
    x = np.abs(x)
    d = join(x-half(s,y),y-roof(s)+.055*x*x,.057)
    d = join(d,nose(np.minimum(y,.958))-s+SHAPE['front']*x*x,.145)
    d = join(d,s-tail(y)+SHAPE['back']*x*x,.126)
    return join(d,.185+.08*soft(2.55,3.12,s)+.047*soft(.1,-.65,s)-y,.042)

FOLDS = [(.764,.042,.008),(.302,.022,.006)]

def body(x,y,s):
    d = plain(x,y,s)
    recess = join(np.abs(x)-.285,np.abs(y-PLATES[1])-.087,.032)
    d = join(d,np.minimum(-recess,s-3.252),.008)
    flank = soft(.67,.79,np.abs(x))
    for h,slope,depth in FOLDS:
        d -= flank*depth*np.exp(-abs(y-h-slope*s)/.033)
    for a in (0,BASE):
        arch = ARCH-np.hypot(s-a,np.maximum(y-TYRE,0))
        d -= .006*flank*np.exp(-((arch+.024)/.075)**2)
        d = np.maximum(d,np.minimum(arch,np.abs(x)-.56))
    return d

def normal(p):
    g,l = gradient(body,p)
    return g/l

def build(cell=.016):
    k = Skin(*surface(body,(-.03,.12,-1.04),(.97,1.67,3.49),cell))
    k.split(-k.p[:,0])
    keep = k.middle()[:,0]>0
    k.t,k.of = k.t[keep],k.of[keep]
    def lay(p):
        return p-normal(p)*body(*p.T)[:,None]
    for h,slope,_ in FOLDS:
        k.score(lambda p:p[:,1]-h-slope*p[:,2],.018,lay,where=lambda p:p[:,0]>.69)
    # Mesh is the positive half; the measurements are on the negative one.
    for key,part,poly in [
        ('f','headlamp',[(404,599),(452,564),(541,518),(653,478),(756,451),(793,448),(799,457),(781,487),(745,521),(696,555),(647,580),(591,596),(514,604),(432,603)]),
        ('f','grille',[(62,551),(128,574),(237,600),(361,621),(476,634),(518,653),(513,697),(453,763),(386,781),(310,764),(112,702),(68,659)]),
        ('r','taillamp',[(1074,535),(1084,518),(1110,513),(1218,517),(1304,528),(1357,542),(1385,561),(1405,596),(1433,684),(1347,689),(1251,684),(1198,669),(1140,621),(1087,558)]),
        ('f','windscreen',[(387,287),(483,219),(582,151),(686,98),(771,90),(952,94),(1086,111),(1014,214),(952,286),(891,327),(777,331),(551,313),(420,299)]),
        ('r','rear glass',[(1122,182),(1220,164),(1390,156),(1560,168),(1637,249),(1738,384),(1649,405),(1451,430),(1344,437),(1261,429),(1213,411),(1183,380),(1156,327),(1136,263)])]:
        def edge(p):
            px = project(CAM[key],p*[-1,1,1])
            return np.maximum(inside(np.asarray(poly),px)*.001,p[:,2]-1.2 if key=='f' else 2.35-p[:,2])
        k.region(part,edge,where=lambda p,n:(n @ np.array([.6,.1,-.8 if key=='f' else .8])>.03) &
                 (p[:,0]>(.28 if part in ('headlamp','taillamp') else -.01)))
    side = rounded([(.425,.931),(.45,1.03),(.79,1.239),(1.065,1.358),(1.32,1.407),(1.60,1.419),
                    (2.06,1.405),(2.373,1.361),(2.39,1.283),(2.307,1.01),(1.484,.976)],.04)
    def window(p):
        return np.maximum(inside(side,p[:,[2,1]]),.55-p[:,0])
    k.region('trim',window)
    def glass(p):
        x,y,s = p.T
        return np.maximum.reduce([window(p)+.018,.071-abs(s-1.484-.25*(y-.976)),.013-abs(s-.646-.54*(y-.94))])
    k.region('side glass',glass)
    for door in (WHOLE,REAR):
        k.groove(lambda p:inside(door,p[:,[2,1]]),normal,where=lambda p,n:p[:,0]>.55)
    return k
