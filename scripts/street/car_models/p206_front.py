"""206 XT lamp inserts and intakes. Coordinates in the original f/r photographs.
The photos show unlit lamps: reflector boundaries and bowl depths are estimates.
"""
import numpy as np
import p206 as c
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
            return
        p,t,_ = patch(skin.p, skin.t[skin.of == 1])
        d = depth + bowl*np.clip(-distance(p)/.042, 0, 1)**.7
        add(tone, two((p-c.normal(p)*d[:,None], t)), name=name)

    oval = np.array(circle(1, 32))
    def lamp(points, depth, tone, name, bowl=0):
        rear = name.startswith('tail') or name == 'reversing lamp'
        tile('taillamp' if rear else 'headlamp', c.seen('r' if rear else 'f', points),
             depth, tone, name, bowl)

    insert('headlamp','clear','headlamp',.001)
    insert('headlamp','bezel','bezel',.046)
    p,t = region['headlamp'][:2]
    flat = p + inward['headlamp']*.003,t
    add('bezel',together(flat,mirror(flat)),False,'flat lamp')
    lamp([(947,805),(980,809),(1048,829),(1088,839),(1041,887),(1086,948),
          (1034,924),(998,898),(970,865),(950,834)],.013,'chrome','lamp wing',.024)
    lamp([(945,814),(949,805),(980,811),(1000,847),(1017,879),(1042,915),
          (1068,941),(1033,922),(996,895),(969,862),(951,834)],.006,'fluted','indicator',.014)
    lamp([(1040,882),(1046,859),(1074,837),(1112,841),(1199,865),(1227,882),
          (1244,905),(1241,926),(1227,938),(1195,945),(1141,945),(1095,937),
          (1060,921),(1045,903)],.008,'chrome','dipped beam',.031)
    lamp(oval*[32,26]+[1149,899],.006,'light','dipped beam bulb')
    lamp([(1246,877),(1288,891),(1347,916),(1383,939),(1389,945),(1353,953),
          (1271,962),(1255,932)],.008,'chrome','main beam',.027)
    lamp(oval*[18,22]+[1286,923],.005,'steel','main beam bulb')
    lamp([(1080,939),(1170,948),(1242,938),(1264,958),(1204,968),(1122,960)],
         .004,'steel','lamp line')
    insert('fog','steel dark','fog',.017)
    tile('fog',c.seen('f',oval*[50,23]+[1090,1150]),.002,'chrome','fog lamp',.013)

    insert('taillamp','red clear','tail pane',.001)
    insert('taillamp','red dark','tail lamp',.036)
    # Combined parking/stop bulb; the game brightens tail light on braking.
    lamp(oval*[62,53]+[796,749],.007,'red glow','tail light',.022)
    lamp(oval*[34,27]+[871,704],-.002,'orange','tail indicator')
    lamp(oval*[32,25]+[792,777],-.002,'steel','reversing lamp')
    lamp([(917,684),(1019,657),(1022,676),(1007,705),(964,741),(927,760)],
         .01,'red light','tail line',.014)
    insert('reflector','red light','reflector',.002)

    insert('grille','hole','grille floor',.019)
    insert('intake','hole','intake',.024)
    # The upper slot has a horizontal vane; the lower mesh is diamond shaped.
    tile('grille',lambda p: abs(p[:,1]-.637)-.004,.009,'dash','grille net')
    for sign in (-1,1):
        def mesh(p):
            return abs((p[:,0]+sign*1.65*p[:,1]) % .041 - .0205)-.004
        tile('intake',mesh,.009,'dash','intake net')
