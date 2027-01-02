"""2016 Corsa E five-door. Left-side pair; the close red profile is visual only."""
import json
from pathlib import Path
import numpy as np
from cameras import project
from shell import Skin, surface, gradient, soft, join, inside, fair, curve, rounded

GAME = 'opel_corsa_e'
L, WIDTH, H, BASE = 4.021, 1.746, 1.481, 2.510
TYRE, ARCH, RIM, FRONT_END = .303, .352, .194, -.877
STEERING, PLATES = ([-.37,.91,.83],.36), (.39,.439)
CARDS = {'lamp':dict(look=(.61,0,-.79),dots=950),'tail':dict(dots=850),
         'grille':dict(dots=900),'wheel':dict(dots=650),'dash':dict(dots=740),
         'cups':dict(dots=250),'console':dict(dots=880),'intake':dict(dots=700)}
KEEP_DISTANT={'repeater','high brake light'}
ERRORS={'street':{'flat lamp':3,'skin':6,'light':.085},'light':{'skin':18,'light':.034,'badge':16},'far':{'skin':28,'light':.025}}
path = Path(__file__)
CAM = json.loads(path.with_name('corsae_cameras.json').read_text())['cameras']
VIEWS = {n: ('photos/'+n+'.jpg',[0,0,*CAM[n]['size']]) for n in ('f','r')}
DOOR_FOOT = (.278,.285)
# Interpolate between triangulated feet, belt folds and roof rail.
A = np.array([(.475,.278),(.449,.34),(.423,.57),(.436,.849),(.49,.984),(.64,1.173),(.92,1.345),(1.15,1.412)])
B = np.array([(1.493,.285),(1.466,.42),(1.46,.68),(1.477,.897),(1.503,1.002),(1.588,1.44)])
C = np.array([(1.976,.281),(2.067,.337),(2.146,.54),(2.316,.722),(2.384,.963),(2.437,1.16),(2.409,1.31),(2.265,1.387)])
JOINT = dict(A=A[:5],B=B[:5],C=C[:5])
SHEET = np.vstack((A[:5],B[:5][::-1]))
WHOLE = np.vstack((A,[1.36,1.436],B[::-1]))
REAR = np.vstack((B,[1.944,1.43],C[::-1]))
CURVES = ('roof','nose','tail','section')
SHAPE = {'front':.31,'back':.214}
roof = curve([(-.88,.692),(-.58,.824),(.14,.977),(.96,1.392),(1.56,H),(2.2,1.451),(2.644,1.394)])
nose = curve([(.18,-.812),(.40,FRONT_END),(.675,-.811),(.824,-.594),(.98,.095)])
tail = curve([(.21,3.031),(.472,3.144),(.70,3.106),(.981,3.012),(1.385,2.626)])
section = fair([(.18,.758),(.282,.774),(.59,.851),(.841,.86),(.989,.811),(1.21,.746),(1.445,.65)])

def half(s,y):
    return section(y-.052*(s-1.46)*soft(.48,.94,y))-.005*(s-1.44)**2-.011

JOINTS = {n:np.column_stack((a,half(*a.T))).tolist() for n,a in zip('ABC',(A,B,C))}

def plain(x,y,s):
    x = np.abs(x)
    d = join(x-half(s,y),y-roof(s)+.066*x*x,.066)
    d = join(d,nose(np.minimum(.98,y))-s+SHAPE['front']*x*x,.156)
    d = join(d,s-tail(y)+SHAPE['back']*x*x,.132)
    return join(d,.196+.054*soft(2.66,3.1,s)+.027*soft(0,-.68,s)-y,.04)

def rear_plate(y):
    return 3.091+.12*(y-PLATES[1])

def body(x,y,s):
    recess = join(abs(x)-.302,abs(y-PLATES[1])-.094,.029)
    d = join(plain(x,y,s),np.minimum(-recess,s-rear_plate(y)+.009),.008)
    flank = soft(.65,.79,abs(x))
    shoulder = y-.821-.054*s
    blade = y-.366-.31*np.maximum(1.24-s,0)**2
    d -= flank*(.009*np.exp(-abs(shoulder)/.032)+.009*np.exp(-abs(blade)/.035)*soft(.43,.72,s)*soft(2.12,1.65,s))
    for a in (0,BASE):
        arch = ARCH-np.hypot(s-a,np.maximum(y-TYRE,0))
        d -= .024*flank*np.exp(-((arch+.033)/.071)**2)
        d = np.maximum(d,np.minimum(arch,abs(x)-.555))
    return d

def normal(p):
    g,l = gradient(body,p)
    return g/l

def seen(key,points):
    return lambda p: inside(np.asarray(points),project(CAM[key],p*[-1,1,1]))*.0018

def build(cell=.016):
    k = Skin(*surface(body,(-.03,.125,-1.02),(.97,1.67,3.35),cell))
    k.split(-k.p[:,0])
    keep = k.middle()[:,0]>0
    k.t,k.of = k.t[keep],k.of[keep]
    # Pixels in the 960-wide end crops, mirrored through the centre plane.
    for key,part,poly in [
        ('f','headlamp',[(199,269),(206,255),(236,237),(351,208),(380,205),(398,212),(360,253),(338,269),(306,280),(272,286),(281,270)]),
        ('f','grille',[(7,247),(32,259),(79,273),(199,284),(172,329),(155,342),(124,345),(40,332),(3,316)]),
        ('f','intake',[(8,353),(53,361),(165,378),(194,399),(125,396),(12,375)]),
        ('f','fog',[(236,354),(289,353),(302,360),(329,389),(321,394),(255,394),(233,369)]),
        ('r','taillamp',[(31,204),(44,194),(86,196),(135,205),(182,226),(201,258),(198,264),(135,268),(117,278),(95,274),(55,240)]),
        ('f','windscreen',[(205,140),(336,61),(399,42),(473,37),(600,47),(493,147),(467,155),(349,151)]),
        ('r','rear glass',[(28,108),(66,79),(164,71),(291,73),(359,161),(325,176),(247,190),(124,184),(89,173),(34,129)])]:
        edge = seen(key,(np.asarray(poly)+[540 if key=='r' else 0,80])*2)
        k.region(part,lambda p:np.maximum(edge(p),p[:,2]-1.22 if key=='f' else 2.3-p[:,2]),
                 where=lambda p,n:n@np.array([.6,.1,-.8 if key=='f' else .8])>.03)
    side = rounded([(.335,.949),(.65,1.194),(.965,1.341),(1.281,1.395),(1.59,1.402),
                    (1.994,1.382),(2.292,1.309),(2.342,1.253),(2.296,1.104),(2.155,1.047),(1.49,1.002)],.047)
    def window(p):
        return np.maximum(inside(side,p[:,[2,1]]),.55-p[:,0])
    k.region('trim',window)
    def glass(p):
        x,y,s = p.T
        return np.maximum.reduce([window(p)+.012,.058-abs(s-1.503-.195*(y-1)),.013-abs(s-2.149-.13*(y-1.047))])
    k.region('side glass',glass)
    for door in (WHOLE,REAR):
        k.groove(lambda p:inside(door,p[:,[2,1]]),normal,where=lambda p,n:p[:,0]>.55)
    return k
