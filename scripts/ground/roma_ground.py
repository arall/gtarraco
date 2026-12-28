"""Run python scripts/ground/roma_ground.py. Avinguda de Roma to Vidal i Barraquer.

5 cm ICGC ortho and 3D Carrers: 7344595 and 7400354 on the central
carriageway; 7353131, 7353163, 7353222 and 7344326 on the service roads;
7343442 at the roundabout. Coordinates along Roma increase westwards.
"""
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

from ground_plan import Marks, Plan, Street, houses, polygons


R = Street((-820, -291.5), (-1220, -213.5))
C = Point(-754.3, -308.7)
TOP = .12


class RomaPlan(Plan):
    def game_kerb(self, kind, line, high, h, w):
        # A closed single-sided buffer can swallow the whole island.
        if line.is_ring:
            mid = len(line.coords) // 2
            for points in (line.coords[:mid + 1], line.coords[mid:]):
                super().game_kerb(kind, LineString(points), high, h, w)
        else:
            super().game_kerb(kind, line, high, h, w)

# Paired mouth and edge points on the short approaches to the ring.
MOUTHS = [((-794, -322), (-819, -338), 4), ((-782, -340), (-801, -354), 4),
          ((-777, -344), (-778, -371), 5), ((-760, -350), (-775, -378), 4),
          ((-735, -345), (-712, -367), 5), ((-720, -332), (-712, -356), 5),
          ((-714, -315), (-691, -300), 5), ((-714, -298), (-685, -280), 5),
          ((-736, -271), (-710, -262), 5), ((-729, -274), (-731, -249), 5),
          ((-775, -272), (-779, -247), 5)]


def build():
    garden = C.buffer(35.9, quad_segs=48)
    # Leave the basin on the original terrain. The west path branches
    # off beside the letters and curves around the northern end of the pond.
    basin = Polygon([(-754, -319), (-751, -324), (-746, -323), (-735, -314),
                     (-737, -297), (-744, -287), (-754, -288), (-757, -300)]).buffer(1)
    paths = unary_union([LineString(line).buffer(width) for line, width in [
        ([(-790, -326), (-766, -315), (-756, -310)], 2.2),
        ([(-761, -285), (-763, -304), (-763, -320), (-758, -326),
          (-750, -328), (-740, -325), (-732, -315), (-736, -299)], 3.2)]])
    bounds = [C.buffer(58, quad_segs=48), R.rect(-12, -18.5, 419, 21)]
    roads = [C.buffer(52, quad_segs=48), R.rect(-12, -15.1, 421, 15.1),
             R.poly([(-34, -9), (-33, 13), (-11, 12), (9, 6), (9, -6), (-9, -10)])]
    ends = []  # The western junction continues into Vidal i Barraquer.
    for a, b, half in MOUTHS:
        axis = Street(a, b)
        bounds.append(axis.rect(0, -half - 2, axis.len, half + 2))
        roads.append(axis.rect(0, -half, axis.len + 1, half))
        if b not in ((-685, -280), (-710, -262), (-779, -247), (-819, -338), (-801, -354)):
            ends.append(axis.end(axis.len, 0, -1, 0, half + 2))

    # Openings in the two planted strips, including the staggered junction
    # at the bus station and the crossing by Vidal i Barraquer.
    beds = []
    for sign, runs in [(-1, [(3, 55), (85, 399)]), (1, [(10, 52), (77, 397)])]:
        for start, stop in runs:
            beds.append(R.rect(start, sign * 6, stop, sign * 9.35).buffer(-1).buffer(1))
    for a, b, t in [(55, 75, 22), (93, 105, -20), (399, 411, -20), (402, 416, 23)]:
        roads.append(R.rect(a, 0, b, t))
        ends.append(R.end((a + b) / 2, 21 if t > 0 else -18.5, 0, -1 if t > 0 else 1, (b - a) / 2 + 2))
    lawn = unary_union([garden, *beds])
    surface = unary_union(bounds).difference(houses().buffer(-.7, join_style='mitre')).difference(basin)
    outline = unary_union([p for p in polygons(surface) if p.area > 5])
    carriageway = unary_union(roads).difference(lawn)
    road = outline.intersection(carriageway)
    walks = outline.difference(carriageway).buffer(-.005).buffer(.005)
    plan = RomaPlan(outline)
    plan.lay('road', outline, 0, R)
    plan.lay('panot', walks, TOP, R)
    plan.lay('rosy', walks.intersection(C.buffer(58)), TOP, R)
    plan.lay('lawn', lawn, TOP, R)
    plan.lay('gravel', paths.intersection(garden), TOP, R)
    plan.edges(walks, road, 'lime', TOP, .21)

    marks = Marks()
    for start, stop in [(1, 53), (80, 398)]:
        marks.line('white', start, 0, stop, 0, .13)
        for t in (-3, 3):
            marks.line('white', start, t, stop, t, .11, 3, 5)
    marks.line('blue', 255, 13, 385, 13, .1, 1, .6)
    marks.dots(72, -6, 72, 6)
    marks.dots(77, -6, 77, 6)
    marks.dots(72, -15, 84, -15)
    marks.dots(72, -18, 84, -18)
    dips = []
    for start, sign in [(72, 1), (410, -1), (410, 1)]:
        marks.zebra(start, start + 4.5, 9.8 if sign > 0 else -14.65, 6, .95)
        for t, back in [(9.35, -sign), (15.1, sign)]:
            dips.append([*R.at(start + 2.25, t * sign), *(R.n * back), 2.15, 1.2, .025])
    marks.lay(plan, R, road, ['white', 'blue'])
    plan.write('public/city/ground/roma.json', R, ends, sunk=TOP, dips=dips,
               note='Estimated kerb heights, walk tiles, lane stripes in shade, planted ends and paths under trees. Roundabout mouths simplified. Pond left on existing terrain.')


if __name__ == '__main__':
    build()
