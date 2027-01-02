"""307 II optics. Coordinates in the 820 px wide reference reductions.
Rear chamber functions estimated through the common red cover.
"""
import numpy as np
import p307 as c
from parts import patch, sunk, two, mirror, together
from shell import Skin, inside
from cameras import project


def build(add, region, inward):
    # Work within the actual aperture, including the wrap onto the wing.
    def insert(key, tone, name, depth, wall='black'):
        p, t = region[key][:2]
        base, sides = sunk(p, t, inward[key] * depth)
        add(tone, base, name=name)
        add(wall, sides, name=name)

    def tile(key, line, depth, tone, name, bowl=0):
        photo = 'r' if key == 'taillamp' else 'f'
        k = Skin(*region[key][:2])
        distance = lambda p: inside(np.asarray(line)*c.CAM[photo]['size'][0]/820, project(c.CAM[photo], p*[-1,1,1])) * .0016
        k.region('tile', distance)
        if not k.of.any():
            return
        p, t, _ = patch(k.p, k.t[k.of == 1])
        d = depth + bowl * np.clip(-distance(p) / .048, 0, 1) ** .65
        add(tone, two((p - c.normal(p) * d[:, None], t)), name=name)

    insert('headlamp', 'clear', 'headlamp', .001)
    insert('headlamp', 'bezel', 'bezel', .045)
    p, t = region['headlamp'][:2]
    face = (p + inward['headlamp'] * .003, t)
    add('bezel', together(face, mirror(face)), False, 'flat lamp')
    a = np.arange(24)*np.pi/12
    def oval(x,y,w,h):
        return np.c_[x+w*np.cos(a), y+h*np.sin(a)-w*.28*np.cos(a)]
    for x,y,w,h,name in [(276,299,24,17,'main beam'),(338,284,26,21,'dipped beam')]:
        tile('headlamp',oval(x,y,w+3,h+3),.028,'steel dark','lamp wing')
        tile('headlamp',oval(x,y,w,h),.005,'chrome',name,.018)
        tile('headlamp',oval(x,y,8,7),.004,'steel',name+' bulb')
        tile('headlamp',oval(x,y,5,4),.002,'light',name+' bulb')
    tile('headlamp',[(364,254),(418,237),(408,255),(377,284),(366,284)],.008,'fluted','indicator')
    tile('headlamp',oval(389,261,6,6),.003,'orange','indicator')
    tile('headlamp',[(215,315),(244,299),(251,313)],.004,'light','lamp line')
    insert('taillamp','red clear','tail pane',.001)
    insert('taillamp','red dark','tail lamp',.032)
    tile('taillamp',[(470,228),(589,235),(602,244),(498,240)],.004,'red light','tail line')
    tile('taillamp',[(470,235),(543,244),(540,274),(498,262)],.006,'red light','tail indicator',.009)
    tile('taillamp',oval(569,261,21,21),.006,'red light','brake light',.018)
    tile('taillamp',oval(599,275,10,13),.004,'fluted','reversing lamp')
    tile('taillamp',[(493,265),(543,277),(580,285),(615,287),(618,295),(537,294)],.004,'red light','tail light')
    insert('grille','hole','grille floor',.026)
    for y,w in [(329,190),(345,185),(361,210),(376,207)]:
        row = np.array([(107,y-4),(153,y+8),(w,y+13)])
        tile('grille',np.vstack([row,row[::-1]+[0,5]]),.009,'black','grille net')
        tile('grille',np.vstack([row,row[::-1]+[0,2]]),.004,'chrome','grille net')
    tile('grille',[(185,350),(196,335),(269,340),(278,353),(268,379),(250,385),(188,376)],-.005,'black','grille bars')
    from trace import Solid
    from parts import sheet
    nose = Solid(c.body,-1.2,-.35)
    for r0,r1,tone,d in [(.059,.045,'chrome',.014),(.045,.031,'steel dark',.011),(.031,.001,'light',.009)]:
        rings = [nose.on(np.c_[.438+r*np.cos(a),.359+r*np.sin(a)],-d) for r in (r0,r1)]
        add(tone,two(sheet(np.array(rings),True)),name='fog lamp')
