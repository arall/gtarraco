"""Cronista Sessé, parallel legs of the loop near (-208.6, -368.9).

4294/4303 and 4306/4314 put the car tracks 7.5 m apart. The ortho and
panoramas show parking between them and angled bays beyond the return
lane. Stop inside those bays. The opposite front runs at t=6.43-.036s;
the kerb behind parallel parking and the panot pattern are estimates.
"""
from ground_plan import Marks, Plan, Street, rings


def build():
    street = Street((-208.6, -368.9), (-191.7, -385.1))
    start, finish = -9, 7
    outline = street.poly([(start, -12), (finish, -12),
                           (finish, 6.88), (start, 7.45)])
    walk = outline.intersection(street.poly([(-10, 4.2), (8, 3.56),
                                            (8, 8), (-10, 8)]))
    road = outline.difference(walk)
    plan = Plan(outline)
    plan.lay('road', road, 0, street)
    plan.lay('panot', walk, .12, street)
    plan.edges(walk, road, 'granite', .12, .15)
    # 4294 and 4303: broken green edge by the bank and T ends on the centre row.
    paint = Marks()
    paint.line('green', -8.4, 2.1, 6.8, 1.56, dash=1.2, gap=1.2)
    for s in (-7.8, -4.9, -2, .9, 3.8):
        paint.line('green', s - .45, -1.6, s + .45, -1.6)
        paint.line('green', s, -1.6, s + 2.45, -5.85)
    paint.lay(plan, street, road, ['green'])
    ends = [street.end(start, -2, 1, 0, 10.5),
            street.end(finish, -2, -1, 0, 10.5),
            street.end(-1, -12, 0, 1, 8.5)]
    plan.write('public/city/ground/sesse.json', street, ends,
               blend=0, clear=[rings(outline.buffer(-.06, join_style='mitre'))],
               note='Parking surface continued beneath cars. Kerb position, granite section, panot, green paint tone, bay angle and spacing estimated. End ramps retained without the old tiled strips.')


if __name__ == '__main__':
    build()
