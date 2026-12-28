"""Run python scripts/ground/vidal_ground.py after Roma, Macià, Smith and Martell.

Cardenal Vidal i Barraquer. Measured in world metres on the ICGC 5 cm
orthophotos at x=-1300/-1140, z=-660 to 460. The north approach is a
single road beyond the roundabout. South of Roma follow the main lanes,
leaving the parallel access roads and the park on their existing ground.
"""
import json

from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Street, houses, laid_at, polygons
from roma_ground import RomaPlan, R


WORLD = Street((0, 0), (1, 0))
TOP = .12

# West and east kerbs at each measured northing (game z).
SECTIONS = [
    (-494, -1176, -1165), (-470, -1191, -1180), (-446, -1206, -1195.5),
    (-424, -1216.5, -1206),
    (-400, -1226.5, -1217), (-377, -1237.8, -1228), (-350, -1246, -1236.7),
    (-325, -1250, -1240), (-309, -1247, -1235), (-294, -1250, -1230),
    (-276, -1252, -1237), (-269, -1252, -1232.5), (-262, -1252, -1237.3),
    (-239, -1252.7, -1237), (-224, -1253, -1235), (-192, -1251, -1234),
    (-173, -1250, -1230), (-160, -1245, -1227), (-134, -1240, -1220.5),
    (-100, -1230, -1212), (-75, -1223.5, -1205.5), (-44, -1216, -1199),
    (-16, -1209, -1191), (16, -1201, -1184), (47, -1192, -1174),
    (95, -1176.5, -1159), (130, -1166, -1148), (190, -1148, -1130),
    (225, -1135.5, -1120), (250, -1128, -1113), (269, -1123, -1106),
    (290, -1119, -1099), (310, -1111, -1095), (340, -1102, -1085),
    (380, -1089, -1072), (410, -1080, -1063), (440, -1071, -1054),
    (457, -1067, -1048),
]


def build():
    with open('public/city/ground/roma.json') as f:
        roma = unary_union([Polygon(p[0], p[1:]) for p in json.load(f)['outline']])
    neighbours = [roma]
    ends = []
    for name, joint in [('macia', (-1143.62, -516.99)), ('smith', (-1059.39, 405.36)), ('martell', None)]:
        with open(laid_at(name)) as f:
            data = json.load(f)
        neighbours.extend(Polygon(p[0], p[1:]) for p in data['outline'])
        for x, z, dx, dz, half in data['ends']:
            if joint and Point(x, z).distance(Point(joint)) < .1:
                ends.append([x, z, -dx, -dz, half])
    main = Polygon([(-1147.854, -521.247), *[(w, z) for z, w, e in SECTIONS],
                    *[(e, z) for z, w, e in reversed(SECTIONS)], (-1139.394, -512.73)])
    centre = Point(-1235.6, -293.2)
    south = Point(-1109, 290.5)
    island = centre.buffer(6.6, quad_segs=24).union(south.buffer(6.45, quad_segs=24))
    # Beyond the last broad junction only the east lane follows the park.
    bend = LineString([(-1054, 454), (-1046, 484), (-1033, 529),
                       (-1029.6, 536.5), (-1023, 542), (-1018, 544)])
    roads = [main, centre.buffer(14.9, quad_segs=32), south.buffer(15.7, quad_segs=32),
             bend.buffer(3.55, cap_style='flat'),
             Polygon([(-1072, 396), (-1057, 400.56), (-1060, 410.34), (-1072, 407)])]
    ends.append(Street((-1023, 542), (-1018, 544)).end(5.385, 0, -1, 0, 7))
    # Continue the central and service roads from the western cut of Roma.
    for low, high in [(-15.1, -9.35), (-6, 6), (9.35, 15.1)]:
        roads.append(R.rect(418, low, 436, high))
    roads.append(R.rect(419, -15.1, 424, 15.1))
    extensions = [LineString([(-1019, 543.6), (-1014, 545.6)]).buffer(3.55, cap_style='flat')]
    for a, b, half in [((-1245, -211), (-1274, -205.3), 14.8),
                        ((-1226, -292), (-1203, -289), 4.1),
                        ((-1200, 7), (-1224, 6), 5), ((-1190, 8), (-1157, 9), 5),
                        ((-1158, 118), (-1135, 111), 3.2),
                        ((-1202, -463), (-1220, -473), 3.2),
                        ((-1109, 290), (-1136, 298), 7), ((-1109, 291), (-1080, 284), 6.8),
                        ((-1095, 339), (-1117, 345), 4.7), ((-1087, 354), (-1069, 349), 4),
                        ((-1058, 460), (-1089, 453), 6), ((-1058, 460), (-1034, 467), 6)]:
        axis = Street(a, b)
        roads.append(axis.rect(0, -half, axis.len, half))
        extensions.append(axis.rect(axis.len - 1, -half, axis.len + 4, half))
        ends.append(axis.end(axis.len, 0, -1, 0, half + 4))

    outer = unary_union(roads)
    bounds = outer.buffer(2.85, quad_segs=5, cap_style='flat')
    outer = unary_union([outer, *extensions])
    free = bounds.difference(unary_union(neighbours).buffer(.001)).difference(houses().buffer(-.7, join_style='mitre'))
    outline = unary_union([p for p in polygons(free) if p.area > 5])
    road = outer.difference(island).intersection(outline)
    walks = outline.difference(outer).union(island).buffer(-.004).buffer(.004)
    plan = RomaPlan(outline)
    plan.lay('road', outline, 0, WORLD)
    plan.lay('panot', walks, TOP, WORLD)
    plan.lay('lawn', island, TOP, WORLD)
    plan.edges(walks, road, 'lime', TOP, .21)

    paint = Marks()
    for a, b in [((-1146, -514), (-1185.5, -470)), ((-1185.5, -470), (-1201, -446)),
                 ((-1201, -446), (-1222, -400)),
                 ((-1222, -400), (-1233, -377)), ((-1233, -377), (-1241, -350)),
                 ((-1241, -350), (-1245, -325)), ((-1245, -265), (-1245, -240))]:
        paint.line('white', *a, *b, .12, 3, 5)
    # Diagonally striped central reservation painted flush with the road.
    for a, b in [((-1240.8, -190), (-1238.5, -168)), ((-1238.5, -168), (-1221, -100)),
                 ((-1221, -100), (-1200, -15)), ((-1192, 17), (-1184, 45)),
                 ((-1182, 55), (-1139, 190)), ((-1139, 190), (-1115, 266)),
                 ((-1103, 315), (-1064, 443))]:
        axis = Street(a, b)
        for side in (-1, 1):
            for offset, dash in [(1.05, 0), (4.35, 3)]:
                t = side * offset
                paint.line('white', *axis.at(0, t), *axis.at(axis.len, t), .11, dash, 5 if dash else 0)
        for s in range(1, int(axis.len) - 1, 4):
            paint.line('white', *axis.at(s, 1), *axis.at(s + 1.6, -1), .2)
    dips = []
    for z, west, east, width in [(-320.5, -1249, -1240, 4), (-270, -1252, -1232.5, 4.8)]:
        paint.bars(range(west + 1, int(east) + 1), z - width / 2, z + width / 2)
        for x, sign in [(west, -1), (east, 1)]:
            dips.append([x, z, sign, 0, width / 2, 1.2, .025])
    for z in (49, 54):
        paint.dots(-1189, z, -1174, z - 4.5)
    for a, b in [((-1119, 252), (-1110, 281)), ((-1109, 296), (-1097, 329))]:
        axis = Street(a, b)
        stripes = Marks()
        stripes.zebra(13, 18, -7, 15, 1)
        stripes.lay(plan, axis, road, ['white'])
        for sign in (-1, 1):
            dips.append([*axis.at(15.5, sign * 8), *(axis.n * sign), 2.45, 1.2, .025])
    for z in (449, 455):
        paint.dots(-1070, z, -1048, z + 6)
    paint.lay(plan, WORLD, road, ['white'])
    # Continuous with Roma: no fade on either side of the common edge.
    plan.write('public/city/ground/vidal.json', WORLD, ends, sunk=TOP, dips=dips,
               beside=[roma.intersection(outline.buffer(1))],
               note='ICGC ortho only. Estimated walk width and tiles, kerb heights, road edges in shade and lane marking intervals. Parallel access roads omitted.')


if __name__ == '__main__':
    build()
