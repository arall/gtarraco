"""Corsa E lamp inserts and intakes. Check chamber clipping after body approval.
The photos show unlit lamps: reflector boundaries and bowl depths are estimates.
"""
import numpy as np
import corsae as c
from parts import mirror, patch, sunk, together, two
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
            return
        p,t,_ = patch(skin.p, skin.t[skin.of == 1])
        d = depth + bowl*np.clip(-distance(p)/.042, 0, 1)**.7
        add(tone, two((p-c.normal(p)*d[:,None], t)), name=name)

    # Original pixel traces scaled to the calibrated image sizes.
    def lamp(view, points, depth, tone, name, bowl=0):
        original = (5142,3144) if view=='f' else (4986,3312)
        pixels = np.array(points)*np.asarray(c.CAM[view]['size'])/original
        tile('headlamp' if view=='f' else 'taillamp', c.seen(view,pixels),
             depth,tone,name,bowl)

    insert('headlamp','clear','headlamp',.001)
    insert('headlamp','bezel','bezel',.046)
    p,t = region['headlamp'][:2]
    flat = p + inward['headlamp']*.003,t
    add('bezel',together(flat,mirror(flat)),False,'flat lamp')
    lamp('f',[[1402, 1730], [1482, 1714], [1680, 1692], [1646, 1786], [1598, 1832], [1536, 1850], [1400, 1850], [1422, 1802], [1418, 1760]],
         .007,'chrome','dipped beam',.032)
    lamp('f',[[1184, 1850], [1202, 1802], [1244, 1764], [1312, 1742], [1384, 1738], [1406, 1772], [1400, 1816], [1380, 1850]],
         .008,'chrome','main beam',.029)
    lamp('f',[[1456, 1692], [1704, 1646], [1960, 1588], [1980, 1606], [1944, 1674], [1888, 1738], [1738, 1764], [1784, 1682], [1776, 1664], [1662, 1668]],
         .004,'light','day light')
    lamp('f',[[1538, 1924], [1626, 1856], [1702, 1790], [1866, 1770], [1830, 1840], [1744, 1882], [1652, 1906]],
         .005,'fluted','indicator',.017)

    insert('taillamp','red clear','tail pane',.001)
    insert('taillamp','red dark','tail lamp',.036)
    # Verify the hatch reverse/fog split: only the left cluster is clear.
    lamp('r',[[3162, 1534], [3214, 1524], [3332, 1556], [3476, 1562], [3556, 1648], [3476, 1652], [3450, 1670], [3490, 1754], [3338, 1748], [3272, 1704], [3242, 1628], [3172, 1586]],
         .006,'red glow','brake light',.020)
    lamp('r',[[3588, 1576], [3724, 1606], [3764, 1630], [3790, 1666], [3642, 1658]],
         .005,'red light','tail light')
    lamp('r',[[3488, 1680], [3512, 1672], [3594, 1672], [3642, 1758], [3504, 1756]],
         -.002,'fluted','tail indicator')
    lamp('r',[[3646, 1672], [3794, 1676], [3828, 1754], [3688, 1758]],
         -.002,'steel','reversing lamp')
    lamp('r',[[3322, 1762], [3642, 1764], [3650, 1782], [3500, 1794], [3426, 1838], [3370, 1832]],
         .005,'red light','tail line')

    # Blank fog pockets on this trim.
    insert('fog','steel dark','fog',.014)
    tile('fog',lambda p: abs(p[:,1]-.362)-.008,.006,'hole','grille bars')
    insert('grille','hole','grille floor',.021)
    insert('intake','hole','intake',.024)
    for slope in (-1,1):
        def mesh(p):
            return abs((p[:,0]+slope*1.65*p[:,1]) % .047 - .0235)-.004
        tile('grille',mesh,.012,'dash','grille net')
    tile('grille',lambda p: abs(p[:,1]-.611-.18*p[:,0]**2)-.009,
         -.003,'chrome','grille bars')
