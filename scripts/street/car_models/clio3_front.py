"""Clio III phase one. Chambers traced on 640 px copies of f/r.
Depths and division of the clear rear window are estimated."""
import numpy as np
import clio3 as c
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
            raise ValueError('Missing Clio insert: '+name)
        p,t,_ = patch(skin.p, skin.t[skin.of == 1])
        d = depth + bowl*np.clip(-distance(p)/.042, 0, 1)**.7
        add(tone, two((p-c.normal(p)*d[:,None], t)), name=name)

    oval = np.array(circle(1,32))
    def lens(key, points, depth, tone, name, bowl=0):
        view = 'r' if key == 'taillamp' else 'f'
        scale = np.array(c.CAM[view]['size'])/[640,400 if view=='r' else 411]
        tile(key,c.seen(view,points*scale),depth,tone,name,bowl)

    insert('headlamp','clear','headlamp',.001)
    insert('headlamp','bezel','bezel',.046)
    p,t = region['headlamp'][:2]
    flat = p + inward['headlamp']*.003,t
    add('bezel',together(flat,mirror(flat)),False,'flat lamp')
    lens('headlamp',[(376,197),(400,193),(417,200),(414,211),(396,207)],
         .008,'chrome','lamp wing',.015)
    lens('headlamp',oval*[21,16]+[419,240],.008,'chrome','dipped beam',.031)
    lens('headlamp',oval*[8,8]+[423,241],.005,'light','dipped beam bulb')
    lens('headlamp',oval*[19,14]+[461,245],.008,'chrome','main beam',.027)
    lens('headlamp',oval*[7,6]+[462,245],.005,'steel','main beam bulb')
    lens('headlamp',oval*[6,4]+[439,223],.004,'light','day light')
    lens('headlamp',[(418,201),(439,208),(477,231),(448,224),(417,212)],
         .006,'fluted','indicator',.014)
    fog = 'fog' if 'fog' in region else 'intake'
    if fog == 'fog':
        insert(fog,'black','fog',.019)
    lens(fog,oval*[13,11]+[465,326],.006,'chrome','fog frame')
    lens(fog,oval*[9,8]+[465,326],.002,'steel','fog lamp',.003)

    insert('taillamp','red clear','tail pane',.001)
    insert('taillamp','red dark','tail lamp',.036)
    lens('taillamp',[(103,204),(113,177),(119,189),(139,191),(153,175),
                     (155,168),(184,168),(179,184),(148,199),(124,204)],
         .008,'red light','tail light',.014)
    lens('taillamp',[(119,167),(134,151),(152,145),(185,144),(184,166),(152,169)],
         .007,'red glow','brake light',.022)
    lens('taillamp',[(136,172),(152,173),(146,182),(136,187)],-.002,'fluted','tail indicator')
    lens('taillamp',[(118,170),(135,172),(134,187),(124,186)],-.002,'steel','reversing lamp')
    insert('grille','hole','grille floor',.019)
    insert('intake','hole','intake',.024)
    slot = np.median(region['grille'][0][:,1])
    tile('grille',lambda p: abs(p[:,1]-slot)-.005,.009,'dash','grille net')
    tile('intake',lambda p: np.maximum(abs(p[:,1]%.036-.018)-.004,p[:,0]-.47),
         .011,'dash','intake net')
