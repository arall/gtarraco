"""Sportage QL lamps. Coordinates from f/r scaled to width 650.
Lower bumper indicator and reverse chamber split inferred from unlit r.
"""
import numpy as np
import sportage4 as c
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
            raise ValueError('Missing Sportage insert: '+name)
        p,t,_ = patch(skin.p, skin.t[skin.of == 1])
        d = depth + bowl*np.clip(-distance(p)/.042, 0, 1)**.7
        add(tone, two((p-c.normal(p)*d[:,None], t)), name=name)

    oval = np.array(circle(1,32))
    def lens(key, points, depth, tone, name, bowl=0):
        view = 'r' if key in ('taillamp','reflector') else 'f'
        scale = np.array(c.CAM[view]['size'])/[650,421 if view=='r' else 406]
        tile(key,c.seen(view,points*scale),depth,tone,name,bowl)

    insert('headlamp','clear','headlamp',.001)
    insert('headlamp','bezel','bezel',.046)
    p,t = region['headlamp'][:2]
    flat = p + inward['headlamp']*.003,t
    add('bezel',together(flat,mirror(flat)),False,'flat lamp')
    lens('headlamp',[(340,157),(433,179),(417,185),(374,176),(367,182)],
         .006,'light','day light')
    for x,y,beam in [(391,188,'dipped beam'),(425,195,'main beam')]:
        lens('headlamp',oval*[17,13]+[x,y],.008,'chrome',beam,.029)
        lens('headlamp',oval*[8,8]+[x+3,y+1],.005,'light',beam+' bulb')
    lens('headlamp',[(440,185),(462,192),(480,206),(452,210),(441,203)],
         .005,'fluted','indicator',.015)
    insert('fog','black','fog',.018)
    lens('fog',oval*[11,11]+[421,273],.008,'chrome','fog frame')
    lens('fog',oval*[8,8]+[421,273],.003,'steel','fog lamp',.003)
    for i in range(2):
        y = 289+13*i
        lens('fog',[(412,y),(456,y+2),(451,y+5),(418,y+3)],.004,'chrome','fog frame')

    insert('taillamp','red clear','tail pane',.001)
    insert('taillamp','red dark','tail lamp',.036)
    lens('taillamp',[(178,151),(330,147),(333,155),(282,159),(271,179),
                     (257,185),(201,182),(185,160),(195,160),(207,176),
                     (256,178),(263,174),(271,159),(191,156)],
         .007,'red light','tail light',.015)
    lens('taillamp',[(195,159),(268,160),(261,174),(209,173)],
         .008,'red glow','brake light',.02)
    insert('reflector','red light','reflector',.009)
    lens('reflector',[(232,279),(259,281),(256,298),(232,298)],
         .002,'fluted','reversing lamp')
    lens('reflector',[(260,281),(282,281),(276,298),(257,298)],
         .002,'fluted','tail indicator')
    insert('grille','hole','grille floor',.021)
    insert('intake','hole','intake',.024)
    for sign in (-1,1):
        tile('grille',lambda p: abs((p[:,0]+sign*p[:,1])%.055-.0275)-.005,
             .011+sign*.001,'dash','grille net')
    tile('intake',lambda p: abs(p[:,1]%.041-.0205)-.004,.009,'dash','intake net')
