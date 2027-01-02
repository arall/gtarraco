"""Arona KJ before the facelift. Pair BB AR 5237; interpolated seams and crown."""
import json
from pathlib import Path
import numpy as np
from cameras import project
from shell import Skin, surface, gradient, soft, join, inside, fair, curve, rounded

GAME = 'seat_arona'
L, WIDTH, H, BASE = 4.138, 1.780, 1.543, 2.552
TYRE, ARCH, RIM, FRONT_END = .325, .389, .214, -.823
STEERING, PLATES = ([-.37,.92,.87],.39), (.582,.949)
CARDS = {n:dict(dots=d) for n,d in [('lamp',900),('tail',800),('grille',800),('wheel',650),('dash',720),('cups',240),('console',830),('intake',670)]}
KEEP_DISTANT = {'side indicator','high brake light'}
ERRORS = {'street':{'flat lamp':3,'skin':6,'light':.085},'light':{'skin':18,'light':.034,'badge':16},'far':{'skin':28,'light':.025}}
CAM = json.loads(Path(__file__).with_name('arona_cameras.json').read_text())['cameras']
VIEWS = {n: ('photos/'+n+'.jpg',[0,0,*CAM[n]['size']]) for n in ('f','r')}
DOOR_FOOT = (.311,.336)
CURVES = ('nose','roof','tail','section')
SHAPE = {'front':.28,'back':.19}
nose = curve([(.18,-.735),(.34,FRONT_END),(.56,-.818),(.81,-.731),(.99,-.27)])
roof = curve([(-.823,.799),(-.52,.898),(.235,1.012),(1.01,1.479),(1.44,1.533),(1.91,H),(2.55,1.521),(3.04,1.48)])
tail = curve([(.23,3.18),(.48,3.315),(.69,3.286),(1.05,3.224),(1.22,3.109),(1.51,2.91)])
section = fair([(.19,.79),(.33,.824),(.51,.862),(.74,.885),(.88,.875),(.99,.818),(1.25,.751),(1.49,.672)])

def half(s,y):
    return section(y-.048*(s-1.45)*soft(.6,.98,y))-.004*(s-1.5)**2

def plain(x,y,s):
    d = join(abs(x)-half(s,y), y-roof(s)+.072*x*x,.089)
    d = join(d,nose(y)-s+SHAPE['front']*x*x,.145)
    d = join(d,s-tail(y)+SHAPE['back']*x*x,.126)
    return join(d,.196+.061*soft(2.74,3.28,s)-y,.042)

def rear_plate(y):
    return 3.213-.14*(y-PLATES[1])

def recess(x,y):
    return join(abs(x)-.324,abs(y-PLATES[1])-.084,.022)

def body(x,y,s):
    d = join(plain(x,y,s),np.minimum(-recess(x,y),s-rear_plate(y)),.008)
    flank = soft(.74,.84,abs(x))
    d -= flank*(.011*np.exp(-abs(y-.84-.061*s)/.022)+.007*np.exp(-abs(y-.347-.093*s)/.025))
    for a in (0,BASE):
        d = np.maximum(d,np.minimum(ARCH-np.hypot(s-a,np.maximum(y-TYRE,0)),abs(x)-.586))
    return d

def normal(p):
    g,l = gradient(body,p)
    return g/l

A = np.array([[.459,.311],[.449,.369],[.436,.753],[.45,.956],[.88,1.323],[1.052,1.436]])
B = np.array([[1.486,.336],[1.474,.419],[1.464,.535],[1.49,.898],[1.505,1.039],[1.539,1.456]])
C = np.array([[2.132,.586],[2.302,.834],[2.37,.996],[2.367,1.166],[2.199,1.444]])
JOINTS = {n:[[s,y,float(half(s,y))] for s,y in line] for n,line in zip('ABC',(A,B,C))}
SHEET = np.vstack((A[:4],B[-2::-1]))
JOINT = dict(A=A[:4],B=B[:5],C=C[:3])
WHOLE = np.vstack((A,[1.25,1.456],B[::-1]))
REAR = np.vstack((B,C[::-1],[2.084,.428],[2.04,.352]))

def seen(key,points):
    return lambda p: inside(np.asarray(points),project(CAM[key],p*[-1,1,1]))*.0018

def build(cell=.016):
    k = Skin(*surface(body,(-.03,.12,-.92),(.96,1.62,3.41),cell))
    k.split(-k.p[:,0])
    keep = k.middle()[:,0]>0
    k.t,k.of = k.t[keep],k.of[keep]
    k.region('skirt',lambda p:p[:,1]-.363-.031*p[:,2]+.086*soft(.42,.05,p[:,2]))
    for a in (0,BASE):
        k.region('skirt',lambda p:np.maximum(.69-p[:,0],np.hypot(p[:,2]-a,np.maximum(p[:,1]-TYRE,0))-.444))
    for key,part,poly in [
        ('f','headlamp',[(398,518),(439,481),(716,449),(610,536),(589,543),(519,548)]),
        ('f','grille',[(54,436),(391,472),(401,487),(322,560),(54,531)]),
        ('f','intake',[(51,561),(335,594),(440,747),(399,763),(48,718)]),
        ('f','fog',[(429,627),(575,617),(590,625),(630,707),(511,716)]),
        ('r','taillamp',[(1114,449),(1131,439),(1266,440),(1419,454),(1403,486),(1294,531),(1166,533)]),
        ('r','reflector',[(1206,736),(1358,728),(1345,749),(1232,754)]),
        ('f','windscreen',[(441,318),(757,120),(987,126),(1127,138),(925,347),(727,345)]),
        ('r','rear glass',[(1169,242),(1270,212),(1604,194),(1723,354),(1690,368),(1376,384),(1210,369)])]:
        edge = seen(key,poly)
        k.region(part,lambda p:np.maximum(edge(p),p[:,2]-1.2 if key=='f' else 2.59-p[:,2]),
                 where=lambda p,n:n @ np.array([.6,.1,-.8 if key=='f' else .8])>.03)
    side = rounded([(.45,.956),(.93,1.332),(1.087,1.418),(1.27,1.453),(1.54,1.456),
                    (2.199,1.444),(2.418,1.404),(2.573,1.255),(2.367,1.166),(2.11,1.086),(1.505,1.039)],.037)
    def window(p):
        return np.maximum(inside(side,p[:,[2,1]]),.56-p[:,0])
    k.region('trim',window)
    def glass(p):
        x,y,s = p.T
        return np.maximum.reduce([window(p)+.015,.066-abs(s-1.505-.081*(y-1.039)),.026-abs(s-2.367+.605*(y-1.166))])
    k.region('side glass',glass)
    for door in (WHOLE,REAR):
        k.groove(lambda p:inside(door,p[:,[2,1]]),normal,where=lambda p,n:p[:,0]>.56)
    return k
