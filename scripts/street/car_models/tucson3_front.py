"""Tucson TL lamps on 950-pixel copies of f and r; functions of unlit chambers inferred."""
import numpy as np
import tucson3 as c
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
            raise ValueError('Missing Tucson insert: '+name)
        p,t,_ = patch(skin.p, skin.t[skin.of == 1])
        d = depth + bowl*np.clip(-distance(p)/.042, 0, 1)**.7
        add(tone, two((p-c.normal(p)*d[:,None], t)), name=name)

    oval = np.array(circle(1,32))
    def lens(key, points, depth, tone, name, bowl=0):
        view = 'r' if key == 'taillamp' else 'f'
        scale = np.array(c.CAM[view]['size'])/([950,500] if view=='f' else [950,493])
        tile(key,c.seen(view,points*scale),depth,tone,name,bowl)

    insert('headlamp','clear','headlamp',.001)
    insert('headlamp','bezel','bezel',.046)
    p,t = region['headlamp'][:2]
    flat = p + inward['headlamp']*.003,t
    add('bezel',together(flat,mirror(flat)),False,'flat lamp')
    lens('headlamp',[(538,218),(552,210),(596,218),(718,246),(705,249),(577,225),
                     (563,239)],.009,'chrome','lamp wing')
    lens('headlamp',oval*[17,14]+[596,240],.007,'chrome','dipped beam',.024)
    lens('headlamp',oval*[8,10]+[598,241],.005,'light','dipped beam bulb')
    lens('headlamp',[(641,233),(683,243),(667,257),(628,253)],.008,'chrome','main beam',.021)
    lens('headlamp',[(686,245),(711,249),(696,265),(679,261)],.005,'fluted','indicator',.012)
    insert('fog','black','fog',.017)
    lens('fog',[(630,321),(659,325),(674,341),(618,337)],.005,'chrome','fog lamp',.010)
    lens('fog',[(616,348),(689,355),(701,364),(629,357)],.002,'fluted','day light')
    lens('fog',[(608,342),(728,347),(724,365),(703,365),(690,354),(612,348)],.003,'paint','fog frame')

    insert('taillamp','red clear','tail pane',.001)
    insert('taillamp','red dark','tail lamp',.036)
    lens('taillamp',[(184,171),(267,162),(327,161),(362,181),(328,182),(306,167),
                     (271,168),(256,183),(194,182)],.008,'red light','tail light',.010)
    lens('taillamp',[(266,183),(276,169),(306,169),(321,184)],.006,'red glow','brake light',.014)
    lens('taillamp',[(266,188),(312,188),(302,198),(265,207)],-.002,'fluted','tail indicator')
    lens('taillamp',[(197,185),(258,187),(257,201),(243,194)],-.002,'steel','reversing lamp')
    insert('reflector','red light','reflector',.002)
    insert('grille','hole','grille floor',.028)
    insert('intake','hole','intake',.024)
    low,high = np.percentile(region['grille'][0][:,1],[0,100])
    for f in (.21,.49,.77):
        y = low+f*(high-low)
        tile('grille',lambda p: abs(p[:,1]-y)-.015,.007,'steel','grille chrome')
        tile('grille',lambda p: abs(p[:,1]-y-.009)-.005,.004,'chrome','grille net')
    for axis,pitch in [(0,.072),(1,.044)]:
        tile('intake',lambda p: abs(p[:,axis]%pitch-pitch/2)-.004,.009+axis*.002,
             'dash','intake net')
