"""Golf VII optics and slats. Benespit whitef/whiter, full-size pixels.
Depth of reflectors and hidden portions of slats are estimates.
"""
import numpy as np
import golf7 as c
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
        photo = 'whiter' if key == 'taillamp' else 'whitef'
        k = Skin(*region[key][:2])
        distance = lambda p: inside(np.asarray(line), project(c.CAM[photo], p)) * .0016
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
    for line, name, x, y in [
        ([(1101,744),(1111,737),(1234,765),(1252,817),(1236,831),(1150,822)], 'dipped beam', 1185,790),
        ([(1235,765),(1383,795),(1396,823),(1389,832),(1355,845),(1275,837)], 'main beam', 1329,806)]:
        tile('headlamp', line, .007, 'chrome', name, .032)
        for r, tone, depth in [(19,'steel dark',.012),(11,'light',.006)]:
            a = np.arange(16)*np.pi/8
            tile('headlamp', np.c_[x+r*np.cos(a),y+.88*r*np.sin(a)], depth, tone, name+' bulb')
    tile('headlamp', [(1059,747),(1092,750),(1128,818),(1095,811)], .009, 'steel', 'lamp wing')
    tile('headlamp', [(1097,820),(1230,843),(1387,854),(1473,859),(1479,866),(1382,883),(1250,875),(1141,859),(1120,848)], .012, 'fluted', 'indicator')
    tile('headlamp', [(1096,812),(1216,835),(1348,848),(1475,855),(1479,861),(1348,855),(1216,842),(1096,818)], .004, 'light', 'day light')
    insert('taillamp', 'red clear', 'tail pane', .001)
    insert('taillamp', 'red dark', 'tail lamp', .032)
    for line in [[(334,530),(357,496),(379,487),(485,477),(462,552),(410,550),(361,542)],
                 [(493,481),(565,482),(586,493),(602,514),(606,553),(477,553)],
                 [(574,485),(622,471),(643,491),(690,550),(649,553),(617,513)]]:
        tile('taillamp', line, .006, 'red light', 'tail light', .021)
    tile('taillamp', [(347,535),(410,551),(646,553),(648,560),(408,558)], .004, 'red glow', 'tail line')
    tile('taillamp', [(473,563),(635,564),(641,581),(636,586),(472,582)], -.004, 'fluted', 'tail indicator')
    for y in (508,519,530,541):
        tile('taillamp', [(501,y),(613,y-3),(617,y+1),(500,y+4)], -.003, 'red dark', 'tail ribs')
    tile('taillamp', [(408,558),(458,561),(454,576),(425,571)], -.0015, 'steel', 'reversing lamp')
    tile('taillamp', [(486,470),(494,470),(465,589),(457,589)], -.002, 'hole', 'tail gap')
    insert('grille', 'hole', 'grille floor', .023)
    insert('intake', 'hole', 'intake', .033)
    insert('fog', 'hole', 'intake', .021)
    for key, rows in [('grille', [[(1460,824),(1550,813),(1690,787),(1799,755)],[(1480,850),(1554,841),(1670,818),(1799,785)]]),
                      ('intake', [[(1440,1054),(1512,1048),(1624,1027),(1770,983),(1883,936)],[(1450,1079),(1522,1071),(1625,1051),(1787,1003),(1876,955)]]),
                      ('fog', [[(1120,1070),(1350,1090)],[(1120,1084),(1350,1104)]])]:
        for j, row in enumerate(rows):
            chrome = key == 'grille' and j == 1
            line = np.vstack([row, np.asarray(row[::-1])+[0,8]])
            tile(key, line, .002 if chrome else .008, 'chrome' if chrome else 'dash',
                 'grille chrome' if chrome else ('grille net' if key == 'grille' else 'intake net'))
    tile('fog', [(1138,1006),(1227,1016),(1229,1042),(1144,1035)], .004, 'fluted', 'intake net', .012)
