"""Phase I lamps. c.seen reflects the positive half onto the left-hand photos.
Check bowl depths, beam order and the assumed paired reverse lights after fit.
"""
import numpy as np
import clio4 as c
from parts import circle, mirror, patch, sunk, together, two
from shell import Skin


def build(add, region, inward):
    def insert(key, tone, name, depth):
        pane, wall = sunk(*region[key][:2], inward[key]*depth)
        add(tone, pane, name=name)
        add('black', wall, name=name)

    def tile(key, outline, depth, tone, name, bowl=0):
        view = 'r' if key == 'taillamp' else 'f'
        distance = outline if callable(outline) else c.seen(view, outline)
        skin = Skin(*region[key][:2])
        skin.region('face', distance)
        if not skin.of.any():
            return
        p,t,_ = patch(skin.p, skin.t[skin.of == 1])
        d = depth + bowl*np.clip(-distance(p)/.035, 0, 1)**.7
        add(tone, two((p-c.normal(p)*d[:,None], t)), name=name)

    insert('headlamp','clear','headlamp',.001)
    insert('headlamp','bezel','bezel',.045)
    p,t = region['headlamp'][:2]
    flat = p + inward['headlamp']*.003,t
    add('bezel',together(flat,mirror(flat)),False,'flat lamp')
    tile('headlamp',[(534,616),(705,544),(872,497),(869,561),(769,588)],
         .019,'steel','lamp wing',.014)
    tile('headlamp',[(559,608),(626,578),(780,538),(786,559),(768,578),(652,600)],
         .005,'fluted','indicator',.012)
    tile('headlamp',[(562,630),(642,620),(664,631),(646,660),(619,668),(581,661),(565,647)],
         .008,'chrome','main beam',.025)
    tile('headlamp',[(705,620),(731,604),(772,599),(783,608),(763,639),(743,656),(713,660),(699,650)],
         .007,'chrome','dipped beam',.031)
    oval = np.asarray(circle(1,32))
    tile('headlamp',oval*[16,13]+[738,636],.004,'light','dipped beam bulb')
    tile('headlamp',[(503,642),(545,671),(621,678),(744,661),(810,589),(861,572),
                     (815,599),(761,665),(737,671),(617,686),(545,679)],.004,'chrome','lamp line')

    insert('taillamp','red clear','tail pane',.001)
    insert('taillamp','red dark','tail lamp',.036)
    # The red outer chamber serves as both position and stop light.
    tile('taillamp',[(1121,558),(1193,566),(1203,589),(1205,627),(1152,622),(1133,606)],
         .006,'red glow','tail light',.021)
    tile('taillamp',[(1041,544),(1089,551),(1126,600),(1152,620),(1205,627),(1205,633),
                     (1152,628),(1129,617),(1086,557)],.004,'red light','tail line')
    tile('taillamp',[(1216,585),(1267,589),(1272,621),(1237,619),(1223,613)],-.002,'fluted','tail indicator')
    tile('taillamp',[(1277,589),(1371,595),(1354,618),(1283,621)],-.002,'steel','reversing lamp')
    tile('taillamp',[(1117,638),(1181,645),(1356,644),(1325,663),(1205,664),(1150,657)],-.002,'chrome','tail line')
    tile('taillamp',[(1262,551),(1269,552),(1288,668),(1281,668)],-.004,'hole','tail gap')
    insert('reflector','red light','reflector',.002)

    insert('grille','gloss','grille floor',.016)
    tile('grille',[(304,642),(314,633),(491,632),(480,642)],-.002,'chrome','grille bars')
    tile('grille',[(378,662),(396,647),(470,646),(456,660)],.002,'light','day light')
    insert('intake','hole','intake',.026)
    for h in (.296,.329,.362,.395,.428):
        tile('intake',lambda p: abs(p[:,1]-h)-.004,.012,'dash','intake net')
    tile('intake',oval*[34,34]+[488,872],.007,'chrome','fog')
    tile('intake',oval*[28,29]+[488,872],.005,'gloss','fog')
    tile('intake',oval*[16,22]+[501,870],.002,'chrome','fog lamp')
