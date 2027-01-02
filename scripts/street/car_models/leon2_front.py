"""Leon 1P lamp inserts and intakes. Original pixels from the left-side views.
The photos show unlit lamps: reflector boundaries and bowl depths are estimates.
"""
import numpy as np
import leon2 as c
from parts import circle, mirror, patch, sunk, together, two
from shell import Skin


def build(add, region, inward):
    def insert(key, material, name, depth):
        pane, wall = sunk(*region[key][:2], inward[key]*depth)
        add(material, pane, name=name)
        add('black', wall, name=name)

    def tile(key, distance, depth, tone, name, bowl=0, both=True):
        skin = Skin(*region[key][:2])
        skin.region('face', distance)
        if not skin.of.any():
            return
        p,t,_ = patch(skin.p, skin.t[skin.of == 1])
        d = depth + bowl*np.clip(-distance(p)/.042, 0, 1)**.7
        add(tone, two((p-c.normal(p)*d[:,None], t)), both, name)

    def trace(view, points):
        return lambda p: c.inside(np.asarray(points,float),c.project(c.CAM[view],p*[-1,1,1]))*.001

    def lamp(points, depth, tone, name, bowl=0):
        rear = name.startswith('tail') or name in ('brake light','reversing lamp')
        tile('taillamp' if rear else 'headlamp', trace('r' if rear else 'f', points),
             depth, tone, name, bowl, name != 'reversing lamp')

    insert('headlamp','clear','headlamp',.001)
    insert('headlamp','bezel','bezel',.046)
    p,t = region['headlamp'][:2]
    flat = p + inward['headlamp']*.003,t
    add('bezel',together(flat,mirror(flat)),False,'flat lamp')
    oval = np.array(circle(1,24))
    lamp([(390,659),(423,630),(463,615),(492,623),(505,649),(494,671),(399,668)],.006,'fluted','indicator',.014)
    lamp(oval*[36,41]+[572,620],.008,'chrome','main beam',.026)
    lamp(oval*[10,11]+[572,620],.005,'steel','main beam bulb')
    lamp(oval*[26,28]+[692,612],.008,'chrome','dipped beam',.031)
    lamp(oval*[9,10]+[692,612],.005,'light','dipped beam bulb')
    lamp([(609,570),(672,577),(656,631),(614,646)],.008,'chrome','lamp wing',.018)
    lamp([(385,668),(491,680),(559,675),(635,659),(705,629),(754,594),
          (715,635),(640,669),(552,687),(469,689)],.003,'steel','lamp line')
    insert('fog','steel dark','fog',.017)
    tile('fog',trace('f',oval*[16,19]+[533,822]),.002,'chrome','fog lamp',.013)

    insert('taillamp','red clear','tail pane',.001)
    insert('taillamp','red dark','tail lamp',.036)
    lamp(oval*[34,33]+[933,514],.006,'red light','brake light',.022)
    lamp(oval*[29,32]+[1025,502],.007,'red glow','tail light',.022)
    lamp([(817,528),(845,506),(882,490),(893,508),(893,540),(854,540)],-.002,'orange','tail indicator')
    lamp([(1057,482),(1101,486),(1135,497),(1148,513),(1133,522),(1060,529)],-.002,'steel','reversing lamp')
    lamp([(949,460),(955,460),(1010,558),(1004,558)],-.003,'hole','tail gap')
    insert('reflector','red light','reflector',.002)

    insert('grille','chrome','grille floor',.003)
    centre = trace('f',[(137,599),(146,550),(160,521),(178,513),(215,520),(280,542),(301,559),
                        (294,584),(269,613),(228,650),(204,656),(168,645),(145,627)])
    tile('grille',centre,.002,'hole','grille floor')
    insert('intake','hole','intake',.024)
    def bars(p):
        return abs((p[:,1]+.004*np.cos(150*p[:,0]))%.032-.016)-.004
    tile('grille',lambda p: np.maximum(centre(p),abs(p[:,0]%.022-.011)-.004),0,'dash','grille net')
    tile('intake',bars,.009,'dash','intake net')
