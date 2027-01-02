"""C3 I lamps. Chamber boundaries estimated from the unlit lenses in f/r."""
import numpy as np
import c3i as c
from parts import mirror, patch, sunk, together, two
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
            raise ValueError('Missing C3 insert: '+name)
        p,t,_ = patch(skin.p, skin.t[skin.of == 1])
        d = depth + bowl*np.clip(-distance(p)/.042, 0, 1)**.7
        add(tone, two((p-c.normal(p)*d[:,None], t)), name=name)

    def bounds(key,axis):
        v = region[key][0][:,axis]
        return v.min(),np.ptp(v)

    def oval(key,x,y,w,h,depth,tone,name,bowl=0):
        a,width = bounds(key,0)
        b,height = bounds(key,1)
        def distance(p):
            u = ((p[:,0]-a)/width-x)/w
            v = ((p[:,1]-b)/height-y)/h
            return (np.hypot(u,v)-1)*min(width*w,height*h)
        tile(key,distance,depth,tone,name,bowl)

    insert('headlamp','clear','headlamp',.001)
    insert('headlamp','bezel','bezel',.045)
    p,t = region['headlamp'][:2]
    flat = p + inward['headlamp']*.003,t
    add('bezel',together(flat,mirror(flat)),False,'flat lamp')
    oval('headlamp',.60,.55,.205,.34,.008,'chrome','dipped beam',.030)
    oval('headlamp',.60,.55,.08,.135,.005,'light','dipped beam bulb')
    oval('headlamp',.275,.44,.125,.23,.009,'chrome','main beam',.022)
    oval('headlamp',.90,.54,.085,.27,.006,'fluted','indicator',.012)
    insert('fog','hole','fog',.023)
    oval('fog',.59,.5,.33,.45,.007,'chrome','fog frame')
    oval('fog',.59,.5,.26,.36,.002,'steel','fog lamp',.003)

    insert('taillamp','red clear','tail pane',.001)
    insert('taillamp','red dark','tail lamp',.035)
    bottom,height = bounds('taillamp',1)
    for lo,hi,tone,name in [(.025,.20,'red light','tail light'),
                            (.22,.34,'steel','reversing lamp'),
                            (.36,.46,'fluted','tail indicator'),
                            (.48,.91,'red glow','brake light')]:
        clear = tone in ('steel','fluted')
        tile('taillamp',lambda p: abs(p[:,1]-bottom-height*(lo+hi)/2)-height*(hi-lo)/2,
             -.002 if clear else .007,tone,name,0 if clear else .019)

    insert('grille','hole','grille floor',.025)
    insert('intake','hole','intake',.024)
    for key,tone in [('grille','paint'),('intake','dash')]:
        bottom,height = bounds(key,1)
        for f in (.25,.50,.75):
            tile(key,lambda p: abs(p[:,1]-bottom-height*f)-height*.065,
                 .005,tone,'grille net' if key=='grille' else 'intake net')
