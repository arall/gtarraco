"""Sant Eulogi. The 5 cm ortho shows the north return, yellow paint and
south parallel parking. Interpolate the south kerb behind cars. Walk
material and kerb section are estimates. Both ends are independent.
"""
from ground_plan import Marks, Plan, Street


def build():
    st = Street((-67.2, -817.1), (-26.5, -836.1))
    north = [(7, -3.9), (8.5, -2.5), (9.5, -1.95), (11, -1.65), (47, -1.95)]
    south = [(2, 5.2), (4, 3.95), (6, 3.8), (47, 3.25)]
    road = st.poly([(0, -3.9), *north, *reversed(south), (0, 5.2)])
    walks = [st.poly([*north, (47, -4.05), (9, -3.85), (7, -5.3)]),
             st.poly([*south, (47, 5.35), (5, 6), (2, 7)])]
    outline = road.union(walks[0]).union(walks[1])
    plan = Plan(outline)
    plan.lay('road', road, 0, st)
    marks = Marks()
    marks.line('yellow', 31.7, -1.68, 34.4, -1.7, .13)
    marks.line('yellow', 44.6, 3.15, 47, 3.12, .13)
    marks.lay(plan, st, road, ['yellow'])
    plan.lay('panot', outline.difference(road), .12, st)
    plan.kerb('granite', st, north[::-1], .12, .15)
    plan.kerb('granite', st, south, .12, .15)
    ends = [st.end(0, 1, 1, 0, 7), st.end(47, .6, -1, 0, 6)]
    plan.write('public/city/ground/sant_eulogi.json', st, ends, fine=.5,
               note='Ortho survey. Panot, kerb profile, shaded returns, paint lengths and south kerb behind cars estimated.')


if __name__ == '__main__':
    build()
