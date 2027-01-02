"""C4 optical chambers traced in original f/r pixels; unlit functions inferred."""
import numpy as np
import c4i as c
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
            raise ValueError('Missing C4 insert: '+name)
        p,t,_ = patch(skin.p, skin.t[skin.of == 1])
        d = depth + bowl*np.clip(-distance(p)/.042, 0, 1)**.7
        add(tone, two((p-c.normal(p)*d[:,None], t)), name=name)

    oval = np.array(circle(1,32))
    def lens(key, points, depth, tone, name, bowl=0):
        view = 'r' if key == 'taillamp' else 'f'
        tile(key,c.seen(view,points),depth,tone,name,bowl)

    insert('headlamp','clear','headlamp',.001)
    insert('headlamp','bezel','bezel',.046)
    p,t = region['headlamp'][:2]
    flat = p + inward['headlamp']*.003,t
    add('bezel',together(flat,mirror(flat)),False,'flat lamp')
    lens('headlamp',[(1083, 798), (1219, 810), (1214, 857), (1236, 907), (1210, 934), (1108, 920), (1072, 891), (1066, 849)],
         0.008,'chrome','dipped beam',0.031)
    lens('headlamp',[(1241, 815), (1334, 819), (1374, 836), (1414, 888), (1397, 929), (1271, 937), (1235, 901), (1228, 856)],
         0.008,'chrome','main beam',0.027)
    lens('headlamp',[(995, 753), (1073, 789), (1054, 855), (1020, 864), (974, 802), (973, 778)],
         0.006,'fluted','indicator',0.014)
    lens('headlamp',oval*[23,27]+[1149,865],.005,'light','dipped beam bulb')
    lens('headlamp',oval*[20,22]+[1315,876],.005,'steel','main beam bulb')
    insert('fog','black','fog',.019)
    lens('fog',oval*[39,34]+[1280,1211],.006,'chrome','fog frame')
    lens('fog',oval*[29,26]+[1280,1211],.002,'steel','fog lamp',.003)

    insert('taillamp','red clear','tail pane',.001)
    insert('taillamp','red dark','tail lamp',.036)
    lens('taillamp',[(488, 239), (511, 225), (553, 254), (678, 401), (754, 486), (700, 519), (640, 526), (627, 469), (571, 345), (521, 267)],
         0.008,'red light','tail light',0.014)
    lens('taillamp',[(531, 474), (635, 477), (640, 527), (503, 520)],
         0.007,'red glow','brake light',0.022)
    lens('taillamp',[(495, 261), (520, 275), (556, 330), (592, 386), (521, 382)],
         -0.002,'fluted','tail indicator',0)
    lens('taillamp',[(525, 400), (600, 403), (634, 469), (540, 462)],
         -0.002,'steel','reversing lamp',0)
    insert('reflector','red light','reflector',.002)
    insert('grille','hole','grille floor',.019)
    insert('intake','hole','intake',.024)
    slot = np.median(region['grille'][0][:,1])
    tile('grille',lambda p: abs(p[:,1]-slot)-.005,.009,'dash','grille net')
    for axis, pitch in [(0,.072),(1,.044)]:
        tile('intake',lambda p: abs(p[:,axis]%pitch-pitch/2)-.004,.009+axis*.002,
             'dash','intake net')

    # Both chrome bands rise into the chevrons at the centreline.
    for height in (0.033,-0.030):
        def stripe(p):
            return abs(p[:,1]-slot-height-np.maximum(.053-.58*p[:,0],0))-.011
        tile('grille',stripe,-.006,'chrome','badge')
