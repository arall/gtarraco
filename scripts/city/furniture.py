"""Street furniture from OpenStreetMap, each piece turned to the street beside it; lamps are added where the map has none."""
import glob
import json
import math
import xml.etree.ElementTree as ET

import numpy as np
from PIL import Image
from scipy.spatial import cKDTree

import sys
sys.path.insert(0, 'scripts/panos')
import views

world = views.World(plain=True)
Image.MAX_IMAGE_PIXELS = None
mask = np.asarray(Image.open('public/city/ground.webp').resize((2500, 1900)))
KIND = {('highway', 'street_lamp'): 'lamp', ('highway', 'bus_stop'): 'stop', ('highway', 'traffic_signals'): 'signal', ('amenity', 'bench'): 'bench',
        ('amenity', 'waste_basket'): 'bin', ('amenity', 'recycling'): 'recycling', ('barrier', 'bollard'): 'bollard', ('amenity', 'drinking_water'): 'tap',
        ('amenity', 'bicycle_parking'): 'rack', ('amenity', 'post_box'): 'post', ('vending', 'parking_tickets'): 'meter'}

lines = [(r['p'], r['w']) for r in world.city['roads'] if r['k'] not in ('motorway', 'motorway_link')]
samples, dirs = [], []
for p, w in lines:
    for a, b in zip(p, p[1:]):
        l = math.hypot(b[0] - a[0], b[1] - a[1])
        for i in range(max(1, int(l / 2))):
            f = (i + 0.5) / max(1, int(l / 2))
            samples.append((a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f))
            dirs.append(((b[0] - a[0]) / (l or 1), (b[1] - a[1]) / (l or 1), w))
near = cKDTree(samples)


def class_at(x, z):
    r, c = int(z + 950), int(x + 1250)
    return mask[r, c] if 0 <= r < 1900 and 0 <= c < 2500 else (0, 0, 0)


def built(x, z):
    r, c = int((z + 950) / views.CELL), int((x + 1250) / views.CELL)
    return world.roof[max(r - 1, 0):r + 2, max(c - 1, 0):c + 2].max() > -50


def turn(x, z):
    """Angle about the vertical that makes a thing face the street."""
    _, i = near.query((x, z))
    s = samples[i]
    return round(math.atan2(s[0] - x, s[1] - z), 3)


def clear(x, z):
    """Off the carriageway, if it was drawn a little into it."""
    if class_at(x, z)[0] < 128:
        return x, z
    _, i = near.query((x, z))
    (dx, dz, w), s = dirs[i], samples[i]
    side = 1 if (x - s[0]) * -dz + (z - s[1]) * dx >= 0 else -1
    return s[0] - dz * side * (w / 2 + 0.7), s[1] + dx * side * (w / 2 + 0.7)


out, seen, terraces = [], set(), []
for path in sorted(glob.glob('data/map*.osm')):
    for n in ET.parse(path).getroot().iter('node'):
        if n.get('id') in seen:
            continue
        seen.add(n.get('id'))
        t = {k.get('k'): k.get('v') for k in n.findall('tag')}
        kind = next((v for (k, q), v in KIND.items() if t.get(k) == q), None)
        food = t.get('amenity') in ('bar', 'cafe', 'pub', 'restaurant', 'ice_cream')
        if not kind and not food:
            continue
        x, z = (float(v) for v in views.utm(float(n.get('lat')), float(n.get('lon'))))
        if not (-1230 < x < 1230 and -930 < z < 930):
            continue
        if food:
            if t.get('outdoor_seating') != 'no':
                terraces.append((x, z, t.get('outdoor_seating') == 'yes'))
            continue
        x, z = clear(x, z)
        if not built(x, z) and class_at(x, z)[0] < 128:
            # The panoramas show a bare pole where the map does not speak of a shelter; at (-133, -416) the map is wrong.
            pole = kind == 'stop' and t.get('shelter') != 'yes' and math.hypot(x + 133, z + 416) > 5
            out.append([kind, round(x, 2), round(z, 2), turn(x, z)] + ['pole'] * pole)

lamps = [(o[1], o[2]) for o in out if o[0] == 'lamp']
mapped = len(lamps)
for p, w in lines:
    walked, side = 12.0, 1
    for a, b in zip(p, p[1:]):
        l = math.hypot(b[0] - a[0], b[1] - a[1])
        while walked < l:
            f = walked / l
            for s in (side, -side):
                x = a[0] + (b[0] - a[0]) * f - (b[1] - a[1]) / l * s * (w / 2 + 0.65)
                z = a[1] + (b[1] - a[1]) * f + (b[0] - a[0]) / l * s * (w / 2 + 0.65)
                if class_at(x, z)[1] > 127 and not built(x, z) and all(math.hypot(q[0] - x, q[1] - z) > 21 for q in lamps):
                    lamps.append((x, z))
                    out.append(['lamp', round(x, 2), round(z, 2), turn(x, z)])
                    break
            side = -side
            walked += 26
        walked -= l

# Ixart by UGT: estimated from two panoramas, 45 cm inside the pavement.
for piece in out:
    if piece[:3] == ['lamp', -294.46, -64.87]:
        piece[1:3] = [-297.61, -61.76]

# Terraces: tables before bars that stand on a pavement or square wide enough.
taken = []
for x, z, sure in terraces:
    best = None
    for k in range(16):
        a = k / 16 * 2 * math.pi
        for far in (3.5, 5, 6.5, 8, 10):
            q = (x + math.cos(a) * far, z + math.sin(a) * far)
            spots = [(q[0] + math.cos(a + math.pi / 2) * s + math.cos(a) * d, q[1] + math.sin(a + math.pi / 2) * s + math.sin(a) * d) for s in (-3.4, -1.7, 0, 1.7, 3.4) for d in (-1.1, 0, 1.4)]
            if all(class_at(*s)[1] > 127 and class_at(*s)[0] < 60 and not built(*s) for s in spots) and all(math.hypot(q[0] - t[0], q[1] - t[1]) > 8 for t in taken):
                if best is None or far < best[0]:
                    best = (far, q, a)
    if best and (sure or best[0] <= 8):
        taken.append(best[1])
        (qx, qz), a = best[1], best[2]
        for s in (-2.6, 0, 2.6):
            out.append(['table', round(qx + math.cos(a + math.pi / 2) * s, 2), round(qz + math.sin(a + math.pi / 2) * s, 2), round(-a, 3)])
json.dump(out, open('public/city/furniture.json', 'w'), separators=(',', ':'))
print('furniture', len(out), 'lamps mapped', mapped, 'added', len(lamps) - mapped, 'terraces', len(taken))
