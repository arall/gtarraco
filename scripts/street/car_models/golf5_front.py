"""Golf V GOAL lamps traced on 850-wide f/r. Unlit chamber functions inferred."""
import numpy as np
import golf5 as c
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
            raise ValueError('Missing Golf insert: '+name)
        p,t,_ = patch(skin.p, skin.t[skin.of == 1])
        d = depth + bowl*np.clip(-distance(p)/.042, 0, 1)**.7
        add(tone, two((p-c.normal(p)*d[:,None], t)), name=name)

    oval = np.array(circle(1,32))
    def lens(key, points, depth, tone, name, bowl=0):
        view = 'r' if key == 'taillamp' else 'f'
        scale = np.array(c.CAM[view]['size'])/[850,537 if view == 'r' else 485]
        tile(key,c.seen(view,points*scale),depth,tone,name,bowl)

    insert('headlamp','clear','headlamp',.001)
    insert('headlamp','bezel','bezel',.046)
    p,t = region['headlamp'][:2]
    flat = p + inward['headlamp']*.003,t
    add('bezel',together(flat,mirror(flat)),False,'flat lamp')
    lens('headlamp',oval*[32,28]+[312,249],.008,'chrome','dipped beam',.031)
    lens('headlamp',oval*[11,12]+[313,250],.005,'light','dipped beam bulb')
    lens('headlamp',oval*[23,20]+[254,255],.008,'chrome','main beam',.027)
    lens('headlamp',oval*[8,7]+[255,256],.005,'steel','main beam bulb')
    lens('headlamp',oval*[9,6]+[218,266],.004,'light','day light')
    lens('headlamp',[(188,275),(250,277),(336,279),(330,291),(230,291),(191,286)],
         .006,'fluted','indicator',.014)
    insert('fog','hole','fog',.019)
    lens('fog',oval*[18,18]+[260,391],.006,'chrome','fog frame')
    lens('fog',oval*[12,14]+[261,391],.002,'steel','fog lamp',.003)

    insert('taillamp','red clear','tail pane',.001)
    insert('taillamp','red dark','tail lamp',.036)
    lens('taillamp',[(476,159),(543,165),(554,186),(471,180)],.006,'red glow','brake light',.013)
    lens('taillamp',[(445,234),(559,235),(559,249),(439,248)],.006,'red light','tail light',.010)
    lens('taillamp',[(472,184),(551,189),(558,230),(451,227)],.007,'fluted','tail indicator',.018)
    lens('taillamp',[(547,170),(598,179),(617,201),(613,230),(569,231)],.008,'steel','reversing lamp',.017)
    lens('taillamp',oval*[16,12]+[589,216],.004,'red light','reflector')
    lens('taillamp',[(570,235),(608,234),(596,245),(570,248)],.006,'red light','tail light')
    insert('grille','hole','grille floor',.019)
    insert('intake','hole','intake',.024)
    for key,pitch,tone in [('grille',.045,'steel dark'),('intake',.031,'dash'),('fog',.031,'dash')]:
        def strip(p):
            d = abs(p[:,1]%pitch-pitch/2)-.005
            if key == 'fog':
                d = np.maximum(d, .055-np.hypot(p[:,0]-.625,p[:,1]-.317))
            return d
        tile(key,strip,.009,tone,'grille net' if key=='grille' else 'intake net')
