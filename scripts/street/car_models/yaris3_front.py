"""WK 64879 on 520 x 390 copies. Unlit chamber functions and depths inferred."""
import numpy as np
import yaris3 as c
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
            raise ValueError('Missing Yaris insert: '+name)
        p,t,_ = patch(skin.p, skin.t[skin.of == 1])
        d = depth + bowl*np.clip(-distance(p)/.042, 0, 1)**.7
        add(tone, two((p-c.normal(p)*d[:,None], t)), name=name)

    oval = np.array(circle(1,32))
    def lens(key, points, depth, tone, name, bowl=0):
        view = 'r' if key == 'taillamp' else 'f'
        scale = np.array(c.CAM[view]['size'])/[520,390]
        tile(key,c.seen(view,points*scale),depth,tone,name,bowl)

    insert('headlamp','clear','headlamp',.001)
    insert('headlamp','bezel','bezel',.046)
    p,t = region['headlamp'][:2]
    flat = p + inward['headlamp']*.003,t
    add('bezel',together(flat,mirror(flat)),False,'flat lamp')
    lens('headlamp',[(262,201),(275,196),(337,209),(348,218),(305,206),(280,205)],
         .010,'chrome','lamp wing',.016)
    lens('headlamp',oval*[11,9]+[305,219],.008,'chrome','dipped beam',.031)
    lens('headlamp',oval*[5,5]+[305,220],.005,'light','dipped beam bulb')
    lens('headlamp',oval*[8,6]+[324,221],.008,'chrome','main beam',.024)
    lens('headlamp',oval*[4,3]+[324,222],.005,'steel','main beam bulb')
    lens('headlamp',[(270,203),(305,207),(340,218),(332,219),(301,211),(276,207)],.004,'light','day light')
    lens('headlamp',[(333,219),(351,221),(359,227),(332,227)],.006,'fluted','indicator',.014)
    insert('fog','black','fog',.019)
    lens('fog',oval*[8,9]+[311,283],.006,'chrome','fog frame')
    lens('fog',oval*[5,6]+[311,283],.002,'steel','fog lamp',.003)

    insert('taillamp','red clear','tail pane',.001)
    insert('taillamp','red dark','tail lamp',.036)
    lens('taillamp',[(200,183),(307,185),(315,191),(219,189),(222,196),(253,201),
                     (266,222),(286,222),(298,213),(290,227),(267,233),(244,208),(211,201)],
         .008,'red light','tail light',.014)
    lens('taillamp',[(257,203),(300,210),(285,222),(267,221)],.007,'red glow','brake light',.022)
    lens('taillamp',[(260,190),(311,192),(301,209),(256,202)],
         -.002,'fluted','tail indicator')
    lens('taillamp',[(214,189),(257,190),(253,201),(221,197)],-.002,'steel','reversing lamp')
    insert('reflector','black','reflector',.009)
    tile('reflector',c.seen('r',np.array([(260,305),(269,303),(275,330),(264,330)])*
                            (np.array(c.CAM['r']['size'])/[520,390])),.002,'red light','reflector')
    insert('grille','hole','grille floor',.019)
    insert('intake','hole','intake',.024)
    slot = np.median(region['grille'][0][:,1])
    tile('grille',lambda p: abs(p[:,1]-slot)-.005,.009,'dash','grille net')
    for axis, pitch in [(0,.072),(1,.044)]:
        tile('intake',lambda p: abs(p[:,axis]%pitch-pitch/2)-.004,.009+axis*.002,
             'dash','intake net')
