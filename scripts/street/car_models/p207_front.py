"""207 lamp chambers traced in f/r pixels. Unlit bulb roles and depths estimated."""
import numpy as np
import p207 as c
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
    lamp([(210,345),(280,309),(365,276),(438,252),(459,250),(429,287),
          (382,316),(332,330),(273,340)],.013,'chrome','lamp wing',.024)
    lamp([(211,344),(266,320),(286,337)],.006,'fluted','indicator',.014)
    lamp([(274,319),(308,300),(342,291),(365,323),(325,335),(283,339)],
         .008,'chrome','main beam',.024)
    lamp(oval*[14,13]+[300,321],.005,'steel','main beam bulb')
    lamp([(339,289),(385,270),(433,258),(444,270),(431,290),(399,310),
          (370,321),(350,312)],.008,'chrome','dipped beam',.029)
    lamp(oval*[16,13]+[419,274],.005,'light','dipped beam bulb')
    insert('fog','hole','fog',.017)
    tile('fog',c.seen('f',oval*[12,16]+[313,437]),.002,'chrome','fog lamp',.013)

    insert('taillamp','red clear','tail pane',.001)
    insert('taillamp','red dark','tail lamp',.036)
    lamp([(365,297),(385,266),(439,273),(466,291),(493,331),(390,315)],
         .007,'red glow','tail light',.021)
    lamp([(362,298),(421,302),(413,329),(390,320)],-.002,'orange','tail indicator')
    lamp([(422,302),(447,309),(477,345),(415,329)],-.002,'steel','reversing lamp')
    lamp([(478,317),(503,305),(537,354),(486,344)],.007,'red light','tail line',.014)

    insert('grille','hole','grille floor',.022)
    tile('grille',lambda p: abs(p[:,1]-.509)-.049,.002,'black','grille bars')
    for h in (.301,.354,.407,.589):
        tile('grille',lambda p: abs(p[:,1]-h)-.006,.008,'dash','grille net')
