"""Run after cervantes_unio. Continue Cervantes west to Fortuny.
Eyes 717–757 and the local ortho show the broken line and the crossing
street. Estimate the returns, shaded walk widths and stripe spacing.
"""
import json

from ground_plan import Marks, Plan, Polygon, Street, laid_at

FORTUNY = Street((-375.3, 269.1), (-348.1, 225.8))
# Fortuny owns the crossing to t=5. Share the four corners to the millimetre.
JOIN = [tuple(round(float(v), 3) for v in FORTUNY.at(s, 5))
        for s in (43.10, 40.8, 36.9, 34.45)]

# The last half metre of each ramp runs past the shared cut.
RAMPS = [[*FORTUNY.at(s, 3.65), *direction, .85, 1.35, .018]
         for s, direction in [(36.9, -FORTUNY.d), (40.8, FORTUNY.d)]]


def build():
    st = Street((-281.7, 277.3), (-307.8, 262.7))
    with open(laid_at('cervantes_unio')) as f:
        east = Polygon(json.load(f)['outline'][0][0])
    # Reuse both rounded vertices of the common cut.
    north, south = sorted(east.exterior.coords[:-1], key=lambda p: (p-st.a) @ st.d,
                          reverse=True)[:2]
    north, south = sorted((north, south), key=lambda p: (p-st.a) @ st.n, reverse=True)
    west = FORTUNY.rect(34.45, 3, 43.1, 5)
    outline = Polygon([north, *JOIN, st.at(65, -4.8), south])
    upper, lower = [((p-st.a) @ st.d, (p-st.a) @ st.n) for p in JOIN[1:3]]
    edges = [[(33.43, 1.95), (76.5, 1.95), upper],
             [lower, (78, -1.93), (33.43, -1.93)]]
    road = st.poly([(33, 1.95), *edges[0], *edges[1], (33, -1.93)]).intersection(outline)
    plan = Plan(outline)
    # Run 1830, 2563.00 and 2569.69: small square joints, lamps on walls.
    plan.lay('panot', outline, .14, st)
    plan.lay('grid', outline, .14, st)
    plan.lay('road', road, 0, st)
    marks = Marks()
    marks.line('white', 11.4, .95, 76, .95, .25, .9, .72)
    marks.lay(plan, st, road, ['white'])
    for edge in edges:
        plan.kerb('lime', st, edge, .14, .25)
    plan.write('public/city/ground/cervantes_soler.json',
               st, [], beside=[p.intersection(outline.buffer(1.5)) for p in (east, west)], sunk=.12,
               dips=RAMPS, fine=.45, drop=['lamp'], things=[],
               note='Estimated shaded walk widths, square tile size and parking dash dimensions. Wall lights omitted.')


if __name__ == '__main__':
    build()
