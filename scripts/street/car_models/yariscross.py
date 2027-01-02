"""XP210 Team Deutschland, left flank, September 2022."""
import json
from pathlib import Path

import numpy as np
from cameras import project
from shell import Skin, surface, gradient, soft, join, inside, fair, curve, rounded

GAME = 'toyota_yaris_cross'
L, WIDTH, H, BASE = 4.180, 1.765, 1.595, 2.560
TYRE, ARCH, RIM, FRONT_END = .326, .385, .228, -.860
STEERING, PLATES = ([-.37, .971, .857], .36), (.562, .959)
CARDS = {'lamp':dict(look=(.57,0,-.82), dots=950), 'tail':dict(dots=900),
         'grille':dict(dots=900), 'wheel':dict(dots=720), 'dash':dict(dots=740),
         'cups':dict(dots=250), 'console':dict(dots=880), 'intake':dict(dots=700)}
ERRORS = {'street': {'flat lamp': 3, 'skin': 6, 'light': .085},
          'light': {'skin': 18, 'light': .034, 'badge': 16}, 'far': {'skin': 28, 'light': .025}}
KEEP_DISTANT = {'side indicator', 'high brake light'}
path = Path(__file__)
JOINTS = json.loads(path.with_name('yariscross_joints.json').read_text())['joints']
CAM = json.loads(path.with_name('yariscross_cameras.json').read_text())['cameras']
VIEWS = {n: ('photos/'+n+'.jpg', [0,0,*CAM[n]['size']]) for n in ('f','r')}

# Follow the two-camera sections, extending under the mirror and across the sill.
DOOR_FOOT = (.335,.353)
A = np.array([(.483,.335),(.456,.58),(.452,.74),(.447,.9),(.402,1.059),
              (.72,1.289),(.98,1.448),(1.17,1.517),(1.36,1.536)])
B = np.array([(1.496,.353),(1.5,.526),(1.507,.82),(1.509,.968),(1.539,1.106),(1.59,1.536)])
C = np.array([(2.137,.37),(2.198,.505),(2.286,.605),(2.408,.898),(2.51,1.19),
              (2.51,1.27),(2.36,1.424),(2.198,1.497)])
JOINT = {'A': A[:5], 'B': B[:5], 'C': C[:5]}
SHEET = np.vstack((A[:5],B[:5][::-1]))
WHOLE = np.vstack((A,B[::-1]))
REAR = np.vstack((B,[1.99,1.531],C[::-1]))

CURVES = ('roof','nose','tail','section')
SHAPE = {'front':.272,'back':.169}
roof = curve([(-.86,.906),(-.55,.997),(.22,1.095),(.95,1.506),(1.29,1.58),
              (1.75,H),(2.42,1.568),(2.924,1.503)])
nose = curve([(.21,-.79),(.4,-.852),(.56,FRONT_END),(.83,-.842),(.947,-.722),(1.08,.125)])
tail = curve([(.21,3.206),(.51,3.32),(.736,3.29),(1.085,3.264),(1.176,3.2),(1.54,2.878)])
section = fair([(.19,.773),(.39,.844),(.63,.862),(.832,.865),(.97,.844),
                (1.109,.778),(1.304,.704),(1.53,.616)])
fit = path.with_name('yariscross_fit.json')
if fit.exists():
    fitted = json.loads(fit.read_text())
    for n,v in fitted['curves'].items():
        globals()[n] = globals()[n].make(v)
    SHAPE.update(fitted['shape'])

def half(s,y):
    return section(y-.049*(s-1.52)*soft(.69,1.12,y))-.005*(s-1.49)**2

def plain(x,y,s):
    x = np.abs(x)
    d = join(x-half(s,y),y-roof(s)+.073*x*x,.068)
    d = join(d,nose(np.minimum(y,1.074))-s+SHAPE['front']*x*x,.145)
    d = join(d,s-tail(y)+SHAPE['back']*x*x,.124)
    return join(d,.221+.076*soft(2.53,3.15,s)+.041*soft(.08,-.65,s)-y,.043)

def rear_plate(y):
    return 3.202-.11*(y-PLATES[1])

def recess(x,y):
    return join(np.abs(x)-.39+.55*(y-PLATES[1]),np.abs(y-PLATES[1])-.121,.047)

FOLDS = [(.895,.052,.009),(.394,.035,.007)]

def body(x,y,s):
    d = join(plain(x,y,s),np.minimum(-recess(x,y),s-rear_plate(y)+.01),.008)
    flank = soft(.64,.79,np.abs(x))
    for h,slope,depth in FOLDS:
        d -= flank*depth*np.exp(-abs(y-h-slope*s)/.034)
    for a in (0,BASE):
        # Rounded square arch with a broad moulded lip.
        arch = ARCH-(abs(s-a)**2.65+np.maximum(y-TYRE,0)**2.65)**(1/2.65)
        d -= .025*flank*np.exp(-((arch+.052)/.088)**2)
        d = np.maximum(d,np.minimum(arch,np.abs(x)-.56))
    return d

def normal(p):
    g,l = gradient(body,p)
    return g/l

def seen(key,points):
    # The skin is built on +x, both cameras are on the driver's side.
    poly = np.asarray(points)*CAM[key]['size'][0]/1200
    return lambda p: inside(poly,project(CAM[key],p*[-1,1,1]))*.00022

def build(cell=.016):
    k = Skin(*surface(body,(-.03,.125,-1.02),(.97,1.73,3.57),cell))
    k.split(-k.p[:,0])
    keep = k.middle()[:,0]>0
    k.t,k.of = k.t[keep],k.of[keep]
    def lay(p):
        return p-normal(p)*body(*p.T)[:,None]
    for h,slope,_ in FOLDS:
        k.score(lambda p:p[:,1]-h-slope*p[:,2],.018,lay,where=lambda p:p[:,0]>.69)
    for key,part,poly in [
        ('f','headlamp',[(279,360),(308,341),(351,321),(498,300),(508,304),(500,320),(456,359),(434,371),(386,379),(348,375),(284,364)]),
        ('f','grille',[(85,354),(149,374),(178,377),(240,385),(261,396),(301,429),(305,439),(298,446),(203,434),(91,404)]),
        ('f','intake',[(68,461),(219,500),(331,513),(354,523),(374,554),(370,574),(274,562),(70,519)]),
        ('f','fog',[(418,416),(434,423),(441,452),(446,527),(430,510),(424,490)]),
        ('r','taillamp',[(615,261),(744,253),(836,244),(1003,226),(1012,255),(877,276),(828,305),(803,313),(726,314),(662,291),(620,271)]),
        ('r','reflector',[(712,436),(720,432),(724,498),(716,504)]),
        ('r','trim',[(759,549),(801,525),(851,448),(866,439),(1119,377),(1131,458)]),
        ('f','windscreen',[(318,206),(420,122),(483,84),(502,81),(694,90),(750,97),(650,239),(612,244),(384,227)]),
        ('r','rear glass',[(606,130),(795,108),(974,93),(1066,194),(1047,207),(856,231),(756,238),(667,221)])]:
        edge = seen(key,poly)
        k.region(part,lambda p:np.maximum(edge(p),p[:,2]-1.25 if key=='f' else 2.38-p[:,2]),
                 where=lambda p,n:(n@np.array([.6,.1,-.8 if key=='f' else .8])>.03) &
                 (p[:,0]>(.3 if part in ('headlamp','fog','reflector') else -.01)))
    side = rounded([(.466,1.053),(.74,1.27),(.999,1.433),(1.15,1.486),(1.56,1.514),
                    (1.99,1.503),(2.145,1.465),(2.443,1.251),(2.412,1.214),(2.123,1.142),(1.539,1.094)],.036)
    def window(p):
        return np.maximum(inside(side,p[:,[2,1]]),.55-p[:,0])
    k.region('trim',window)
    def glass(p):
        x,y,s = p.T
        return np.maximum.reduce([window(p)+.018,.064-abs(s-1.539-.122*(y-1.106)),
                                  .016-abs(s-2.116-.05*(y-1.155))])
    k.region('side glass',glass)
    for door in (WHOLE,REAR):
        k.groove(lambda p:inside(door,p[:,[2,1]]),normal,where=lambda p,n:p[:,0]>.55)
    return k
