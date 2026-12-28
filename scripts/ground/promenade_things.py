"""What stands on the promenade of the Rambla Nova from Carrer Assalt to the Balco: benches, bins, blocks, kiosks, poster panels.

Metres on the axis of rambla_ground.py: s along it, t to its right hand. Read off the panoramas where two of them see the same foot
(0.1 to 0.2 m sure); the north road lies about 0.5 m higher than the south one, so a foot seen from across is read too far away.
Writes public/city/promenade.json: `things` are instanced pieces of src/city/furniture.js, [kind, x, z, turn]; `stands` are built once by
src/city/stands.js, [kind, x, z, turn, ...what its sides show]; `plants` and `soil` go to src/city/plants.js. A turn of 0 on the axis faces the south road.
East of s 215 the car drove to s 393; what stands beyond is read from there, on the known lines of seats and lamps, or from the orthophoto (0.5 to 1 m).
Left out: what people had put there for the day (stands with leaflets, scooters, motorbikes).
"""
import json
import math

import numpy as np

A, B = np.array([-270.0, 28.0]), np.array([-103.0, 139.0])
D = (B - A) / np.hypot(*(B - A))
N = np.array([-D[1], D[0]])
ANGLE = math.atan2(D[1], D[0])
SOUTH, NORTH, AHEAD = 0, math.pi, math.pi / 2          # which way the front looks; AHEAD: towards +s

def xz(s, t):
    return [round(float(v), 2) for v in A + D * s + N * t]

def put(kind, s, t, way=SOUTH, *more):
    x, z = A + D * s + N * t
    return [kind, round(float(x), 2), round(float(z), 2), round((way - ANGLE + math.pi) % (2 * math.pi) - math.pi, 4), *more]

things = []
# ---------------------------------------------------------------- seats, their backs to the beds
for s in (-3.5, 14.05, 18.3, 35.0, 40.2, 46.1, 56.1, 63.7, 68.2, 72.85, 80, 140.5, 154.1, 157.9, 166.1, 171.1, 175.9, 199.2, 201.9):
    things.append(put('seat', s, -18.2, SOUTH))
for s in (-3.2, 5.45, 13.1, 18.7, 47.5, 68.4, 72.9, 81.5, 101, 104.6, 153.6, 157.8, 171.4, 174.3):
    things.append(put('seat', s, -7.2, NORTH))
for s, t in ((1.35, -18.25), (51.5, -18.25), (84.6, -18.25), (1.6, -7.15), (51.9, -7.15), (84, -7.15)):
    things.append(put('slab', s, t))
for s, t in ((4.4, -18.3), (37.6, -18.3), (59.15, -18.3), (75.25, -18.3), (91.8, -18.2), (110.2, -18.2), (145.2, -18.1), (204.4, -18.2),
             (41.3, -7.2), (74.5, -7.2), (93.9, -7.2), (109.6, -7.1), (144.6, -7), (168.9, -7.1), (209.2, -7.6)):
    things.append(put('litter', s, t))

# ---------------------------------------------------------------- lamps: one cast-iron model, its foot from three panoramas each (0.05 m sure)
# The map has as many (but the one at s 135.5 south), up to 0.8 m off, some of them in the beds or in the road.
for s, t in ((-6.58, -18.32), (9.96, -18.32), (27.76, -18.28), (43.36, -18.23), (59.88, -18.25), (76.32, -18.24), (92.48, -18.22), (109.22, -18.21), (117.36, -18.2), (135.55, -18.33), (143.98, -18.19), (162.01, -18.23), (179.97, -18.14), (196.05, -18.07), (212.24, -18.09),
             (-6.87, -6.33), (9.65, -6.33), (27.47, -6.15), (43.25, -6.33), (59.86, -6.31), (76.26, -6.27), (92.18, -6.37), (108.76, -6.3), (117.37, -6.19), (135.53, -6.4), (144.15, -6.43), (162.03, -6.37), (179.91, -6.33), (196.34, -6.09), (212.12, -6.31)):
    things.append(put('lamp2', s, t))
for s, t in ((-6.39, -28.81), (10.26, -28.76), (27.88, -28.79), (45.99, -28.71), (60.01, -28.73), (76.31, -28.72), (92.67, -28.65), (109.2, -28.74), (132.76, -29.55), (143.74, -28.67), (162.16, -28.65), (179.9, -28.68), (196.12, -28.64), (212.15, -28.52),
             (-7.1, 4.15), (9.37, 4.13), (28.95, 4.2), (47.11, 4.16), (59.72, 4.18), (76.15, 4.22), (92.1, 4.3), (108.58, 4.18), (133.68, 4.63), (143.92, 4.11), (162.12, 4.18), (179.99, 4.12), (196.14, 4.22), (211.96, 4.28)):
    things.append(put('lamp1', s, t))
things.append(put('mast', 41.88, 11.75, AHEAD))        # a plain tall one in Carrer Assalt

# ---------------------------------------------------------------- what grows in the beds: kind, s, t, how much wider and taller than the kind is
# Species by their look in the panoramas; the small ones between the large are read only roughly.
plants = [put(kind, s, t, turn, wide, tall) for turn, (kind, s, t, wide, tall) in enumerate([
    ('flax', -3.5, -20.2, 1.05, 1.05), ('agapanthus', -4.2, -20.75, 1.1, 1), ('agapanthus', -3.5, -20.95, 1, .9), ('agapanthus', -2.5, -20.2, .9, .95),
    ('flax', 7.55, -20.2, .95, .9), ('grass', 6.65, -20.65, 1.1, .9), ('agapanthus', 8.35, -20.4, .9, .95), ('strap', 7.4, -20.9, 1, .8),
    ('flax', 18.75, -20.2, .8, .72), ('bronze', 17.6, -20.4, 1.2, 1), ('strap', 19.6, -20.4, 1, .8),
    ('copper', 46.35, -20.75, 1, 1.02), ('green', 45.3, -20.5, .55, .5), ('low', 45.7, -21, 1, .8), ('strap', 47.1, -20.8, .8, .7),
    ('copper', 52.2, -20.7, .95, .76), ('strap', 52.9, -20.6, .7, .6),
    ('pale', 137.35, -20.6, 1, 1), ('redflax', 138.55, -20.85, 1, 1), ('redflax', 139.25, -20.8, .85, .85), ('copper', 140.65, -19.9, .32, .5), ('low', 140.1, -19.6, .9, .8),
    ('fern', 141.2, -19.2, 1.1, .85), ('fern', 142.1, -19.35, 1.2, 1), ('fern', 143, -19.2, 1.1, .9), ('fern', 144.6, -19.2, .9, .8), ('fern', 136, -19.1, .8, .7),
    ('green', 7.7, -4.9, 1.2, .98), ('green', 6.7, -4.7, .6, .6), ('striped', 8.6, -4.4, 1.05, 1), ('low', 9.1, -4.7, .8, .8),
    ('copper', 13, -4.55, 1.12, 1.05), ('strap', 11.95, -4.4, 1.05, .95), ('strap', 13.4, -3.8, .9, .7), ('low', 14, -4.4, .8, .7),
    ('green', 57.25, -4.8, .85, 1.08), ('green', 58.35, -4.7, .7, .6), ('low', 56.1, -4.6, .8, .9), ('striped', 56.65, -4.3, .9, .95), ('striped', 58, -5.1, .9, .95),
    ('copper', 62.4, -4.75, 1.25, .98), ('green', 63.3, -4.3, .6, .5), ('low', 61.3, -4.5, .8, .7), ('strap', 62.6, -3.95, .8, .6),
    ('copper', 90.85, -5.1, .6, .56), ('copper', 90.05, -5.2, .3, .5), ('green', 90.2, -4.7, .7, .42), ('striped', 90.95, -4.45, 1, .85), ('striped', 89.55, -5, .85, .8), ('low', 91.6, -4.6, .9, .7), ('strap', 89.3, -4.4, .8, .6),
    ('striped', 96.2, -4.6, 1.25, 1), ('striped', 95.3, -5.1, 1, 1.05), ('copper', 94.5, -5.2, .26, .5), ('copper', 96.85, -5.1, .26, .45), ('strap', 95, -4.3, 1, .85), ('strap', 97.3, -4.6, .9, .8), ('green', 95.4, -4.9, .5, .7), ('low', 97.8, -4.5, .7, .7), ('low', 94.4, -4.6, .8, .7),
    ('bronze', 117.35, -5.6, 1.1, .95), ('bronze', 118.35, -5.3, 1, .95), ('bronze', 118.9, -4.1, .9, .85), ('fern', 117.6, -4.5, .8, .7), ('low', 118.7, -6.1, .8, .8), ('strap', 118, -3.6, 1, .75), ('agapanthus', 118.4, -4.3, .6, .75), ('fern', 119.1, -5.1, .6, .6), ('low', 117.3, -3.6, .8, .6),
    ('bronze', 136.3, -4.1, 1.35, 1), ('grey', 135.6, -3.65, 1.1, .85), ('fern', 135.6, -4.7, .75, .7), ('low', 136.3, -5.3, 1, .9), ('green', 135.5, -5.8, .5, .5), ('low', 136.3, -6.1, .8, .8),
    ('grey', 143.7, -3.6, .95, 1), ('low', 142.8, -3.6, .9, .9), ('fern', 143, -4.5, .8, .8), ('low', 143.9, -4.5, .9, 1), ('grey', 143.7, -5.6, .9, 1), ('fern', 142.9, -5.8, .8, .8)])]
for s0, s1, t in ((152.95, 155.1, -20.2), (157.95, 160.7, -20.2), (170.6, 173.2, -4.9), (175.6, 178.4, -4.9)):
    for k in range(8):
        plants.append(put('strelitzia', s0 + (s1 - s0) * k / 7, t + (.32, -.3, .1, -.12)[k % 4], k * 1.7, .9 + .1 * (k % 3), .78 + .1 * (k % 2)))
for i, s in enumerate((117.5, 118.7)):
    for j, t in enumerate((-21.2, -20.2, -19.2)):
        plants.append(put('hedge', s, t, (i + 2 * j) * math.pi / 2, 1, (1, .94, 1.05)[(i + j) % 3]))
for i in range(9):
    for j in range(2):
        plants.append(put('ivy', 136.1 + i * 1.03, -21.12 + j * .95, (i + 3 * j) * math.pi / 2, 1, .9 + .2 * ((i * 7 + j * 3) % 5) / 4))
# Bare earth and bark: middle, half length, half width
soil = [put(tone, s, t, SOUTH, a, b) for tone, s, t, a, b in (
    ('mulch', -3.5, -20.3, 1.7, .95), ('mulch', 7.5, -20.3, 1.7, .95), ('mulch', 18.6, -20.3, 1.6, .85), ('earth', 46.2, -20.6, 1.4, .75), ('earth', 52.1, -20.5, 1.1, .7),
    ('earth', 154.05, -20.2, 1.6, .7), ('earth', 159.3, -20.2, 1.8, .7), ('litter', 196.6, -20.4, 1.7, 1.2), ('earth', 35.4, -4.9, .9, 1), ('mulch', 143, -19.5, 2.4, .8), ('earth', 167.6, -4.3, 1.2, .9), ('mulch', 139.7, -19.5, 1.6, .6),
    ('mulch', 118.1, -4.8, 1.05, 1.6), ('mulch', 135.89, -4.75, .72, 1.6), ('mulch', 143.4, -4.75, .8, 1.6), ('earth', 171.9, -4.9, 1.6, .7), ('earth', 177, -4.9, 1.7, .7))]
soil = [[x, z, turn, a, b, tone] for tone, x, z, turn, a, b in soil]

# ---------------------------------------------------------------- blocks of pale granite across the walk, at both sides of the crossing
for s, t in ((109.05, -8.7), (109.05, -12.1), (109.05, -17), (149.85, -8.8), (150.2, -12.4)):
    things.append(put('block', s, t, AHEAD))
for s, t in ((109.05, -14.1), (109.05, -15.2), (149.65, -14.2), (149.7, -16.6), (150.55, -16.5)):
    things.append(put('cube', s, t))
things.append(put('longblock', 193.2, -6.85))

# ---------------------------------------------------------------- iron, signals, signs
for s, t in ((113.2, -19.5), (146.9, -5.8), (191.65, -6.4), (209, -6.4), (211.4, -21.95), (210.05, -21.95), (208.65, -21.95)):
    things.append(put('bollard', s, t))
for s, t, way in ((116.05, -2.7, -AHEAD), (148.9, -3.2, SOUTH), (119.3, -18.3, AHEAD), (145.9, -20.6, AHEAD)):
    things.append(put('lights', s, t, way))
things.append(put('arrow', 40.7, -3.05, SOUTH))
things.append(put('fountain', 38.65, -3.75))
things.append(put('chest', 118.45, -6.9, SOUTH))
things.append(put('rack', 133.25, -20, AHEAD))

# ---------------------------------------------------------------- kiosks and the like: `at` is the middle of the body
stands = [put('roslena', 31.255, -5.425), put('flowers', 96.9, -19.1), put('green', 209.95, -20.1), put('tourism', 140.2, -5),
          put('jungle', 138.35, -20.1), put('vent', 198.03, -5.65), put('painted', 200.92, -5.15), put('cabinet', 119.05, -18.8), put('ways', 118.98, -21.55, NORTH)]
# Panels on two posts, their pictures to the walk: what they show, their back, the colour of the posts
for s, t, way, face, back, posts in ((29.8, -18.45, SOUTH, 'concert', 'esp', 'grey'), (32.4, -18.45, SOUTH, 'palmera', 'orko', 'grey'),
                                     (151.1, -18.6, SOUTH, 'cinema', 'pale', 'red'), (164.3, -18.6, SOUTH, 'estiu', 'musk', 'red'),
                                     (173.2, -18.55, SOUTH, 'covers', 'sir', 'dark'), (150.55, -6.4, NORTH, 'mart', 'plain', 'red'),
                                     (163.5, -6.6, NORTH, 'teta', 'etcs', 'red'), (183.3, -6.6, NORTH, 'kesse', 'plain', 'red')):
    stands.append(put('panel', s, t, way, face, back, posts, int(way == NORTH)))
stands.append(put('pole', 185.15, -6.65))
# Lit cases across the walk: the side towards +s, the side towards -s
for s, t, ahead, behind in ((22.46, -20.4, 'mcdonalds', 'fashion'), (116.4, -4.7, 'night', 'reus'), (189.25, -20.2, 'reus', 'tea'), (194.65, -4.7, 'beach', 'fair')):
    stands.append(put('case', s, t, AHEAD, ahead, behind))
stands.append(put('totem', 149.15, -20, AHEAD))

# ================================================================ s 215 to the Balco
for s in (216.7, 220.5, 224.9, 234.5, 238.2, 241.9, 252.4, 256.3, 263, 269.7, 325, 332.2, 339.5, 348.6, 356.2, 365.7, 372, 382.1, 390, 394.2, 403.8):
    things.append(put('seat', s, -18.1, SOUTH))
for s, t in ((216.6, -7.2), (221.1, -7.2), (225.9, -7.2), (252.4, -7.2), (256.2, -7.2), (270.1, -7.2), (278, -7.2), (339.3, -7.2), (349, -7.2), (364.2, -7.2), (372.8, -7.2), (402.4, -7.2), (423, -5.9), (429.3, -5.9), (439, -6), (448.7, -5.9)):
    things.append(put('seat', s, t, NORTH))
for s, t in ((274.6, -18.2), (344, -18.2), (411.5, -17.7), (274.5, -7.1), (344.4, -7.1), (376, -7.1), (410.8, -7.1),
             (223.3, -29.6), (312.3, -29.4), (340.3, -29.2), (380, -29.3), (223.3, 5), (252.7, 5), (313, 5.1), (340.8, 5.2), (347, 5.1)):
    things.append(put('slab', s, t))
for s, t in ((227.4, -18.2), (248.2, -18.2), (266.7, -18.2), (288.3, -17.5), (328, -18.3), (351.5, -18.2), (373.5, -18.2), (401.9, -17.9), (397.1, -29.6),
             (248.2, -7.1), (266.5, -7.1), (288, -6.6), (303.6, -8.3), (351.3, -7.1), (382.4, -7.2), (401.5, -6.9)):
    things.append(put('litter', s, t))
for s, t in ((283.75, -8.8), (283.45, -15.5), (304.9, -18), (306.3, -15), (306.3, -11.8), (304.9, -9.3), (324.6, -16.3), (323.4, -10.1), (477, -11.9), (478.2, -8.3), (477, -5.9)):
    things.append(put('block', s, t, AHEAD))
for s, t, way in ((232.6, -5.9, SOUTH), (237.6, -5.9, SOUTH), (325.6, -6.4, SOUTH), (379.7, -6.4, SOUTH)):
    things.append(put('block', s, t, way))
for s, t in ((283.6, -10.8), (283.6, -12), (283.4, -14), (234.75, -5.9), (424.9, -18.2), (426.5, -18.2)):
    things.append(put('cube', s, t))
for s, t in ((229.16, -18.06), (247.5, -18.06), (265.35, -18.04), (282.88, -18.2), (302.99, -17.96), (318.85, -17.94), (335.71, -17.91), (352.63, -17.98), (369.49, -17.92), (384.75, -17.92),
             (229.25, -6.24), (247.3, -6.25), (265.05, -6.18), (282.42, -6.17), (303.04, -6.51), (318.6, -7.4), (335.7, -6.13), (352.56, -6.09), (369.46, -6.07), (384.82, -6.28)):
    things.append(put('lamp2', s, t))
for s, t in ((229.25, -28.58), (247.49, -28.54), (265.23, -28.6), (282.92, -28.52), (302.99, -28.64), (318.44, -28.69), (335.51, -28.54), (352.55, -28.45), (369.42, -28.47), (384.9, -28.6),
             (229.04, 4.35), (247.49, 4.4), (265.16, 4.37), (279.4, 4.2), (289.79, 4.59), (302.9, 4.2), (319.29, 4.04), (335.74, 4.46), (352.6, 4.2), (369.51, 4.49), (384.59, 4.27)):
    things.append(put('lamp1', s, t))
for s, t, way in ((241, -27.3, NORTH), (335.3, -27.3, NORTH), (402, -26.9, NORTH), (245.4, 2.6, SOUTH), (425.7, 2.6, SOUTH)):
    things.append(put('recycling', s, t, way))
for s, t in ((397.2, -.9), (397.2, .7), (397.4, 2.6), (397.2, -26.2), (396.8, -24.9), (396.3, -23.4)):
    things.append(put('flex', s, t))
for s, t in ((395.7, 6), (395.1, -30.3), (314.2, -21.6), (318.2, -21.6)):
    things.append(put('bollard', s, t))
things.append(put('fountain', 386.4, -3.75))

stands += [put('green', 262.1, -4.95, SOUTH, 'orko', 'doors', 'tags', 'bubbles', 1), put('lottery', 280.8, -19.95), put('lift', 316.25, -20.25), put('lift', 467, -2.75),
           put('ramp', 313.95, -4.8), put('stair', 326.55, -20.22, SOUTH), put('stair', 380.45, -20.08, NORTH), put('stair', 462.55, -3.85, NORTH),
           put('drum', 360.9, -20.4), put('stele', 216.1, -6.25), put('statue', 240.7, -6.95, NORTH), put('cross', 440, -3.5)]
for s, t, way, face, back, posts in ((231.3, -18.4, SOUTH, 'neres', 'etcs', 'red'), (245, -18.4, SOUTH, 'castells', 'plain', 'grey'), (249.2, -6.5, NORTH, 'lifeblue', 'plain', 'red')):
    stands.append(put('panel', s, t, way, face, back, posts, 0))
for s, t, ahead, behind in ((284.1, -20.1, 'carrefour', 'tea'), (286.5, -4.4, 'tea', 'fair'), (383.7, -19.6, 'flurry', 'jazz'), (382.3, -5.2, 'reus', 'kfc')):
    stands.append(put('case', s, t, AHEAD, ahead, behind))
stands.append(put('post', 314.1, -28.9, SOUTH, 'sign_p', 2.55, .62, .62))
stands.append(put('post', 323.8, -28.9, SOUTH, 'sign_p', 2.45, .62, .62))
stands.append(put('post', 303.3, -2.4, -AHEAD, 'sign_p', 3.1, .85, .85))
stands.append(put('post', 401.5, 3.95, -AHEAD, 'sign_closed', 2.6, .62, .62))

# ---------------------------------------------------------------- signs hung on the lamps of both pavements, from s -7: what, middle over the pavement, width, height
# Parking faces the road; what is said to drivers faces them, who come from +s in the north road and from -s in the south one.
P, MOTOS, OWN, LEFT, BOTH = [(f'sign_p{w}', .62, .62) for w in ('', '_motos', '_privada', '_left', '_both')]
TAXI, WALK, HOTEL = ('sign_taxi', .72, .66), ('sign_walk', .6, .6), ('sign_hotel', .58, .84)
for s, t, way, *hung in ((10.26, -28.76, SOUTH, (LEFT, 2.85)), (27.88, -28.79, AHEAD, (WALK, 2.7)), (45.99, -28.71, SOUTH, (TAXI, 2.65)), (76.31, -28.72, SOUTH, (TAXI, 2.65)), (92.67, -28.65, SOUTH, (P, 3.05), (P, 2.35)),
                         (143.74, -28.67, SOUTH, (LEFT, 2.8)), (162.16, -28.65, SOUTH, (P, 2.75)), (179.9, -28.68, AHEAD, (P, 2.65)), (196.12, -28.64, AHEAD, (WALK, 2.6)), (212.15, -28.52, SOUTH, (MOTOS, 3.05), (OWN, 2.38)),
                         (265.23, -28.6, SOUTH, (BOTH, 2.6)), (282.92, -28.52, SOUTH, (('sign_nopark', .6, .6), 2.8)), (302.99, -28.64, SOUTH, (P, 2.55)), (318.44, -28.69, AHEAD, (WALK, 2.95)), (369.42, -28.47, SOUTH, (P, 2.6)), (384.9, -28.6, SOUTH, (P, 2.95)),
                         (28.95, 4.2, -AHEAD, (('sign_noright', .62, .62), 2.7)), (108.58, 4.18, -AHEAD - .6, (('sign_noleft', .62, .62), 2.35)), (133.68, 4.63, NORTH, (('sign_tow', .62, .86), 2.95), (('sign_motos', .62, .56), 2.22)),
                         (179.99, 4.12, NORTH, (P, 2.95)), (179.99, 4.12, -AHEAD, (WALK, 2.3)), (211.96, 4.28, NORTH, (P, 2.75)), (229.04, 4.35, -AHEAD, (WALK, 2.6)), (279.4, 4.2, -AHEAD, (WALK, 3)), (279.4, 4.2, NORTH, (MOTOS, 2.42)),
                         (302.9, 4.2, -AHEAD, (('sign_closed', .6, .6), 2.8)), (352.6, 4.2, NORTH, (OWN, 3), (HOTEL, 2.24)), (369.51, 4.49, NORTH, (OWN, 3), (HOTEL, 2.24))):
    for (what, w, h), y in hung:
        stands.append(put('hung', s, t, way, what, y, w, h))

more = [('agapanthus', 334.8, -20.5, 1.1, .9), ('agapanthus', 335.5, -20.9, 1, .9), ('green', 336.2, -20.3, .5, 1.1), ('strap', 336, -21, 1, .8),
        ('fern', 354.2, -20.4, .9, .8), ('strap', 355, -20.7, 1, .8), ('low', 355.7, -20.3, .8, .7), ('flax', 389.4, -20.5, .6, .55), ('strap', 390.4, -20.8, 1.1, .9),
        ('low', 338.8, -4.6, 1, .9), ('low', 340, -4.4, 1, .8), ('strap', 352.4, -4.7, 1.1, .9), ('grass', 354.3, -4.8, 1.2, 1), ('flax', 371.6, -4.9, .85, .85), ('low', 373.2, -4.6, .9, .7),
        ('flax', 408.8, -20.4, .8, .7), ('grass', 411.8, -4.8, 1.2, .9), ('low', 412.7, -4.6, 1, .9)]
for s0, t0 in ((287.2, -21.6), (287.1, -5.85)):       # the two boxes before the crossing, grown over
    more += [(('low', 'low', 'hedge')[(i + j) % 3], s0 + .45 + i * .72, t0 + .4 + j * .85, 1.05 if (i + j) % 3 < 2 else .6, .9 if (i + j) % 3 < 2 else .42) for i in range(4) for j in range(4)]
for n, (kind, s, t, wide, tall) in enumerate(more):
    plants.append(put(kind, s, t, n * 1.3, wide, tall))
for s0, s1 in ((219.9, 223), (225.5, 228.7), (267.4, 269.9)):
    for k in range(9):
        plants.append(put('strelitzia', s0 + (s1 - s0) * k / 8, -20 + (.32, -.3, .1, -.12)[k % 4], k * 1.7, .95 + .1 * (k % 3), .85 + .1 * (k % 2)))
for tone, s, t, a, b in (('mulch', 221.5, -20, 1.9, .7), ('mulch', 227.1, -20, 1.9, .7), ('mulch', 268.7, -20, 1.7, .7), ('mulch', 288.75, -20.2, 1.6, 1.5), ('mulch', 288.6, -4.45, 1.6, 1.45), ('earth', 335.6, -20.6, 1.4, .7),
                         ('earth', 355, -20.5, 1.4, .7), ('earth', 218, -4.1, 1.3, .8), ('earth', 343.3, -3.9, 1.2, .7)):
    x, z = xz(s, t)
    soil.append([x, z, -round(ANGLE, 4), a, b, tone])

# ---------------------------------------------------------------- west of the round place: the two cabins that the plan had as houses.
# Sizes from two panoramas each (0.1 m); not seen: the north side of the vouchers' kiosk and the south side of the car park's, drawn as the opposite ones.
stands += [put('bons', -232.25, -5.2), put('telpark', -313.73, -19.55)]

if __name__ == '__main__':
    json.dump({'things': things, 'stands': stands, 'plants': plants, 'soil': soil}, open('public/city/promenade.json', 'w'), separators=(',', ':'))
    print('things', len(things), 'stands', len(stands), 'plants', len(plants))
