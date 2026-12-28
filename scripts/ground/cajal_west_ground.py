"""Ramon y Cajal westward. Run after cajal_rambla_ground.py.

Fronts from the city plan; markings and walks from run 1707, panoramas
2572, 2464, 2453, 1816, 1805, 1782 and 1780. Checked the parking and
side crossing against timestamps 1643.13, 1599.91 and 1596.95 to 1593.60.
Kerbs behind parked cars, side opening, worn paint and continuation of
the slab pattern from the Rambla end are estimates.
"""
import json

from ground_plan import Marks, Plan, Polygon, Street, laid_at, unary_union


def main():
    a = Street((-490.8, -70.1), (-627.3, -24))
    with open(laid_at('cajal_rambla')) as source:
        neighbour = json.load(source)
    east = Polygon(neighbour['outline'][0][0])
    # Use the actual shared edge: the two axes have slightly different turns.
    north, south = sorted(set(east.exterior.coords))[:2]
    outline = Polygon([south, a.at(a.len, -12.75), a.at(a.len, 6.05),
                       a.at(85, 7), a.at(30, 7.75), north])
    # 1805: the north walk projects across the parking lane. Both signal
    # feet (75.20,-7.20 and 78.71,1.20) stand behind the kerb.
    # Keep the survey cuts out of the kerbs, including both sides of the
    # opening by ABANCA. Start at the two actual Rambla stone endpoints.
    def local(p):
        return (p - a.a) @ a.d, (p - a.a) @ a.n

    n, s = neighbour['kerbs']
    top = [local(n['p'][-1]), (73.7, 2.89), (73.9, 1.1), (74.3, .65),
           (79.6, .65), (80, 1.1), (80.2, 2.75), (85, 2.65), (145, 1.65)]
    # 1594.19: the recycling bank stands on the projecting corner, and
    # both returns follow the oblique side street towards decreasing s.
    bottom = [local(s['p'][0]), (73, -6.87), (80, -6.87), (119, -8.05),
              (130.35, -8.2), (130.8, -8.34), (131, -8.7), (131, -9), (127.75, -14)]
    far = [(136.9, -14), (141, -7.7), (141.5, -7.18), (142.25, -6.95), (145, -7)]
    road = a.poly([(-1, bottom[0][1])] + bottom + far + top[::-1] + [(-1, top[0][1])]).intersection(outline)
    walk = outline.difference(road)
    plan = Plan(outline)
    plan.lay('road', road, 0, a)
    plan.lay('slab', walk, .12, a, turn=-.021)
    plan.lay('grooved', walk.intersection(road.buffer(.55)), .12, a, turn=-.021)
    dips = []
    for t, side in ((.65, 1), (-6.87, -1)):
        dips.append([*a.at(77, t), *(a.n * side), 1.22, 1.6, .01])
        strip = a.rect(75.7, t, 78.3, t + side * .72)
        guide = a.rect(76.7, t, 77.3, t + side * 3.8)
        plan.lay('redtile', strip.union(guide).intersection(walk), .12, a)

    for s, side in ((130.025, -1), (139.18, 1)):
        dips.append([*a.at(s, -10.5), *((a.d - .65 * a.n) * (side / 1.193)), 1.3, 1.6, .01])
        guide = a.poly([(s + u + side * length, -10.5 - .65 * side * length)
                        for u, length in ((-.3, 0), (.3, 0), (.3, 2.2), (-.3, 2.2))])
        plan.lay('redtile', guide.intersection(walk), .12, a, turn=-.576)

    # Estimate spacing between visible trunks; keep the ramps clear.
    trees, pits = [], []
    for side, stations in ((1, [11, 29, 44, 51, 68, 82, 92, 102, 111, 127, 135]),
                           (-1, [9, 19, 28, 38, 47, 57, 66, 73, 83, 94, 105, 115])):
        for s in stations:
            t = (5.35 - .021 * s if side > 0 else
                 -6.72 - .014 * min(s, 73) - .038 * max(0, s - 80))
            pits.append(a.rect(s - .53, t - .53, s + .53, t + .53))
            trees.append(dict(k='tipuana', at=a.at(s, t), h=8, low=3.5,
                              w=5, full=.8, lean=list(-side * .6 * a.n)))
    soil = unary_union(pits)
    plan.lay('grooved', soil.buffer(.28, join_style='mitre').intersection(walk), .12, a, turn=-.021)
    plan.lay('earth', soil.intersection(walk), .12, a)
    from shapely.geometry import LineString
    for edge in (top, bottom[::-1], far[::-1]):
        line = a.shape(LineString(edge)).intersection(outline)
        plan.game_kerb('granite', line, walk, .12, .2)
    marks = Marks()
    # Two rows of squares at the signals. 1782 and 1780 show the solid
    # centre line continuing past ABANCA without a transverse bar.
    for s in (75.1, 78.9):
        marks.dots(s, -6.25, s, .05)
    marks.bars([73.8], -2.72, .35, .38)
    marks.bars([80.2], -6.6, -3.73, .38)
    # 1593.60: stripes run along the side road, clipped by the two returns.
    for i in range(10):
        s = 130.15 + i * 1.02
        marks.line('white', s + 1.1, -8.8, s - 1.1, -12.2, .45)

    def centre(s):
        return -1.62 - .021 * s

    for start, end in ((0, 74.6), (79.4, 105)):
        for offset in (-.4, .4):
            marks.line('white', start, centre(start) + offset, end, centre(end) + offset, .1)
        # Keep the diagonal paint separate from both rails after rounding.
        for s in range(int(start) + 1, int(end), 2):
            marks.line('white', s - .22, centre(s) - .22, s + .22, centre(s) + .22, .29)
    for offset in (-.4, .4):
        marks.line('white', 105, centre(105) + offset, 111, centre(111), .1)
    marks.line('white', 111, centre(111), 143, centre(143), .16)
    marks.line('white', 122, -1.1, 143, -1.55, .12, 2, 3)
    marks.arrow(55, centre(55) + 2, -1.2)
    marks.arrow(60, centre(60) - 2, 178.8)
    marks.arrow(91, centre(91) - 1.95, 178.8)
    # DRIM: white motorcycle bay, then yellow returns across the driveway.
    marks.line('white', 26, 1.77, 38.7, 1.5, .18, .8, .45)
    marks.bars([38.7], 1.5, 3.43, .16)
    for s in (39.05, 44.35, 119.6):
        marks.line('yellow', s, 2.32 - .021 * s, s, 4.22 - .021 * s, .16)
    marks.line('yellow', 39.05, 3.35, 44.35, 3.24, .16, .65, .55)
    for start, end in ((10, 25), (44.35, 60), (81, 99), (103, 119.6)):
        marks.line('yellow', start, 2.32 - .021 * start, end, 2.32 - .021 * end, .17, .65, .55)
    marks.lay(plan, a, road, ['white', 'yellow'])
    # Flat footprints of the low separators between the posts in 1594.19.
    for s in (131.6, 133.6, 135.6, 137.6, 139.6, 141.6):
        ends = [(u, centre(u)) for u in (s - .44, s + .44)]
        plan.lay('matdark', a.shape(LineString(ends).buffer(.12, quad_segs=3)), 0, a)
    posts = [['bollard', *a.at(s, centre(s)), 0] for s in (130.5, 142.8)]
    ends = [a.end(a.len, -3.4, -1, 0, 10), a.end(133, -12.51, .021, 1, 11)]
    plan.write('public/city/ground/cajal_west.json', a, ends,
               beside=[east.intersection(outline.buffer(.15))],
               dips=dips, trees=trees, drop=['table', 'lamp'],
               things=[['lamp', *a.at(s, t), turn] for s, t, turn in
                       [(22.29, 4.55, .139), (48.29, -7.05, -3.84),
                        (74.29, 3.86, .139), (100.29, -8.24, -3.84)]] + posts,
               note='Signal crossing from panorama 1805; ABANCA crossing and posts from run 1707, 1593.60–1595.32. '
                    'Low separators represented flush. Corner returns, ramps, concealed kerbs, paving pattern, '
                    'paint and separator spacing, tree species, sizes and spacing and lamp offsets estimated.')


if __name__ == '__main__':
    main()
