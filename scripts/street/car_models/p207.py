"""Peugeot 207 Urban Move, 2010 three-door, left flank."""
import json
from pathlib import Path
import numpy as np
from cameras import project
from shell import Skin, surface, gradient, soft, join, inside, fair, curve, rounded

GAME = 'peugeot_207'
L, WIDTH, H, BASE = 4.030, 1.748, 1.472, 2.540
TYRE, ARCH, RIM, FRONT_END = .307, .363, .211, -.829
STEERING, PLATES = ([-.373, .895, .82], .37), (.398, .80)
CARDS = {'lamp':dict(look=(.57,0,-.82), dots=950), 'tail':dict(dots=850),
         'grille':dict(dots=900), 'wheel':dict(dots=650), 'dash':dict(dots=740),
         'cups':dict(dots=250), 'console':dict(dots=880), 'intake':dict(dots=700)}
path = Path(__file__)
ERRORS = {'street': {'flat lamp': 3, 'skin': 6, 'light': .085},
          'light': {'skin': 18, 'light': .034, 'badge': 16}, 'far': {'skin': 28, 'light': .025}}
JOINTS = json.loads(path.with_name('p207_joints.json').read_text())['joints']
CAM = json.loads(path.with_name('p207_cameras.json').read_text())['cameras']
VIEWS = {n: ('photos/'+n+'.jpg', [0,0,*CAM[n]['size']]) for n in ('f','r')}
DOOR_FOOT = (.292,.321)
KEEP_DISTANT = {'side indicator', 'high brake light'}
# Fair the measured joints, especially the part hidden by the mirror.
A = np.array([(.447,.292),(.39,.44),(.36,.68),(.36,.81),(.395,.956),(.69,1.143),(1.06,1.322),(1.38,1.415),(1.59,1.432)])
B = np.array([(1.52,.321),(1.603,.369),(1.681,.571),(1.699,.808),(1.661,.981),(1.711,1.432)])
JOINT = {'A': A[:5], 'B': B[:5]}
SHEET = np.vstack((A[:5], B[:5][::-1]))
WHOLE = np.vstack((A,B[::-1]))

CURVES = ('roof','nose','tail','section')
SHAPE = {'front':.32,'back':.19}
roof = curve([(-.83,.672),(-.46,.817),(.18,.961),(1.05,1.36),(1.61,H),(2.18,1.453),(2.76,1.401)])
nose = curve([(.18,-.799),(.44,FRONT_END),(.67,-.78),(.81,-.48),(.96,.12)])
tail = curve([(.26,3.128),(.48,3.201),(.72,3.14),(1.046,3.09),(1.41,2.685)])
section = fair([(.19,.79),(.34,.822),(.56,.85),(.756,.864),(.956,.814),(1.18,.731),(1.40,.637)])
fit = path.with_name('p207_fit.json')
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
    return 3.079-.19*(y-PLATES[1])

def recess(x,y):
    return join(np.abs(x)-.278,np.abs(y-PLATES[1])-.096,.04)

def body(x,y,s):
    d = join(plain(x,y,s),np.minimum(-recess(x,y),s-rear_plate(y)+.010),.007)
    flank = soft(.64,.78,np.abs(x))
    d -= flank*(.009*np.exp(-abs(y-.794-.057*s)/.031)+.006*np.exp(-abs(y-.342-.016*s)/.032))
    for a in (0,BASE):
        arch = ARCH-np.hypot(s-a,np.maximum(y-TYRE,0))
        d -= .012*flank*np.exp(-((arch+.028)/.082)**2)
        d = np.maximum(d,np.minimum(arch,np.abs(x)-.56))
    return d

def normal(p):
    g,l = gradient(body,p)
    return g/l

def seen(key,points):
    return lambda p: inside(np.asarray(points),project(CAM[key],p*[-1,1,1]))*.0009

def build(cell=.016):
    k = Skin(*surface(body,(-.03,.125,-1.02),(.97,1.67,3.57),cell))
    k.split(-k.p[:,0])
    keep = k.middle()[:,0]>0
    k.t,k.of = k.t[keep],k.of[keep]
    def lay(p):
        return p-normal(p)*body(*p.T)[:,None]
    for h,slope in [(.794,.057),(.342,.016)]:
        k.score(lambda p:p[:,1]-h-slope*p[:,2],.018,lay,where=lambda p:p[:,0]>.69)
    for key, part, poly in [
        ('f','headlamp',[(211,346),(229,331),(302,295),(401,261),(463,246),(468,250),(460,266),(438,290),(407,311),(367,327),(316,338),(256,344)]),
        ('f','grille',[(31,330),(70,352),(117,366),(218,370),(240,375),(244,385),(230,421),(205,461),(196,466),(165,465),(47,430)]),
        ('f','fog',[(249,470),(277,417),(344,404),(352,407),(348,437),(340,454),(333,459)]),
        ('r','taillamp',[(338,251),(344,235),(355,228),(379,224),(404,224),(430,230),(454,242),(470,256),(496,291),(542,360),(450,346),(407,335),(383,324),(362,306),(347,285)]),
        ('f','windscreen',[(241,197),(404,107),(453,91),(505,82),(590,80),(643,84),(602,124),(536,201),(519,208),(406,205)]),
        ('r','rear glass',[(389,114),(451,99),(507,95),(606,102),(736,129),(871,241),(423,206),(411,201),(397,173)])]:
        edge = seen(key,poly)
        k.region(part, lambda p: np.maximum(edge(p), p[:,2]-1.22 if key=='f' else 2.3-p[:,2]),
                 where=lambda p,n: (n @ np.array([.6,.1,-.8 if key=='f' else .8]) > .03) &
                 (p[:,0] > (.30 if part in ('headlamp','taillamp','fog','reflector') else -.01)))
    side = rounded([(.413,.926),(.463,1.01),(.79,1.21),(1.13,1.346),(1.42,1.397),(1.69,1.403),
                    (2.07,1.374),(2.26,1.339),(2.355,1.292),(2.33,1.204),(2.22,1.122),(2.05,1.055),(1.66,.981),(.48,.9)],.038)
    def window(p):
        return np.maximum(inside(side,p[:,[2,1]]),.55-p[:,0])
    k.region('trim',window)
    def glass(p):
        x,y,s = p.T
        return np.maximum.reduce([window(p)+.016,.073-abs(s-1.626-.171*(y-.981)),.014-abs(s-.71-.27*(y-.91))])
    k.region('side glass',glass)
    k.groove(lambda p:inside(WHOLE,p[:,[2,1]]),normal,where=lambda p,n:p[:,0]>.55)
    return k
