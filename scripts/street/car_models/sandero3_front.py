"""Sandero III. Left-hand traces in f (760x438) and r (760x448).
Chamber depths and division of the bottom rear strip inferred while unlit.
"""
import numpy as np
import sandero3 as c
from parts import circle, mirror, patch, sunk, together, two
from shell import Skin


def build(add, region, inward):
    def insert(key, material, name, depth):
        pane, wall = sunk(*region[key][:2], inward[key]*depth)
        add(material, pane, name=name)
        add('black', wall, name=name)

    def tile(key, distance, depth, tone, name, bowl=0):
        skin = Skin(*region[key][:2])
        skin.region('face', distance)
        if not skin.of.any():
            raise ValueError('Missing Sandero insert: '+name)
        p,t,_ = patch(skin.p, skin.t[skin.of == 1])
        d = depth + bowl*np.clip(-distance(p)/.042, 0, 1)**.7
        add(tone, two((p-c.normal(p)*d[:,None], t)), name=name)

    oval = np.array(circle(1,32))
    def lens(key, points, depth, tone, name, bowl=0):
        view = 'r' if key == 'taillamp' else 'f'
        scale = 1200 / 760
        points = np.asarray(points)
        tile(key,c.seen(view,points*scale),depth,tone,name,bowl)

    insert('headlamp','clear','headlamp',.001)
    insert('headlamp','bezel','bezel',.046)
    p,t = region['headlamp'][:2]
    flat = p + inward['headlamp']*.003,t
    add('bezel',together(flat,mirror(flat)),False,'flat lamp')
    lens('headlamp',[(205,249),(236,246),(252,260),(216,266)],
         .009,'chrome','main beam',.026)
    lens('headlamp',[(243,246),(292,240),(314,249),(262,259)],
         .009,'chrome','dipped beam',.027)
    lens('headlamp',[(303,236),(334,223),(320,245)],.007,'fluted','indicator',.015)
    lens('headlamp',[(198,244),(292,234),(321,222),(330,222),(302,236),
                     (320,246),(313,249),(292,239),(199,249)],.003,'light','day light')
    insert('fog','hole','fog',.019)
    lens('fog',oval*[10,12]+[265,333],.006,'chrome','fog frame')
    lens('fog',oval*[7,9]+[265,333],.002,'steel','fog lamp',.003)

    insert('taillamp','red clear','tail pane',.001)
    insert('taillamp','red dark','tail lamp',.036)
    lens('taillamp',[(437,184),(472,185),(482,192),(514,192),(516,198),
                     (481,198),(470,209),(453,209),(450,204),(466,203),
                     (475,195),(469,191),(440,190)],.004,'red light','tail light')
    lens('taillamp',[(443,192),(468,193),(472,196),(465,201),(448,202)],
         .008,'red glow','brake light',.016)
    lens('taillamp',[(458,211),(496,210),(496,221),(465,221)],-.002,'fluted','tail indicator')
    lens('taillamp',[(498,209),(531,207),(518,221),(498,221)],-.002,'steel','reversing lamp')
    insert('reflector','red light','reflector',.002)
    insert('grille','hole','grille floor',.019)
    insert('intake','hole','intake',.024)
    slot = np.median(region['grille'][0][:,1])
    for dy,phase in [(-.031,.055),(.031,0)]:
        tile('grille',lambda p: np.maximum(abs(p[:,1]-slot-dy)-.008,
             abs((p[:,0]+phase)%.118-.059)-.045),.007,'steel','grille net')
    for axis, pitch in [(0,.072),(1,.044)]:
        tile('intake',lambda p: abs(p[:,axis]%pitch-pitch/2)-.006,.009+axis*.002,
             'dash','intake net')
