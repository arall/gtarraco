"""Hernández Sanahuja. Fronts at t=-8.1..-7.6 and 8.1..8.2 end at s=50.
Ortho: angled parking on the left and a parallel row on the right.
Views 4326 to 4332 show the last five parallel bay dividers, 5 m apart.
4330, 4332 and 4269 show the crossing. Estimate the kerb returns and
the centre stripe position from the spacing of the less worn paint.
"""
from shapely.geometry import Polygon

from ground_plan import Marks, Plan, Street, rings


def build():
    axis = Street((-191.1, -308.8), (-229.3, -357.4))
    end = axis.len
    outline = axis.rect(0, -8.8, end, 8.9)
    left = axis.poly([(0, -8.8), (0, -5.45), (45, -5.45), (47.7, -4.05),
                      (52.7, -4.05), (53.6, -4.35), (54.3, -5.15),
                      (54.7, -6.3), (55, -8.8)])
    right = axis.poly([(0, 8.9), (0, 5.55), (52.7, 5.55), (53.7, 5.9),
                       (54.4, 6.75), (54.7, 7.8), (54.8, 8.9)])
    walks = left.union(right)
    road = outline.difference(walks)
    plan = Plan(outline)
    plan.lay('road', road, 0, axis)
    plan.lay('panot', walks, .12, axis)
    plan.edges(walks, road, 'granite', .12, .15)
    paint = Marks()
    for s in (27.39, 32.39, 37.39, 42.43, 47.38):
        paint.line('green', s, 3.65, s, 5.35)
    # Green broken line along the parallel row in 4326 and 4330.
    paint.line('green', 22.38, 3.65, 47.38, 3.65, dash=1.25, gap=1.25)
    # 4330, checked against 4327 with the 3.3% grade: only flecks of the
    # shaft survive behind the head. Estimate the breaks in the paint.
    paint.line('white', 33.07, 1.65, 33.32, 1.65, .05)
    paint.line('white', 33.46, 1.61, 33.59, 1.61, .08)
    paint.add('white', Polygon([(33.72, 1.25), (34.68, 1.43), (34.56, 1.52),
                                (34.82, 1.49), (35.6, 1.60), (34.88, 1.67),
                                (34.68, 1.63), (34.61, 1.77), (34.11, 1.87),
                                (34.16, 1.73), (33.74, 1.84), (33.92, 1.55)]))
    paint.line('white', 47.65, -3.45, 47.85, -.15, .14)
    for i in range(9):
        t = -3.3 + i * 1.02
        start = 48.4 + .04 * t
        paint.line('white', start, t, start + 4.45, t, .48)
    paint.lay(plan, axis, road, ['white', 'green'])
    dips = [[*axis.at(50.6, t), *(axis.n * sign), 2.2, 1.45, .02]
            for t, sign in ((-4.05, -1), (5.55, 1))]
    ends = [axis.end(0, 0, 1, 0, 9), axis.end(end, 0, -1, 0, 9),
            axis.end(58.3, -8.8, 0, 1, 3.6), axis.end(58.3, 8.9, 0, -1, 3.6)]
    # Globe lamps on both walks in 4326; keep the posts out of the bays.
    lamps = [['globe', *axis.at(s, t), 0] for s, t in
             ((6, 6.05), (10, -5.95), (31, -5.95), (34, 6.05), (49, -4.85))]
    # Keep the end height ramps but cover the old tiled strips up to each cut.
    plan.write('public/city/ground/sanahuja.json', axis, ends, dips=dips,
               blend=0, clear=[rings(outline.buffer(-.06, join_style='mitre'))],
               drop=['lamp'], things=lamps,
               note='Kerb returns, ramps, granite section, panot, globe positions, green paint tone and dash spacing estimated. Worn zebra stripe interpolated. Arrow wear estimated from views 4330 and 4327. Obscured bay lines omitted.')


if __name__ == '__main__':
    build()
