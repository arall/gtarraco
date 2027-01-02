"""Yaris Cross lamps traced at width 900. Unlit chamber functions inferred."""
import numpy as np
import yariscross as c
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
            raise ValueError('Missing Yaris Cross insert: '+name)
        p,t,_ = patch(skin.p, skin.t[skin.of == 1])
        d = depth + bowl*np.clip(-distance(p)/.042, 0, 1)**.7
        add(tone, two((p-c.normal(p)*d[:,None], t)), name=name)

    oval = np.array(circle(1,32))
    def lens(key, points, depth, tone, name, bowl=0):
        view = 'r' if key == 'taillamp' else 'f'
        tile(key,c.seen(view,np.asarray(points)*1200/900),depth,tone,name,bowl)

    insert('headlamp','clear','headlamp',.001)
    insert('headlamp','bezel','bezel',.046)
    p,t = region['headlamp'][:2]
    flat = p + inward['headlamp']*.003,t
    add('bezel',together(flat,mirror(flat)),False,'flat lamp')
    lens('headlamp',[(248,253),(265,245),(336,237),(371,229),(355,238),(324,244)],
         .010,'chrome','lamp wing')
    lens('headlamp',oval*[18,11]+[314,259],.008,'chrome','dipped beam',.031)
    lens('headlamp',oval*[8,7]+[316,259],.005,'light','dipped beam bulb')
    lens('headlamp',oval*[18,9]+[274,263],.008,'chrome','main beam',.027)
    lens('headlamp',oval*[7,5]+[275,263],.005,'steel','main beam bulb')
    lens('headlamp',[(248,254),(259,249),(333,241),(370,230),(365,235),(336,245)],.004,'light','day light')
    lens('headlamp',[(287,278),(319,272),(333,265),(321,275),(284,283)],.006,'fluted','indicator',.014)
    insert('fog','hole','fog',.019)
    fog = 'intake'
    lens(fog,oval*[7,8]+[267,408],.006,'chrome','fog frame')
    lens(fog,oval*[4,5]+[267,408],.002,'steel','fog lamp',.003)

    insert('taillamp','clear','tail pane',.001)
    insert('taillamp','black','tail lamp',.036)
    lens('taillamp',[(470,198),(527,196),(593,190),(708,175),(708,181),(592,197),(515,205),(480,204)],
         .006,'red light','tail light')
    lens('taillamp',[(500,206),(526,206),(548,230),(536,225),(520,211)],.007,'red glow','brake light')
    lens('taillamp',[(533,208),(586,202),(586,210),(541,215)],.005,'fluted','tail indicator')
    lens('taillamp',[(595,201),(635,196),(635,204),(595,209)],.005,'steel','reversing lamp')
    insert('reflector','red light','reflector',.002)
    insert('grille','hole','grille floor',.019)
    insert('intake','hole','intake',.024)
    for key,axis,pitch in [('grille',0,.068),('grille',1,.034),('intake',1,.027)]:
        tile(key,lambda p: abs(p[:,axis]%pitch-pitch/2)-.005,.009+axis*.002,
             'dash',key+' net')
