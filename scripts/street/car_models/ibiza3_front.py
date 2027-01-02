"""Ibiza 6L. Chamber centres from 900 x 550 copies of the left views."""
import numpy as np
import ibiza3 as c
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
            if name == 'grille net':
                return
            raise ValueError('Missing Ibiza insert: '+name)
        p,t,_ = patch(skin.p, skin.t[skin.of == 1])
        d = depth + bowl*np.clip(-distance(p)/.042, 0, 1)**.7
        add(tone, two((p-c.normal(p)*d[:,None], t)), name=name)

    oval = np.array(circle(1,32))
    def lens(key, points, depth, tone, name, bowl=0):
        view = 'r' if key == 'taillamp' else 'f'
        scale = np.array(c.CAM[view]['size'])/[900,550]
        tile(key,c.seen(view,points*scale/3),depth,tone,name,bowl)

    insert('headlamp','clear','headlamp',.001)
    insert('headlamp','bezel','bezel',.046)
    p,t = region['headlamp'][:2]
    flat = p + inward['headlamp']*.003,t
    add('bezel',together(flat,mirror(flat)),False,'flat lamp')
    lens('headlamp',oval*[17,19]+[308,319],.007,'chrome','dipped beam',.027)
    lens('headlamp',oval*[13,14]+[278,325],.008,'chrome','main beam',.022)
    lens('headlamp',oval*[8,9]+[340,328],.005,'fluted','indicator',.012)
    insert('taillamp','red clear','tail pane',.001)
    insert('taillamp','red dark','tail lamp',.034)
    lens('taillamp',oval*[11,13]+[588,254],.005,'red glow','brake light',.019)
    lens('taillamp',oval*[11,13]+[623,253],.005,'red light','tail light',.019)
    lens('taillamp',oval*[12,8]+[563,257],-.002,'fluted','tail indicator')
    lens('taillamp',oval*[9,11]+[650,252],-.002,'steel','reversing lamp')
    for key in ('grille','intake','vent','fog'):
        if key not in region:
            continue
        insert(key,'hole','grille floor' if key=='grille' else key,.021)
        axis = 0 if key=='grille' else 1
        pitch = .016 if axis==0 else .024
        lo,hi = np.min(region[key][0][:,axis]),np.max(region[key][0][:,axis])
        if key!='fog':
            for v in np.arange(lo+.010,hi-.007,pitch):
                tile(key,lambda p: abs(p[:,axis]-v)-.004,.008,'dash','grille net')
    lens('fog' if 'fog' in region else 'intake',oval*[10,10]+[294,430],.003,'steel','fog lamp')
    if 'reflector' in region:
        insert('reflector','red light','reflector',.002)
