"""Fiesta Titanium lamps and grilles. Traces on 1100 x 670 copies of f/r.
After body approval check bowl depths and the inferred split of the clear
rear strip (unlit in r), especially where the tail wraps onto the flank.
"""
import numpy as np
import fiesta6 as c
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
            raise ValueError('Missing Fiesta insert: '+name)
        p,t,_ = patch(skin.p, skin.t[skin.of == 1])
        d = depth + bowl*np.clip(-distance(p)/.042, 0, 1)**.7
        add(tone, two((p-c.normal(p)*d[:,None], t)), name=name)

    oval = np.array(circle(1,32))
    def lens(key, points, depth, tone, name, bowl=0):
        view = 'r' if key == 'taillamp' else 'f'
        scale = np.array(c.CAM[view]['size'])/[1100,670]
        tile(key,c.seen(view,points*scale),depth,tone,name,bowl)

    insert('headlamp','clear','headlamp',.001)
    insert('headlamp','bezel','bezel',.046)
    p,t = region['headlamp'][:2]
    flat = p + inward['headlamp']*.003,t
    add('bezel',together(flat,mirror(flat)),False,'flat lamp')
    lens('headlamp',[(600,319),(654,330),(690,332),(663,348),(663,368),(633,353)],
         .010,'chrome','lamp wing',.022)
    lens('headlamp',oval*[25,23]+[699,359],.008,'chrome','dipped beam',.031)
    lens('headlamp',oval*[10,14]+[704,363],.005,'light','dipped beam bulb')
    lens('headlamp',oval*[19,19]+[759,374],.008,'chrome','main beam',.027)
    lens('headlamp',oval*[8,7]+[764,381],.005,'steel','main beam bulb')
    lens('headlamp',oval*[7,6]+[726,370],.004,'light','day light')
    lens('headlamp',[(792,380),(802,375),(818,379),(837,390),(851,405),(828,406),
                     (800,400),(793,393)],.006,'fluted','indicator',.014)
    insert('fog','paint','fog',.019)
    lens('fog',oval*[26,19]+[726,506],.006,'chrome','fog frame')
    lens('fog',oval*[13,16]+[735,506],.002,'steel','fog lamp',.003)

    insert('taillamp','red clear','tail pane',.001)
    insert('taillamp','red dark','tail lamp',.036)
    lens('taillamp',[(337,268),(374,231),(427,189),(447,180),(462,205),(460,250),
                     (455,274),(445,283),(410,297),(360,310),(324,316),(330,302),
                     (383,295),(416,285),(434,273),(444,250),(440,233),(423,228),(385,232)],
         .008,'red light','tail light',.014)
    lens('taillamp',[(349,264),(371,242),(388,233),(425,231),(440,236),(442,252),
                     (435,269),(405,271),(343,271)],.007,'red glow','brake light',.022)
    lens('taillamp',[(375,274),(419,274),(416,280),(405,287),(374,293)],
         -.002,'fluted','tail indicator')
    lens('taillamp',[(335,273),(374,274),(373,293),(331,299)],-.002,'steel','reversing lamp')
    insert('reflector','red light','reflector',.002)
    insert('grille','hole','grille floor',.019)
    insert('intake','hole','intake',.024)
    slot = np.median(region['grille'][0][:,1])
    tile('grille',lambda p: abs(p[:,1]-slot)-.005,.009,'dash','grille net')
    for axis, pitch in [(0,.072),(1,.044)]:
        tile('intake',lambda p: abs(p[:,axis]%pitch-pitch/2)-.004,.009+axis*.002,
             'dash','intake net')
