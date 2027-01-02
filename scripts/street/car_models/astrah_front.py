"""Astra H, right side. Traces on 900 px wide f/r; clear rear split inferred."""
import numpy as np
import astrah as c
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
            raise ValueError('Missing Astra insert: '+name)
        p,t,_ = patch(skin.p, skin.t[skin.of == 1])
        d = depth + bowl*np.clip(-distance(p)/.042, 0, 1)**.7
        add(tone, two((p-c.normal(p)*d[:,None], t)), name=name)

    oval = np.array(circle(1,32))
    def lens(key, points, depth, tone, name, bowl=0):
        view = 'r' if key == 'taillamp' else 'f'
        scale = c.CAM[view]['size'][0]/900
        tile(key,c.seen(view,np.array(points)*scale),depth,tone,name,bowl)

    insert('headlamp','clear','headlamp',.001)
    insert('headlamp','bezel','bezel',.046)
    p,t = region['headlamp'][:2]
    flat = p + inward['headlamp']*.003,t
    add('bezel',together(flat,mirror(flat)),False,'flat lamp')
    lens('headlamp',[(475,277),(622,305),(641,325),(552,320),(483,304)],
         .009,'steel','lamp wing',.012)
    lens('headlamp',oval*[25,29]+[549,346],.008,'chrome','dipped beam',.031)
    lens('headlamp',oval*[11,15]+[553,352],.005,'light','dipped beam bulb')
    lens('headlamp',oval*[24,25]+[605,353],.008,'chrome','main beam',.027)
    lens('headlamp',oval*[8,9]+[610,357],.005,'steel','main beam bulb')
    lens('headlamp',[(480,301),(526,316),(521,339),(504,333)],.006,'fluted','indicator',.012)

    insert('taillamp','red clear','tail pane',.001)
    insert('taillamp','red dark','tail lamp',.036)
    lens('taillamp',[(240,304),(276,260),(309,260),(299,306)],.008,'red light','tail light',.014)
    lens('taillamp',[(302,305),(313,259),(395,253),(362,295),(334,304)],
         .007,'red glow','brake light',.022)
    lens('taillamp',[(337,219),(380,210),(413,223),(398,250),(335,256)],
         -.002,'fluted','tail indicator')
    lens('taillamp',[(279,257),(307,232),(334,220),(332,256)],-.002,'steel','reversing lamp')
    insert('grille','hole','grille floor',.019)
    tile('grille',lambda p: .664-p[:,1],.002,'chrome','grille net')
    for key in ('grille','intake','fog'):
        if key not in region:
            continue
        if key != 'grille':
            insert(key,'hole','intake',.024)
        tile(key,lambda p: abs((p[:,1]-.618)%.031-.0155)-.006,.009,
             'dash','grille net' if key=='grille' else 'intake net')
    if 'reflector' in region:
        insert('reflector','red light','reflector',.002)
