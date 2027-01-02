"""Mégane II phase II five-door. Left views alt4/alt5; profile for visual checks only.
The rear hub projects further out than the front in the solve. Fair the section
through the door seams instead. Roof crown and bumper depths are estimates.
"""
import json
from pathlib import Path
import numpy as np
from cameras import project
from shell import Skin, surface, gradient, soft, join, inside, fair, curve, rounded

GAME = 'renault_megane_2'
L, WIDTH, H, BASE = 4.209, 1.777, 1.457, 2.625
TYRE, ARCH, RIM, FRONT_END = .308, .363, .211, -.877
STEERING, PLATES = ([-.36,.837,.773],.34), (.51,.57)
CARDS = {'lamp':dict(look=(.52,0,-.85),dots=950), 'tail':dict(dots=850),
         'grille':dict(dots=900), 'wheel':dict(dots=650), 'dash':dict(dots=740),
         'cups':dict(dots=250), 'console':dict(dots=880), 'intake':dict(dots=700)}
ERRORS = {'street': {'flat lamp':3,'skin':6,'light':.085},
          'light': {'skin':18,'light':.034,'badge':16}, 'far': {'skin':28,'light':.025}}
KEEP_DISTANT = {'side indicator','high brake light'}
path = Path(__file__)
JOINTS = json.loads(path.with_name('megane2_joints.json').read_text())['joints']
CAM = json.loads(path.with_name('megane2_cameras.json').read_text())['cameras']
VIEWS = {n: (f'photos/alt{i}.jpg',[0,0,*CAM[n]['size']]) for n,i in zip('fr',(4,5))}
DOOR_FOOT = (.271,.305)
A = np.array([(.467,.271),(.442,.44),(.42,.59),(.42,.75),(.385,.896),(.68,1.143),(.98,1.317),(1.19,1.397),(1.42,1.423)])
B = np.array([(1.423,.305),(1.451,.485),(1.459,.65),(1.485,.82),(1.504,.967),(1.613,1.425)])
C = np.array([(2.029,.322),(2.177,.512),(2.282,.684),(2.368,.856),(2.443,1.017),(2.504,1.31),(2.47,1.352)])
JOINT = {'A':A[:5], 'B':B[:5], 'C':C[:5]}
SHEET = np.vstack((A[:5],B[:5][::-1]))
WHOLE = np.vstack((A,B[::-1]))
REAR = np.vstack((B,[2.04,1.404],C[::-1]))
CURVES = ('roof','nose','tail','section')
SHAPE = {'front':.34,'back':.22}
roof = curve([(-.877,.698),(-.52,.84),(.15,.98),(.98,1.391),(1.55,H),(2.16,1.432),(2.86,1.38)])
nose = curve([(.2,-.819),(.49,FRONT_END),(.698,-.816),(.825,-.56),(.98,.15)])
# The upright curved backlight stands well forward of the projecting hatch shelf.
tail = curve([(.24,3.24),(.486,3.332),(.714,3.268),(.895,3.202),(1.035,3.016),(1.39,2.863)])
section = fair([(.19,.813),(.34,.851),(.58,.883),(.764,.873),(.942,.815),(1.17,.717),(1.42,.613)])
fit = path.with_name('megane2_fit.json')
if fit.exists():
    fitted = json.loads(fit.read_text())
    for n,v in fitted['curves'].items():
        globals()[n] = globals()[n].make(v)
    SHAPE.update(fitted['shape'])

def half(s,y):
    return section(y-.05*(s-1.45)*soft(.46,.99,y))-.006*(s-1.45)**2

def plain(x,y,s):
    x = np.abs(x)
    d = join(x-half(s,y),y-roof(s)+.068*x*x,.055)
    d = join(d,nose(np.minimum(y,.955))-s+SHAPE['front']*x*x,.168)
    d = join(d,s-tail(y)+(SHAPE['back']+.18*soft(.91,1.04,y))*x*x,.127)
    return join(d,.195+.061*soft(2.6,3.1,s)+.029*soft(.08,-.64,s)-y,.045)

FOLDS = ((.751,.055),(.305,.029))

def body(x,y,s):
    d = plain(x,y,s)
    flank = soft(.66,.81,np.abs(x))
    for h,slope in FOLDS:
        d -= flank*.006*np.exp(-abs(y-h-slope*s)/.033)
    for axle in (0,BASE):
        arch = ARCH-np.hypot(s-axle,np.maximum(y-TYRE,0))
        d -= .010*flank*np.exp(-((arch+.029)/.078)**2)
        d = np.maximum(d,np.minimum(arch,np.abs(x)-.56))
    return d

def normal(p):
    g,l = gradient(body,p)
    return g/l

def seen(key,points):
    # Work on the positive half, reflecting into the photographed left side.
    return lambda p: inside(np.asarray(points),project(CAM[key],p*[-1,1,1]))*.0011

def build(cell=.016):
    k = Skin(*surface(body,(-.03,.125,-1.02),(.97,1.67,3.57),cell))
    k.split(-k.p[:,0])
    keep = k.middle()[:,0]>0
    k.t,k.of = k.t[keep],k.of[keep]
    def lay(p):
        return p-normal(p)*body(*p.T)[:,None]
    for h,slope in FOLDS:
        k.score(lambda p:p[:,1]-h-slope*p[:,2],.018,lay,where=lambda p:p[:,0]>.69)
    # Traced at half size. The two bumper strips wrap around their corners.
    for key,part,poly in [
        ('f','headlamp',[(233,474),(254,432),(273,413),(375,402),(428,399),(465,413),(523,446),(435,467),(357,479),(295,479)]),
        ('f','grille',[(156,419),(270,412),(249,441),(232,474),(163,467),(156,460)]),
        ('f','fog',[(253,581),(270,581),(284,592),(288,616),(282,626),(263,622),(251,607)]),
        ('f','intake',[(48,505),(127,541),(247,573),(249,627),(186,621),(93,581),(59,544)]),
        ('f','trim',[(161,508),(245,531),(326,538),(463,524),(455,559),(433,581),(360,613),(291,632),(285,587),(249,571),(162,550)]),
        ('r','taillamp',[(666,393),(683,357),(714,308),(786,310),(818,318),(864,350),(917,398),(943,431),(945,446),(804,427)]),
        ('r','trim',[(771,500),(872,505),(1033,495),(1048,574),(956,588),(859,580),(799,561),(778,537)]),
        ('f','windscreen',[(397,218),(505,136),(584,94),(629,84),(729,85),(863,100),(809,170),(749,259),(672,284),(609,284),(496,256),(423,245)]),
        ('r','rear glass',[(729,286),(780,113),(1087,118),(1122,267),(1105,277),(1025,287),(905,291)])]:
        edge = seen(key,np.asarray(poly)*2)
        k.region(part,lambda p:np.maximum(edge(p),p[:,2]-1.22 if key=='f' else 2.3-p[:,2]),
                 where=lambda p,n:(n @ np.array([.6,.1,-.8 if key=='f' else .8])>.03) &
                 (p[:,0]>(.30 if part in ('headlamp','taillamp','fog') else -.01)))
    side = rounded([(.39,.894),(.74,1.155),(1.01,1.31),(1.23,1.38),(1.61,1.407),
                    (2.02,1.38),(2.48,1.329),(2.44,1.014),(1.50,.966)],.04)
    def window(p):
        return np.maximum(inside(side,p[:,[2,1]]),.55-p[:,0])
    k.region('trim',window)
    def glass(p):
        x,y,s = p.T
        return np.maximum.reduce([window(p)+.018,.059-abs(s-1.504-.238*(y-.967)),
                                  .016-abs(s-2.174-.15*(y-1.008)),.02-abs(s-.542)])
    k.region('side glass',glass)
    for door in (WHOLE,REAR):
        k.groove(lambda p:inside(door,p[:,[2,1]]),normal,where=lambda p,n:p[:,0]>.55)
    return k
