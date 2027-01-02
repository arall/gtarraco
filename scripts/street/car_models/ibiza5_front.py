"""Ibiza KJ lamp inserts and intakes. Coordinates in the 960-pixel-wide left-side grids.
The photos show unlit lamps: reflector boundaries and bowl depths are estimates.
"""
import numpy as np
import ibiza5 as c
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

    def trace(view, points):
        # seen() already reflects the right-hand shell onto the left flank.
        return c.seen(view,np.asarray(points)*(c.CAM[view]['size'][0]/960))

    def lamp(points, depth, tone, name, bowl=0):
        rear = name.startswith('tail') or name == 'reversing lamp'
        tile('taillamp' if rear else 'headlamp', trace('r' if rear else 'f', points),
             depth, tone, name, bowl)

    insert('headlamp','clear','headlamp',.001)
    insert('headlamp','bezel','bezel',.046)
    p,t = region['headlamp'][:2]
    flat = p + inward['headlamp']*.003,t
    add('bezel',together(flat,mirror(flat)),False,'flat lamp')
    oval = np.array(circle(1,24))
    lamp([(372,385),(392,367),(406,365),(414,377),(408,391)],.006,'fluted','indicator',.014)
    lamp([(414,392),(427,362),(447,359),(458,376),(447,396)],.008,'chrome','main beam',.026)
    lamp(oval*[6,7]+[436,378],.005,'steel','main beam bulb')
    lamp([(453,397),(466,355),(493,350),(511,374),(497,395)],.008,'chrome','dipped beam',.031)
    lamp(oval*[8,9]+[482,374],.005,'light','dipped beam bulb')
    lamp([(496,350),(540,343),(512,378)],.008,'chrome','lamp wing',.018)
    lamp([(371,386),(450,398),(497,396),(508,391),(540,343),(548,342),
          (511,396),(499,401),(449,404)],.003,'steel','lamp line')
    insert('fog','steel dark','fog',.017)
    tile('fog',trace('f',[(448,475),(475,473),(496,508),(483,511)]),.002,'chrome','fog lamp',.013)

    insert('taillamp','red clear','tail pane',.001)
    insert('taillamp','red dark','tail lamp',.036)
    lamp([(509,251),(562,255),(550,271),(498,280)],.007,'red glow','tail light',.022)
    lamp([(461,242),(489,247),(500,253),(483,289),(469,267)],.006,'red light','tail line',.012)
    lamp([(492,284),(541,276),(538,289),(489,289)],-.002,'orange','tail indicator')
    lamp([(542,276),(581,268),(568,288),(540,289)],-.002,'steel','reversing lamp')
    insert('reflector','red light','reflector',.002)

    insert('grille','chrome','grille floor',.003)
    centre = trace('f',[(132,353),(353,371),(316,408),(305,410),(150,398),(144,394)])
    tile('grille',centre,.002,'hole','grille floor')
    insert('intake','hole','intake',.024)
    def bars(p):
        return abs((p[:,1]+.004*np.cos(150*p[:,0]))%.032-.016)-.004
    tile('grille',lambda p: np.maximum(centre(p),bars(p)),0,'dash','grille net')
    tile('intake',bars,.009,'dash','intake net')
