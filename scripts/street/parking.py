"""Where cars stand parked along the streets: writes public/cars/parking.json, a list of [x, z, yaw] in the frame of the game. Then run scripts/street/parking_fit.mjs.

python3 scripts/street/parking.py [folder with map*.osm, else data]

Only streets whose parking is written down in OpenStreetMap (ODbL) get any: `parking:left/right/both`, or the older `parking:lane:*`.
Measured there: the street, the side, parallel or diagonal. GUESSED: the distance from the kerb (0.25 m), the length of a place, and that
no place lies within 7 m of a junction or 5 m of a crossing. Where no kerb is found the edge of the carriageway is taken.
"""
import glob
import json
import math
import sys
import xml.etree.ElementTree as ET

import numpy as np

sys.path.insert(0, 'scripts/street')
folder = sys.argv[1] if len(sys.argv) > 1 else 'data'
source = open('scripts/city/build_city.py').read()   # its projection, without running the rest
space = {'np': np, 'E0': 353450.0, 'N0': 4553150.0}
exec(source[source.index('def utm('):source.index('def inverse_utm(')], space)

nodes, ways = {}, {}
for f in sorted(glob.glob(f'{folder}/map*.osm')):
    for e in ET.parse(f).getroot():
        if e.tag == 'node':
            nodes[e.get('id')] = (float(e.get('lat')), float(e.get('lon')))
        elif e.tag == 'way':
            t = {k.get('k'): k.get('v') for k in e.findall('tag')}
            if 'highway' in t:
                ways[e.get('id')] = ([n.get('ref') for n in e.findall('nd')], t)
place = lambda ref: (lambda e, n: (float(e) - 353450.0, 4553150.0 - float(n)))(*space['utm'](*nodes[ref]))
DRIVEN = {'primary', 'secondary', 'tertiary', 'residential', 'living_street', 'service', 'unclassified'}
met = {}
for refs, t in ways.values():
    if t['highway'] in DRIVEN:
        for i, ref in enumerate(refs):
            met[ref] = met.get(ref, 0) + (1 if i in (0, len(refs) - 1) else 2)
street = json.load(open('public/city/street.json'))
kerbs = [(a[0], a[1], b[0], b[1]) for k in street['kerbs'] for a, b in zip(k, k[1:])]

NO = {'no', 'no_parking', 'no_stopping', 'fire_lane', 'separate', 'half_on_kerb'}
def parking(t, side):
    for s in (side, 'both'):
        v = t.get(f'parking:{s}') or t.get(f'parking:lane:{s}')
        if v and v not in NO:
            way = t.get(f'parking:{s}:orientation') or t.get('parking:both:orientation') or v
            return way if way in ('parallel', 'diagonal', 'perpendicular') else 'parallel'

def edge(x, z, nx, nz):
    """Metres to the first kerb on that side."""
    best = None
    for ax, az, bx, bz in kerbs:
        if min(ax, bx) > x + 9 or max(ax, bx) < x - 9 or min(az, bz) > z + 9 or max(az, bz) < z - 9:
            continue
        sx, sz = bx - ax, bz - az
        den = nx * sz - nz * sx
        if abs(den) < 1e-9:
            continue
        d = ((ax - x) * sz - (az - z) * sx) / den
        u = ((ax - x) * nz - (az - z) * nx) / den
        if 1.5 < d < 9 and 0 <= u <= 1 and (best is None or d < best):
            best = d
    return best

spots, used = [], 0
for refs, t in ways.values():
    if t['highway'] not in DRIVEN or not all(r in nodes for r in refs):
        continue
    pts = [place(r) for r in refs]
    for side, q in (('left', -1), ('right', 1)):
        how = parking(t, side)
        if not how:
            continue
        used += 1
        long, turn, half = {'parallel': (5.4, 0, 0.92), 'diagonal': (3.1, math.pi / 4, 1.9), 'perpendicular': (2.6, math.pi / 2, 2.15)}[how]
        along, next_at = 0, long / 2
        for i in range(len(pts) - 1):
            (ax, az), (bx, bz) = pts[i], pts[i + 1]
            l = math.hypot(bx - ax, bz - az) or 1e-6
            dx, dz = (bx - ax) / l, (bz - az) / l
            while next_at <= along + l:
                s = next_at - along
                next_at += long
                x, z = ax + dx * s, az + dz * s
                if any(met[r] > 2 or (r in (refs[0], refs[-1]) and met[r] > 1) for r in refs if math.hypot(place(r)[0] - x, place(r)[1] - z) < 7):
                    continue
                if any(math.hypot(c[0] - x, c[1] - z) < 5 + c[4] / 2 for c in street['crossings']):
                    continue
                nx, nz = -dz * q, dx * q          # to the right of the way when q = 1
                d = edge(x, z, nx, nz)
                off = (d - 0.25 if d else (4.2 if t.get('oneway') == 'yes' else 6.5) / 2 + 2 * half) - half
                back = q < 0 and t.get('oneway') != 'yes'   # cars look the way they drive
                yaw = math.atan2(-dx, -dz) + (math.pi if back else 0) - turn * (1 if back or q > 0 else -1)
                px, pz = x + nx * off, z + nz * off
                if all(math.hypot(px - a, pz - b) > (4.6 if how == 'parallel' else 2.4) for a, b, _ in spots):
                    spots.append((round(px, 2), round(pz, 2), round(yaw % (2 * math.pi), 3)))
            along += l
spots = [s for s in spots if -1250 < s[0] < 1250 and -950 < s[1] < 950]
# Seen otherwise in the panoramas: strips [from, to, half width] where the map has parking and the street has none (Carrer Unio: posts along the west kerb, Rambla to Reding, and the bus stop before Cardenal Cervantes).
BARE = [((-170, 113), (-243.5, 221.4), 1.5), ((-275.2, 260.2), (-279.4, 267.2), 2),
        ((-91.9, -406.3), (-89.7, -408.8), 1.2),  # Poblet garage, sp_0861
        ((-283.4, -281), (-279.65, -275.94), 1.2),  # Wooden garage on López Peláez, sp_1166
        ((-274.38, -269.70), (-255.32, -244.00), 1.5)]  # Hospital emergency access on López Peláez
def by(s, a, b):
    l = math.hypot(b[0] - a[0], b[1] - a[1])
    t = min(max(((s[0] - a[0]) * (b[0] - a[0]) + (s[1] - a[1]) * (b[1] - a[1])) / l ** 2, 0), 1)
    return math.hypot(s[0] - a[0] - t * (b[0] - a[0]), s[1] - a[1] - t * (b[1] - a[1]))
spots = [s for s in spots if not any(by(s, a, b) < w for a, b, w in BARE)]
# nor where containers stand on the road (half of the longest row, 4.1 m, and half a car, less what the turn hides)
rows = [t for f in glob.glob('public/city/**/*.json', recursive=True) for t in (lambda d: d.get('things') or [] if isinstance(d, dict) else [])(json.load(open(f))) if isinstance(t, list) and str(t[0]).startswith(('recycling', 'clothes'))]
def stands(s):
    for t in rows:
        half = .6 if t[0] == 'clothes' else 4.1
        ux, uz = math.cos(t[3]), -math.sin(t[3])
        if by(s, (t[1] - ux * (half + 2), t[2] - uz * (half + 2)), (t[1] + ux * (half + 2), t[2] + uz * (half + 2))) < 1.3:
            return True
spots = [s for s in spots if not stands(s)]
json.dump(spots, open('public/cars/parking.json', 'w'), separators=(',', ':'))
print(f'{len(spots)} places on {used} sides of streets')
for name, x, z in (('Rambla Nova', -204, 56), ('Font', 88, -58), ('Balco', 146, 288), ('Castellers', -515, -151)):
    near = sorted((math.hypot(a - x, b - z), a, b) for a, b, _ in spots)
    print(name, sum(d < 150 for d, *_ in near), 'within 150 m, nearest', [round(v) for v in near[0]])
