"""Ibiza KJ, five doors, left flank before the first facelift."""
import json
from pathlib import Path
import numpy as np
from cameras import project
from shell import Skin, surface, gradient, soft, join, inside, fair, curve, rounded

GAME = 'seat_ibiza_5'
L, WIDTH, H, BASE = 4.059, 1.780, 1.444, 2.548
TYRE, ARCH, RIM, FRONT_END = .299, .361, .203, -.823
STEERING, PLATES = ([-.372, .868, .812], .34), (.489, .517)
CARDS = {n:dict(dots=d) for n,d in [('lamp',900),('tail',800),('grille',800),('wheel',650),('dash',720),('cups',240),('console',830),('intake',670)]}
KEEP_DISTANT = {'side indicator','high brake light'}
ERRORS = {'street':{'flat lamp':3,'skin':6,'light':.085},'light':{'skin':18,'light':.034,'badge':16},'far':{'skin':28,'light':.025}}
path = Path(__file__)
JOINTS = json.loads(path.with_name('ibiza5_joints.json').read_text())['joints']
CAM = json.loads(path.with_name('ibiza5_cameras.json').read_text())['cameras']
VIEWS = {n: ('photos/'+n+'.jpg', [0,0,*CAM[n]['size']]) for n in ('f','r')}
if 'cabin' in CAM:
    VIEWS['cabin'] = ('photos/console.jpg', [0,0,960,720])

# Smooth the occluded stretch of A behind the mirror and the return over the rear arch.
A = np.array([(.45,.26),(.427,.46),(.422,.65),(.425,.83),(.46,.94),(.65,1.105),(.93,1.295),(1.12,1.365)])
B = np.array([(1.498,.286),(1.46,.49),(1.476,.675),(1.50,.86),(1.473,.995),(1.50,1.22),(1.543,1.378)])
C = np.array([(2.05,.31),(2.115,.34),(2.17,.506),(2.25,.68),(2.382,.85),(2.335,1.035),(2.269,1.20),(2.223,1.355)])
DOOR_FOOT = (A[0,1], B[0,1])
JOINT = {'A': A[:5], 'B': B[:5], 'C': C[:6]}
SHEET = np.vstack((A[:5], B[:5][::-1]))
WHOLE = np.vstack((A,[1.31,1.38],B[::-1]))
REAR = np.vstack((B,[1.85,1.377],C[::-1]))

CURVES = ('roof','nose','tail','section')
SHAPE = {'front':.25,'back':.205}
roof = curve([(-.82,.70),(-.56,.794),(.20,.96),(.92,1.34),(1.31,1.427),(1.72,H),(2.25,1.414),(2.75,1.343)])
nose = curve([(.17,-.787),(.425,FRONT_END),(.66,-.762),(.82,-.49),(.96,.20)])
tail = curve([(.22,3.142),(.54,3.236),(.72,3.19),(.994,3.115),(1.36,2.75)])
section = fair([(.18,.808),(.32,.846),(.57,.87),(.79,.869),(.918,.827),(1.11,.738),(1.39,.625)])
fit = path.with_name('ibiza5_fit.json')
if fit.exists():
    fitted = json.loads(fit.read_text())
    for name, values in fitted['curves'].items():
        globals()[name] = globals()[name].make(values)
    SHAPE.update(fitted['shape'])
    # Restore the catalogue height at the crown after fitting the silhouette.
    crown = roof(np.linspace(.95,2.5,160)).max()
    roof = roof.make([(s,y+(H-crown)*soft(.45,1.25,s)) for s,y in roof.points])

def half(s,y):
    return section(y-.035*(s-1.45)*soft(.44,.96,y))-.006*(s-1.7)**2

def plain(x,y,s):
    d = join(np.abs(x)-half(s,y), y-roof(s)+.081*x*x, .055)
    d = join(d,nose(np.minimum(y,.96))-.030*soft(.85,.425,y)-s+SHAPE['front']*x*x,.12)
    d = join(d,s-tail(y)+SHAPE['back']*x*x,.115)
    return join(d,.19+.067*soft(2.45,3.2,s)+.035*soft(0,-.65,s)-y,.034)

def rear_plate(y):
    return 3.187-.1*(y-PLATES[1])

def _body(x,y,s):
    d = plain(x,y,s)
    pocket = join(np.abs(x)-.318, np.abs(y-PLATES[1])-.087,.02)
    d = join(d,np.minimum(-pocket,s-rear_plate(y)+.009),.006)
    flank = soft(.68,.795,np.abs(x))
    shoulder = y-.79-.055*s
    lower = y-.313-.061*s
    d -= flank*(.009*np.exp(-abs(shoulder)/.041)+.009*np.exp(-abs(lower)/.035)*soft(.23,.53,s)*soft(2.32,2.02,s))
    for axle in (0,BASE):
        arch = ARCH-np.hypot(s-axle,np.maximum(y-TYRE,0))
        d -= .017*flank*np.exp(-((arch+.026)/.081)**2)
        d = np.maximum(d,np.minimum(arch,np.abs(x)-.56))
    return d

# Calibrate the width on the pressed metal, including both arch lips.
_s,_y = np.meshgrid(np.linspace(-.4,2.98,211),np.linspace(.235,.96,100))
_width_shift = _body(WIDTH/2,_y,_s).min()

def body(x,y,s):
    return _body(np.abs(x)-_width_shift*soft(.48,.79,np.abs(x)),y,s)

def normal(p):
    g,l = gradient(body,p)
    return g/l

def seen(key,points):
    # The skin is built on the right, both photographs show the left.
    return lambda p: inside(np.asarray(points),project(CAM[key],p*[-1,1,1]))*.0018

def build(cell=.016):
    k = Skin(*surface(body,(-.03,.125,-1.02),(.99,1.67,3.57),cell))
    k.split(-k.p[:,0])
    keep = k.middle()[:,0]>0
    k.t,k.of = k.t[keep],k.of[keep]
    for key, part, poly in [
        ('f','headlamp',[(366,390),(389,366),(554,337),(511,394),(499,401),(453,405)]),
        ('f','grille',[(126,348),(359,366),(313,416),(136,405)]),
        ('f','intake',[(100,449),(357,475),(391,535),(77,505)]),
        ('f','fog',[(358,475),(476,461),(489,467),(512,526),(447,534),(406,478)]),
        ('r','taillamp',[(455,237),(471,231),(596,249),(571,291),(480,293)]),
        ('r','reflector',[(515,442),(539,431),(627,423),(616,436)]),
        ('f','windscreen',[(218,225),(353,110),(405,106),(659,122),(620,232),(605,251),(410,244)]),
        ('r','rear glass',[(490,122),(787,108),(869,193),(848,204),(615,218),(524,208)])]:
        edge = seen(key,np.asarray(poly)*2)
        k.region(part,lambda p:np.maximum(edge(p),p[:,2]-1.22 if key=='f' else 2.35-p[:,2]),
                 where=lambda p,n:n @ np.array([.6,.1,-.8 if key=='f' else .8]) > .03)
    side = rounded([(.55,.958),(.97,1.276),(1.15,1.335),(1.54,1.356),(2.20,1.321),
                    (2.47,1.25),(2.55,1.175),(2.29,1.052),(1.98,1.012),(1.47,.995)],.045)
    def window(p):
        return np.maximum(inside(side,p[:,[2,1]]),.54-p[:,0])
    k.region('trim',window)
    def glass(p):
        x,y,s = p.T
        return np.maximum.reduce([window(p)+.012,.062-abs(s-1.475-.18*(y-1)),.025-abs(s-2.34+.37*(y-1))])
    k.region('side glass',glass)
    for door in (WHOLE,REAR):
        k.groove(lambda p:inside(door,p[:,[2,1]]),normal,where=lambda p,n:p[:,0]>.55)
    return k
