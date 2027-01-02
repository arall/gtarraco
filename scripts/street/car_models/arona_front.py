"""Arona inserts. Unlit reflector functions and depths estimated from BB AR 5237."""
import numpy as np
import arona as c
from parts import circle, mirror, patch, sunk, together, two
from shell import Skin


def build(add, region, inward):
    def insert(key, tone, name, depth):
        pane, wall = sunk(*region[key][:2], inward[key]*depth)
        add(tone, pane, name=name)
        add('black', wall, name=name)

    def tile(key, distance, depth, tone, name, bowl=0):
        skin = Skin(*region[key][:2])
        skin.region('face', distance)
        if not skin.of.any():
            return
        p,t,_ = patch(skin.p, skin.t[skin.of == 1])
        d = depth + bowl*np.clip(-distance(p)/.042, 0, 1)**.7
        add(tone, two((p-c.normal(p)*d[:,None], t)), name=name)

    def photo(key, points, *args):
        # seen reflects the positive half onto the photographed driver's side.
        view = 'r' if key == 'taillamp' else 'f'
        scale = np.array(c.CAM[view]['size']) / (1920, 1090 if view == 'r' else 964)
        tile(key, c.seen(view, points*scale), *args)

    oval = np.array(circle(1, 24))
    insert('headlamp','clear','headlamp',.001)
    insert('headlamp','bezel','bezel',.046)
    p,t = region['headlamp'][:2]
    flat = p + inward['headlamp']*.003,t
    add('bezel',together(flat,mirror(flat)),False,'flat lamp')
    photo('headlamp',[(423,513),(452,485),(471,485),(479,505),(467,523)],
          .006,'fluted','indicator',.014)
    photo('headlamp',[(474,525),(492,481),(538,476),(546,502),(517,536)],
          .008,'chrome','main beam',.027)
    photo('headlamp',oval*[10,9]+[517,502],.005,'steel','main beam bulb')
    photo('headlamp',[(525,537),(554,501),(550,474),(596,467),(617,498),(594,534)],
          .008,'chrome','dipped beam',.031)
    photo('headlamp',oval*[16,12]+[582,506],.006,'light','dipped beam bulb')
    photo('headlamp',[(411,513),(519,537),(583,533),(624,503),(600,466),(613,465),
                      (639,505),(590,542),(519,545)],.003,'light','day light')
    insert('fog','steel dark','fog',.017)
    photo('fog',oval*[23,25]+[540,667],.002,'chrome','fog lamp',.013)

    insert('taillamp','red clear','tail pane',.001)
    insert('taillamp','red dark','tail lamp',.036)
    photo('taillamp',[(1198,454),(1264,454),(1278,483),(1206,505)],
          .009,'red glow','brake light',.019)
    photo('taillamp',[(1185,453),(1197,454),(1208,508),(1283,493),(1285,501),(1200,520)],
          .004,'red light','tail light')
    photo('taillamp',[(1278,451),(1411,460),(1407,467),(1283,464)],.005,'red light','tail light')
    photo('taillamp',[(1207,516),(1282,501),(1288,523),(1206,525)],-.002,'steel','tail indicator')
    photo('taillamp',[(1299,494),(1340,481),(1345,500),(1306,517)],-.002,'steel','reversing lamp')
    photo('taillamp',[(1261,439),(1269,439),(1301,531),(1293,531)],-.001,'black','tail gap')
    insert('reflector','red light','reflector',.002)

    insert('grille','hole','grille floor',.019)
    insert('intake','hole','intake',.024)
    inner = c.seen('f',np.array([(54,443),(386,478),(393,486),(318,553),(54,525)])
                   * (np.array(c.CAM['f']['size'])/(1920,964)))
    tile('grille',lambda p:-inner(p),.001,'chrome','grille chrome')
    for key in ('grille','intake'):
        for sign in (-1,1):
            def mesh(p):
                return abs((p[:,0]+sign*1.75*p[:,1]) % .054 - .027)-.004
            tile(key,mesh,.009,'dash',key+' net')
