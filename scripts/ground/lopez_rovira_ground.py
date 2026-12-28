"""López Peláez near Rovira. Local panoramas and the ortho show parallel
blue parking opposite the hospital and a yellow reserve on its side
(1438242367.71 and 1438242371.25, sp_1166). Fronts stay at t=-5.53 and 6.33 to 6.37 from s=20
to 48. Continue the estimated kerbs and panot between views 3475 and 3486.
Neither end reaches another survey.
"""
from ground_plan import Marks, Plan, Street


def build():
    street = Street((-285.2, -281.6), (-256.5, -242.9))
    end = street.len
    outline = street.rect(0, -6.2, end, 7.1)
    road = street.rect(-1, -3.55, end + 1, 3.85).intersection(outline)
    walks = outline.difference(road)
    plan = Plan(outline)
    marks = Marks()
    marks.line('blue', 4, 1.85, end, 1.85, .1, .9, 1.1)
    marks.line('yellow', 16, -1.55, 41, -1.55, .2, .8, .3)
    marks.zigzag('yellow', 16, 41, 2, -3.5, -1.65, .09)
    marks.line('yellow', 41, -3.46, end, -3.46, .16)
    plan.lay('road', road, 0, street)
    marks.lay(plan, street, road, ['yellow', 'blue'])
    plan.lay('panot', walks, .12, street)
    # Keep both cuts open, including the approach to the crossing at Rovira.
    plan.kerb('granite', street, [(end, -3.55), (0, -3.55)], .12, .15)
    plan.kerb('granite', street, [(0, 3.85), (end, 3.85)], .12, .15)
    # Wooden garage in view 3485 and recessed parking entrance in 3475.
    dips = [[*street.at(s, -3.55), *(-street.n), half, 1.35, .025]
            for s, half in [(4.05, 1.24), (19.37, 1.33),
                            # Urgències: x=25.42 on c3336220CF5533E_21, starting at s=17.74.
                            (43.16, 2.1)]]
    # Replace both generated road lamps with the posts on the hospital walk.
    things = [['lamp', *street.at(s, -4), -street.angle] for s in (13.5, 32, 47)]
    things.append(['recycling', *street.at(27, -2.55), -street.angle])
    ends = [street.end(0, .45, 1, 0, 7), street.end(end, .45, -1, 0, 7)]
    plan.write('public/city/ground/lopez_rovira.json', street, ends,
               dips=dips, fine=.5, drop=['lamp'], things=things,
               note='Kerbs, ramp profiles, granite section, panot pattern, paint extents, lamp and container positions estimated.')


if __name__ == '__main__':
    build()
