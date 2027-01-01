"""J11 ST lamps and grille. Original f/r pixels. Function inferred with lamps off."""
import numpy as np
import qashqai as c
from parts import patch, sunk, two, mirror, together
from shell import Skin


def build(add, region, inward):
    def insert(key, tone, name, depth):
        base, sides = sunk(*region[key][:2], inward[key]*depth)
        add(tone, base, name=name)
        add('black', sides, name=name)

    def tile(key, line, depth, tone, name, bowl=0):
        k = Skin(*region[key][:2])
        distance = c.seen('r' if key == 'taillamp' else 'f', line)
        k.region('tile', distance)
        if not k.of.any():
            return
        p,t,_ = patch(k.p,k.t[k.of == 1])
        d = depth + bowl*np.clip(-distance(p)/.044,0,1)**.65
        add(tone,two((p-c.normal(p)*d[:,None],t)),name=name)

    insert('headlamp','clear','headlamp',.001)
    insert('headlamp','bezel','bezel',.044)
    p,t = region['headlamp'][:2]
    face = (p+inward['headlamp']*.003,t)
    add('bezel',together(face,mirror(face)),False,'flat lamp')
    a = np.arange(24)*np.pi/12
    oval = np.c_[np.cos(a),np.sin(a)]
    for r,h,tone,name,z in [(24,29,'chrome','lamp wing',.013),(19,24,'steel dark','dipped beam',.009),
                             (11,15,'light','dipped beam bulb',.005)]:
        tile('headlamp',oval*[r,h]+[1150,551],z,tone,name)
    tile('headlamp',[(1198,531),(1236,534),(1257,549),(1265,570),(1262,592),(1250,601),(1222,600),(1206,584)],.009,'chrome','main beam',.028)
    tile('headlamp',oval*[11,9]+[1229,569],.006,'steel','main beam bulb')
    tile('headlamp',[(1084,514),(1128,520),(1124,539),(1125,555),(1103,552)],.007,'fluted','indicator',.019)
    tile('headlamp',[(1028,495),(1100,507),(1199,520),(1284,531),(1389,605),(1353,623),(1340,622),(1369,605),(1279,538),(1197,528),(1100,514),(1040,502)],.004,'light','day light')
    insert('taillamp','red clear','tail pane',.001)
    insert('taillamp','red dark','tail lamp',.032)
    tile('taillamp',[(333,436),(388,420),(469,399),(519,389),(605,378),(679,370),(695,370),(704,375),(707,383),(700,394),(696,387),(680,385),(591,394),(511,406),(462,416),(393,435),(402,453),(412,457),(460,458),(460,473),(401,473),(393,469),(376,434),(339,447)],.005,'red glow','tail light')
    tile('taillamp',[(477,458),(503,451),(547,446),(594,444),(591,475),(475,475)],.006,'red light','brake light',.018)
    tile('taillamp',[(395,437),(464,419),(461,454),(410,454),(403,451)],-.002,'steel','reversing lamp')
    tile('taillamp',[(476,415),(510,407),(573,398),(578,438),(505,446),(482,453),(473,453)],-.002,'fluted','tail indicator')
    tile('taillamp',[(575,398),(630,391),(683,387),(696,389),(689,398),(673,407),(598,439),(579,439)],-.002,'steel','tail line')
    tile('taillamp',[(475,385),(481,385),(469,426),(466,456),(470,488),(462,488),(460,456),(463,426)],-.004,'hole','tail gap')
    insert('grille','hole','grille floor',.023)
    tile('grille',[(1438,543),(1481,550),(1552,623),(1568,634),(1593,639),(1650,636),(1650,661),(1557,656),(1545,652)],-.004,'chrome','grille chrome')
    for i,y in enumerate(range(533,652,13)):
        x = np.arange(1272,1660,6)
        h = y+np.resize([0,5,5,0],len(x))*(1-2*(i%2))
        row = np.c_[x,h]
        tile('grille',np.vstack([row,row[::-1]+[0,5]]),.008,'dash','grille net')
    insert('intake','hole','intake',.031)
    tile('intake',[(1365,809),(1428,832),(1470,833),(1690,822),(1690,830),(1428,841),(1365,817)],.005,'dash','intake net')
    for x in range(1390,1650,44):
        tile('intake',[(x,760),(x+8,760),(x+8,875),(x,875)],.012,'dash','intake net')
    # ST has blank plugs instead of fog lamps.
    insert('fog','hole','intake',.013)
    tile('fog',oval*[42,27]+[1245,831],.005,'dash','intake net')
