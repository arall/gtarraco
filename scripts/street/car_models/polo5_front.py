"""Polo V facelift lamps traced on 800-wide f/r. Unlit chamber functions inferred."""
import numpy as np
import polo5 as c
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
            raise ValueError('Missing Polo insert: '+name)
        p,t,_ = patch(skin.p, skin.t[skin.of == 1])
        d = depth + bowl*np.clip(-distance(p)/.042, 0, 1)**.7
        add(tone, two((p-c.normal(p)*d[:,None], t)), name=name)

    oval = np.array(circle(1,32))
    def lens(key, points, depth, tone, name, bowl=0):
        view = 'r' if key == 'taillamp' else 'f'
        scale = c.CAM[view]["size"][0]/800
        tile(key,c.seen(view,np.asarray(points)*scale),depth,tone,name,bowl)

    insert('headlamp','clear','headlamp',.001)
    insert('headlamp','bezel','bezel',.046)
    p,t = region['headlamp'][:2]
    flat = p + inward['headlamp']*.003,t
    add('bezel',together(flat,mirror(flat)),False,'flat lamp')
    lens('headlamp',[(284,251),(329,245),(339,249),(307,280),(287,279),(279,274)],
         .008,'chrome','dipped beam',.031)
    lens('headlamp',oval*[7,6]+[305,262],.005,'light','dipped beam bulb')
    lens('headlamp',[(240,255),(270,252),(279,259),(251,275),(231,272)],
         .008,'chrome','main beam',.027)
    lens('headlamp',oval*[6,5]+[257,262],.005,'steel','main beam bulb')
    lens('headlamp',[(202,281),(237,281),(253,278),(256,287),(221,291)],
         .006,'fluted','indicator',.014)
    lens('headlamp',[(306,284),(341,256),(330,282)],.005,'fluted','day light')
    insert('fog','hole','fog',.019)
    lens('fog',[(239,345),(281,343),(279,359),(233,361)],.006,'chrome','fog frame')
    lens('fog',oval*[12,7]+[260,352],.002,'steel','fog lamp',.003)

    insert('taillamp','red clear','tail pane',.001)
    insert('taillamp','red dark','tail lamp',.036)
    lens('taillamp',[(423,201),(449,198),(445,243),(436,262),(425,230)],
         .006,'red glow','brake light',.015)
    lens('taillamp',[(449,199),(490,199),(500,208),(454,210),(465,240),
                     (513,239),(517,245),(453,247)],.005,'red light','tail light',.009)
    lens('taillamp',[(465,214),(502,212),(508,226),(469,228)],.007,'fluted','tail indicator',.016)
    lens('taillamp',[(462,256),(516,253),(505,261),(454,264)],.007,'steel','reversing lamp',.012)
    if 'reflector' in region:
        insert('reflector','red light','reflector',.002)
    insert('grille','hole','grille floor',.019)
    insert('intake','hole','intake',.024)
    for key,pitch in [('grille',.031),('intake',.034)]:
        tile(key,lambda p: abs(p[:,1]%pitch-pitch/2)-.005,.009,'dash',
             'grille net' if key=='grille' else 'intake net')
    lens('intake',[(90,334),(185,347),(230,367),(311,362),(310,366),
                   (228,371),(182,351),(90,338)],.003,'chrome','intake net')
