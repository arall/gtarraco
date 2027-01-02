"""Megane II. Chamber contours in the two left photographs, alt4 and alt5.
The bowl depths and paired reversing lamps are estimates.
"""
import numpy as np
import megane2 as c
from parts import circle, mirror, patch, sunk, together, two
from shell import Skin

def build(add, region, inward):
    def insert(key, tone, name, depth):
        pane, wall = sunk(*region[key][:2], inward[key]*depth)
        add(tone, pane, name=name)
        add('black', wall, name=name)

    def tile(key, outline, depth, tone, name, bowl=0):
        view = 'r' if key == 'taillamp' else 'f'
        distance = outline if callable(outline) else c.seen(view, outline)
        skin = Skin(*region[key][:2])
        skin.region('face', distance)
        if not skin.of.any():
            return
        p,t,_ = patch(skin.p, skin.t[skin.of == 1])
        d = depth + bowl*np.clip(-distance(p)/.035, 0, 1)**.7
        add(tone, two((p-c.normal(p)*d[:,None], t)), name=name)

    insert('headlamp','clear','headlamp',.001)
    insert('headlamp','bezel','bezel',.045)
    p,t = region['headlamp'][:2]
    flat = p + inward['headlamp']*.003,t
    add('bezel',together(flat,mirror(flat)),False,'flat lamp')
    oval = np.asarray(circle(1,32))
    tile('headlamp',[(546,830),(858,805),(1017,887),(731,947),(480,938)],.032,'steel','lamp wing')
    tile('headlamp',[(554,843),(681,835),(648,928),(535,920)],.005,'chrome','main beam',.024)
    tile('headlamp',[(652,910),(672,854),(704,828),(773,824),(797,841),(775,893),
                     (737,931),(689,940),(659,934)],.005,'chrome','dipped beam',.025)
    tile('headlamp',oval*[30,36]+[746,878],.003,'light','dipped beam bulb')
    tile('headlamp',[(805,834),(893,832),(922,851),(926,894),(780,913)],.006,'fluted','indicator',.014)
    tile('headlamp',[(510,932),(694,940),(801,928),(983,890),(807,936),(695,948),(510,941)],.003,'chrome','lamp line')

    insert('taillamp','red clear','tail pane',.001)
    insert('taillamp','red dark','tail lamp',.036)
    tile('taillamp',[(1440,620),(1601,631),(1687,684),(1497,680),(1491,628)],.006,'red glow','brake light',.02)
    tile('taillamp',[(1434,626),(1489,630),(1462,753),(1786,790),(1780,812),
                     (1521,803),(1532,831),(1350,780),(1380,700)],.006,'red glow','tail light',.018)
    tile('taillamp',[(1479,708),(1725,714),(1792,779),(1651,775),(1470,750)],-.001,'chrome','tail line')
    tile('taillamp',[(1487,710),(1620,718),(1608,761),(1476,744)],-.003,'fluted','tail indicator')
    tile('taillamp',[(1626,718),(1718,719),(1779,773),(1616,763)],-.003,'steel','reversing lamp')
    tile('taillamp',[(1525,805),(1775,824),(1786,859),(1534,828)],.004,'red light','reflector')

    insert('grille','gloss','grille floor',.016)
    for y in (863,901):
        tile('grille',[(303,y-6),(530,y-6),(530,y+6),(303,y+6)],.005,'dash','grille bars')
    insert('intake','hole','intake',.026)
    for h in (.262,.294,.326,.358):
        tile('intake',lambda p: abs(p[:,1]-h)-.006,.012,'dash','intake net')
    insert('fog','gloss','fog',.008)
    tile('fog',oval*[22,30]+[542,1204],.004,'chrome','fog lamp')
