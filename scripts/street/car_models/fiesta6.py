"""Fiesta VI Titanium, right flank of the 2009 five-door."""
import json
from pathlib import Path
import numpy as np
from cameras import project
from shell import Skin, surface, gradient, soft, join, inside, fair, curve, rounded

GAME = 'ford_fiesta_6'
L, WIDTH, H, BASE = 3.950, 1.722, 1.481, 2.489
TYRE, ARCH, RIM, FRONT_END = .290, .357, .215, -.80
STEERING, PLATES = ([-.365, .864, .825], .37), (.415, .842)
CARDS = {'lamp':dict(look=(.57,0,-.82), dots=950), 'tail':dict(dots=850),
         'grille':dict(dots=900), 'wheel':dict(dots=650), 'dash':dict(dots=740),
         'cups':dict(dots=250), 'console':dict(dots=880), 'intake':dict(dots=700)}
path = Path(__file__)
ERRORS = {'street': {'flat lamp': 3, 'skin': 6, 'light': .085},
          'light': {'skin': 18, 'light': .034, 'badge': 16}, 'far': {'skin': 28, 'light': .025}}
JOINTS = json.loads(path.with_name('fiesta6_joints.json').read_text())['joints']
CAM = json.loads(path.with_name('fiesta6_cameras.json').read_text())['cameras']
VIEWS = {n: ('photos/'+n+'.jpg', [0,0,*CAM[n]['size']]) for n in ('f','r')}
DOOR_FOOT = (.267,.305)
KEEP_DISTANT = {'side indicator', 'high brake light'}
# Fair the measured joints, especially the part hidden by the mirror.
A = np.array([(.47,.267),(.41,.38),(.382,.59),(.37,.74),(.32,.916),(.57,1.10),(.92,1.294),(1.17,1.374),(1.35,1.405)])
B = np.array([(1.455,.305),(1.432,.55),(1.43,.69),(1.445,.85),(1.46,1.01),(1.535,1.407)])
C = np.array([(1.956,.319),(2.12,.502),(2.29,.728),(2.40,.92),(2.425,1.112),(2.54,1.29),(2.32,1.355)])
JOINT = {'A': A[:5], 'B': B[:5], 'C': C[:5]}
SHEET = np.vstack((A[:5], B[:5][::-1]))
WHOLE = np.vstack((A,B[::-1]))
REAR = np.vstack((B,[1.90,1.404],C[::-1]))

CURVES = ('roof','nose','tail','section')
SHAPE = {'front':.29,'back':.18}
roof = curve([(-.8,.69),(-.46,.815),(.15,.958),(1.02,1.381),(1.57,H),(2.11,1.451),(2.75,1.355)])
nose = curve([(.18,-.763),(.41,FRONT_END),(.68,-.744),(.81,-.47),(.96,.11)])
tail = curve([(.26,3.053),(.54,3.15),(.762,3.08),(.996,3.045),(1.36,2.676)])
section = fair([(.19,.78),(.34,.809),(.56,.842),(.756,.849),(.956,.795),(1.18,.711),(1.40,.608)])
fit = path.with_name('fiesta6_fit.json')
if fit.exists():
    fitted = json.loads(fit.read_text())
    for n,v in fitted['curves'].items():
        globals()[n] = globals()[n].make(v)
    SHAPE.update(fitted['shape'])

def half(s,y):
    waist = section(y-.073*(s-1.37)*soft(.36,.88,y))-.009*(s-1.55)**2
    return waist-.025*soft(.78,.20,s)*soft(.78,.89,y)+.022*soft(1.12,1.24,y)*soft(2.36,2.65,s)

def plain(x,y,s):
    x = np.abs(x)
    d = join(x-half(s,y),y-roof(s)+.068*x*x,.061)
    d = join(d,nose(np.minimum(y,.94))-s+SHAPE['front']*x*x,.162)
    d = join(d,s-tail(y)+SHAPE['back']*x*x,.145)
    return join(d,.201+.069*soft(2.57,3.,s)+.042*soft(.08,-.6,s)-y,.046)

def rear_plate(y):
    return 3.018-.19*(y-PLATES[1])

def recess(x,y):
    return join(np.abs(x)-.278,np.abs(y-PLATES[1])-.096,.04)

def body(x,y,s):
    d = join(plain(x,y,s),np.minimum(-recess(x,y),s-rear_plate(y)+.010),.007)
    flank = soft(.64,.78,np.abs(x))
    d -= flank*(.009*np.exp(-abs(y-.704-.109*s)/.031)+.006*np.exp(-abs(y-.333-.033*s)/.032))
    for a in (0,BASE):
        arch = ARCH-np.hypot(s-a,np.maximum(y-TYRE,0))
        d -= .012*flank*np.exp(-((arch+.028)/.082)**2)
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
    for h,slope in [(.704,.109),(.333,.033)]:
        k.score(lambda p:p[:,1]-h-slope*p[:,2],.018,lay,where=lambda p:p[:,0]>.69)
    for key, part, poly in [
        ('f','headlamp',[[1888, 1013], [2007, 1039], [2143, 1058], [2301, 1062], [2369, 1078], [2482, 1129], [2672, 1229], [2756, 1300], [2792, 1336], [2662, 1326], [2456, 1288], [2243, 1236], [2130, 1200], [2043, 1158], [1959, 1087]]),
        ('f','grille',[[2756, 1239], [3027, 1220], [3059, 1187], [3114, 1181], [3176, 1207], [3343, 1197], [3324, 1233], [3176, 1255], [3034, 1271], [2853, 1275]]),
        ('f','intake',[[2653, 1717], [2675, 1668], [2788, 1507], [2850, 1439], [2898, 1413], [2985, 1400], [3353, 1368], [3398, 1381], [3424, 1426], [3444, 1591], [3434, 1655], [3402, 1694], [3327, 1723], [3195, 1749], [2921, 1778], [2788, 1775], [2704, 1759], [2656, 1736]]),
        ('f','fog',[[2243, 1607], [2282, 1568], [2366, 1555], [2446, 1568], [2504, 1607], [2517, 1652], [2488, 1691], [2446, 1710], [2346, 1707], [2275, 1684], [2243, 1652]]),
        ('r','taillamp',[[1027, 1030], [1049, 969], [1065, 881], [1123, 814], [1227, 723], [1375, 604], [1446, 568], [1491, 636], [1504, 668], [1495, 830], [1482, 891], [1462, 917], [1369, 959], [1249, 998], [1110, 1023]]),
        ('r','reflector',[[988, 1501], [1359, 1517], [1336, 1553], [1301, 1575], [1227, 1582], [1107, 1579], [1069, 1566]]),
        ('r','trim',[[113, 1553], [126, 1472], [155, 1433], [210, 1430], [487, 1456], [788, 1501], [875, 1530], [968, 1601], [1156, 1776], [210, 1666], [139, 1621]]),
        ('f','windscreen',np.array([(423,141),(494,133),(622,131),(712,144),(797,177),(902,244),(955,280),(726,288),(601,278),(556,265)])*2.959),
        ('r','rear glass',np.array([(78,249),(140,178),(238,167),(348,169),(429,180),(456,197),(370,253),(338,264),(273,272),(130,267),(86,260)])*2.959)]:
        edge = seen(key,poly)
        k.region(part, lambda p: np.maximum(edge(p), p[:,2]-1.22 if key=='f' else 2.3-p[:,2]),
                 where=lambda p,n: (n @ np.array([.6,.1,-.8 if key=='f' else .8]) > .03) &
                 (p[:,0] > (.30 if part in ('headlamp','taillamp','fog','reflector') else -.01)))
    side = rounded([(.23,.894),(.59,1.104),(.931,1.277),(1.17,1.354),(1.536,1.39),
                    (1.93,1.381),(2.25,1.342),(2.537,1.291),(2.435,1.105),(2.32,1.085),(1.46,1.00)],.036)
    def window(p):
        return np.maximum(inside(side,p[:,[2,1]]),.55-p[:,0])
    k.region('trim',window)
    def glass(p):
        x,y,s = p.T
        return np.maximum.reduce([window(p)+.019,.062-abs(s-1.46-.195*(y-1.01)),.021-abs(s-2.37+.48*(y-1.11)),.021-abs(s-.52-.36*(y-.91))])
    k.region('side glass',glass)
    for door in (WHOLE,REAR):
        k.groove(lambda p:inside(door,p[:,[2,1]]),normal,where=lambda p,n:p[:,0]>.55)
    return k
