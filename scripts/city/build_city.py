"""Turns the raw downloads in data/ into the files the game loads from public/city/.

Local frame: metres, x = east, z = south, origin at UTM 31N (E0, N0).
"""
import glob
import json
import math
import os
import xml.etree.ElementTree as ET

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

Image.MAX_IMAGE_PIXELS = None
W0, S0, E1, N1 = 352200.0, 4552200.0, 354700.0, 4554100.0
E0, N0 = 353450.0, 4553150.0
WIDTH, DEPTH = E1 - W0, N1 - S0
OUT = 'public/city'
os.makedirs(OUT, exist_ok=True)


def utm(lat, lon):
    a, f, k0 = 6378137.0, 1 / 298.257223563, 0.9996
    e2 = f * (2 - f)
    ep2 = e2 / (1 - e2)
    p = np.radians(lat)
    A = np.radians(np.asarray(lon) - 3.0) * np.cos(p)
    n = a / np.sqrt(1 - e2 * np.sin(p) ** 2)
    t, c = np.tan(p) ** 2, ep2 * np.cos(p) ** 2
    m = a * ((1 - e2 / 4 - 3 * e2**2 / 64 - 5 * e2**3 / 256) * p
             - (3 * e2 / 8 + 3 * e2**2 / 32 + 45 * e2**3 / 1024) * np.sin(2 * p)
             + (15 * e2**2 / 256 + 45 * e2**3 / 1024) * np.sin(4 * p)
             - (35 * e2**3 / 3072) * np.sin(6 * p))
    east = k0 * n * (A + (1 - t + c) * A**3 / 6 + (5 - 18 * t + t**2 + 72 * c - 58 * ep2) * A**5 / 120) + 500000
    north = k0 * (m + n * np.tan(p) * (A**2 / 2 + (5 - t + 9 * c + 4 * c**2) * A**4 / 24
                                       + (61 - 58 * t + t**2 + 600 * c - 330 * ep2) * A**6 / 720))
    return east, north


def inverse_utm(east, north):
    """Newton steps from a flat guess; plenty for resampling a height grid."""
    lat = 41.117 + (north - 4553300) / 111050.0
    lon = 1.25 + (east - 353150) / 83900.0
    for _ in range(4):
        e, n = utm(lat, lon)
        lat = lat + (north - n) / 111050.0
        lon = lon + (east - e) / 83900.0
    return lat, lon


def read_asc(path):
    raw = open(path, 'rb').read()
    raw = raw[raw.index(b'ncols'):]
    head, rest = {}, raw
    while True:
        line, tail = rest.split(b'\n', 1)
        parts = line.split()
        if len(parts) == 2 and parts[0][:1].isalpha():
            head[parts[0].decode().lower()] = float(parts[1])
            rest = tail
        else:
            break
    w, h = int(head['ncols']), int(head['nrows'])
    grid = np.array(rest.split(b'--wcs')[0].split()[:w * h], float).reshape(h, w)
    if 'cellsize' in head:
        dx = dy = head['cellsize']
    else:
        dx, dy = head['dx'], head['dy']
    grid[grid < -50] = 0
    return grid, head['xllcorner'], head['yllcorner'], dx, dy


def sample_asc(asc, east, north):
    grid, x0, y0, dx, dy = asc
    lat, lon = inverse_utm(east, north)
    col = (lon - x0) / dx - 0.5
    row = grid.shape[0] - (lat - y0) / dy - 0.5
    return ndi.map_coordinates(grid, [row, col], order=1, mode='nearest')


# ---------------------------------------------------------------- terrain
STEP = 4.0
nx, nz = int(WIDTH / STEP) + 1, int(DEPTH / STEP) + 1
gx, gz = np.meshgrid(np.arange(nx) * STEP, np.arange(nz) * STEP)
near = read_asc('data/dem.asc')
ground = sample_asc(near, W0 + gx, N1 - gz)
sea = ndi.binary_opening(ground < 0.25, iterations=2)
labels, _ = ndi.label(sea)
sea = labels == labels[-2, nx // 2 + 150]
ground = ndi.gaussian_filter(ground, 0.7)
shore = ndi.distance_transform_edt(sea) * STEP
ground = np.where(sea, -0.12 * shore - 0.2, np.maximum(ground, 0.35))


def local(lat, lon):
    e, n = utm(np.asarray(lat, float), np.asarray(lon, float))
    return e - E0, N0 - n


def to_px(pts, scale):
    return [((x + E0 - W0) * scale, (z + N1 - N0) * scale) for x, z in pts]


def height(x, z):
    return ndi.map_coordinates(ground, [(np.asarray(z) + N1 - N0) / STEP, (np.asarray(x) + E0 - W0) / STEP],
                               order=1, mode='nearest')


# ---------------------------------------------------------------- OSM
nodes, ways, rels = {}, {}, {}
for path in sorted(glob.glob('data/map*.osm')):
    for el in ET.parse(path).getroot():
        tags = {t.get('k'): t.get('v') for t in el.findall('tag')}
        if el.tag == 'node':
            nodes[el.get('id')] = (float(el.get('lat')), float(el.get('lon')), tags)
        elif el.tag == 'way':
            ways[el.get('id')] = ([n.get('ref') for n in el.findall('nd')], tags)
        elif el.tag == 'relation':
            rels[el.get('id')] = ([(m.get('type'), m.get('ref'), m.get('role')) for m in el.findall('member')], tags)

ids = list(nodes)
xs, zs = local([nodes[i][0] for i in ids], [nodes[i][1] for i in ids])
pos = {i: (float(x), float(z)) for i, x, z in zip(ids, xs, zs)}


def line(refs):
    return [pos[r] for r in refs if r in pos]


def stitch(members):
    segs = [list(ways[r][0]) for r in members if r in ways]
    rings = []
    while segs:
        ring = segs.pop()
        while ring[0] != ring[-1]:
            for i, s in enumerate(segs):
                if s[0] == ring[-1]:
                    ring += s[1:]
                elif s[-1] == ring[-1]:
                    ring += s[::-1][1:]
                else:
                    continue
                segs.pop(i)
                break
            else:
                break
        if ring[0] == ring[-1] and len(ring) > 3:
            rings.append(line(ring[:-1]))
    return rings


def area(r):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(r, r[1:] + r[:1])) / 2


def inside(p, ring):
    hit = False
    for (x1, z1), (x2, z2) in zip(ring, ring[1:] + ring[:1]):
        if (z1 > p[1]) != (z2 > p[1]) and p[0] < (x2 - x1) * (p[1] - z1) / (z2 - z1) + x1:
            hit = not hit
    return hit


def polygons(test):
    """(id, tags, outer, holes) for closed ways and multipolygons whose tags pass."""
    for i, (refs, tags) in ways.items():
        if test(tags) and len(refs) > 3 and refs[0] == refs[-1]:
            ring = line(refs[:-1])
            if len(ring) > 2:
                yield i, tags, ring, []
    for i, (members, tags) in rels.items():
        if test(tags) and tags.get('type') == 'multipolygon':
            outer = stitch([r for t, r, role in members if t == 'way' and role != 'inner'])
            inner = stitch([r for t, r, role in members if t == 'way' and role == 'inner'])
            for ring in outer:
                yield 'r' + i, tags, ring, [h for h in inner if inside(h[0], ring)]


def in_world(ring, pad=2):
    return all(W0 - E0 + pad < x < E1 - E0 - pad and N0 - N1 + pad < z < N0 - S0 - pad for x, z in ring)


# ---------------------------------------------------------------- ground classes
SCALE = 6144 / WIDTH
size = (6144, round(DEPTH * SCALE))
ROAD = {'motorway': 11, 'motorway_link': 6, 'trunk': 11, 'primary': 10, 'primary_link': 6, 'secondary': 9,
        'secondary_link': 6, 'tertiary': 7.5, 'residential': 6, 'unclassified': 6, 'service': 4, 'living_street': 5}
PAVED = {'pedestrian': 6, 'footway': 2.6, 'steps': 3, 'path': 1.8, 'cycleway': 2.4, 'track': 3}
road, paved, green = (Image.new('L', size) for _ in range(3))
d_road, d_paved, d_green = map(ImageDraw.Draw, (road, paved, green))


def stroke(draw, pts, width):
    p = to_px(pts, SCALE)
    w = width * SCALE
    draw.line(p, fill=255, width=max(1, round(w)), joint='curve')
    for x, y in (p[0], p[-1]):
        draw.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=255)


def fill(draw, outer, holes, value=255):
    draw.polygon(to_px(outer, SCALE), fill=value)
    for h in holes:
        draw.polygon(to_px(h, SCALE), fill=0)


GREEN = {'grass', 'flowerbed', 'village_green', 'garden', 'heath', 'scrub'}
for _, t, outer, holes in polygons(lambda t: t.get('landuse') in GREEN or t.get('leisure') in GREEN
                                   or t.get('natural') in GREEN):
    fill(d_green, outer, holes)

roads, streets = [], []
for i, (refs, t) in ways.items():
    kind = t.get('highway')
    if not kind or t.get('tunnel') in ('yes', 'building_passage') or t.get('indoor') == 'yes':
        continue
    pts = line(refs)
    if len(pts) < 2:
        continue
    if t.get('area') == 'yes' and refs[0] == refs[-1]:
        fill(d_paved, pts, [])
        continue
    if kind in ROAD:
        width = ROAD[kind]
        lanes = t.get('lanes', '')
        if t.get('oneway') == 'yes' and kind in ('residential', 'living_street', 'tertiary', 'secondary', 'primary'):
            width = 4.2 if kind in ('residential', 'living_street') else 6.5
        if lanes.isdigit():
            width = max(width, int(lanes) * 3.2)
        try:
            width = float(t['width'])
        except (KeyError, ValueError):
            pass
        stroke(d_road, pts, width)
        roads.append({'k': kind, 'w': round(width, 1), 'o': int(t.get('oneway') == 'yes'),
                      'b': int(t.get('bridge') == 'yes'), 'p': pts})
    elif kind in PAVED:
        stroke(d_paved, pts, PAVED[kind])
    else:
        continue
    if t.get('name') and kind not in ('motorway', 'motorway_link'):
        streets.append({'n': t['name'], 'p': [[round(x, 1), round(z, 1)] for x, z in pts]})

R, P, G = (np.asarray(im) for im in (road, paved, green))
open_way = np.asarray(Image.fromarray(np.maximum(R, P)).resize((int(WIDTH), int(DEPTH)))) > 60
passages = [[[round(x, 2), round(z, 2)] for x, z in line(r)] for r, t in ways.values()
            if t.get('highway') and (t.get('tunnel') == 'building_passage' or t.get('covered') in ('yes', 'arcade'))]
to_road = ndi.distance_transform_edt(np.asarray(road.resize((1536, size[1] // 4))) < 128) * (WIDTH / 1536)
kerb = Image.fromarray(((to_road < 5.5) * 255).astype('uint8')).resize(size, Image.BILINEAR)
P = np.where(R > 127, 0, np.maximum(P, np.where(G > 127, 0, np.asarray(kerb))))

# ---------------------------------------------------------------- buildings
SKIP = {'roof', 'no', 'construction'}
found = [(i, t, o, h) for i, t, o, h in polygons(lambda t: 'building' in t and t['building'] not in SKIP)
         if in_world(o) and abs(area(o)) > 6]
grid = (int(WIDTH), int(DEPTH))
label = Image.new('I', grid)
draw = ImageDraw.Draw(label)
for k, (_, _, o, holes) in enumerate(found, 1):
    draw.polygon(to_px(o, 1), fill=k)
    for h in holes:
        draw.polygon(to_px(h, 1), fill=0)
label = np.asarray(label).astype(int)


def raster(path):
    return np.asarray(Image.open(path).convert('F').resize(grid, Image.BILINEAR))


tall = raster('data/mdsn_e025.bin')

# Pavement reaches the house fronts, and soft edges keep the kerbs straight when seen close.
house = Image.fromarray(((ndi.distance_transform_edt(label == 0) < 5) * 255).astype('uint8')).resize(size, Image.BILINEAR)
way = np.asarray(Image.fromarray(np.maximum(R, P).astype('uint8')).resize(grid)) > 60
reach = Image.fromarray(((ndi.distance_transform_edt(~way) < 7) * 255).astype('uint8')).resize(size, Image.BILINEAR)
apron = (np.asarray(house) > 127) & (np.asarray(reach) > 127) & (R < 128) & (G < 128)
P = np.where(apron, 255, P)
soft = [ndi.gaussian_filter(m.astype(np.float32), 1.3) for m in (R, P, np.where(P > 127, 0, G))]
Image.fromarray(np.dstack(soft).round().astype('uint8')).save(f'{OUT}/ground.webp', lossless=True, exact=True, quality=100, method=6)

measured = np.zeros(len(found))
objects = ndi.find_objects(label, max_label=len(found))
for k, box in enumerate(objects):
    if box:
        v = tall[box][label[box] == k + 1]
        v = v[v > 2]
        if len(v) > 3:
            measured[k] = np.percentile(v, 70)

road_1m = np.asarray(road.resize(grid)) > 100
walk_1m = np.asarray(Image.fromarray(P.astype('uint8')).resize(grid)) > 100
street_near = ndi.distance_transform_edt(~(road_1m | walk_1m)) < 4


def pixel(x, z):
    return (min(max(int(z + N1 - N0), 0), grid[1] - 1), min(max(int(x + E0 - W0), 0), grid[0] - 1))


tops, built = [], []
for k, (i, t, o, holes) in enumerate(found):
    h = measured[k]
    if h < 2.6:
        levels = t.get('building:levels', '')
        h = float(levels) * 3.1 + 1 if levels.replace('.', '').isdigit() and float(levels) > 0 else 6.0
    ring = np.array(o)
    ys = height(ring[:, 0], ring[:, 1])
    tops.append(float(np.median(ys) + h))
    built.append((float(ys.min()), float(np.median(ys))))

buildings = []
for k, (i, t, o, holes) in enumerate(found):
    if area(o) < 0:
        o = o[::-1]
    holes = [h if area(h) < 0 else h[::-1] for h in holes]
    flags = []
    for ring in [o] + holes:
        row = ''
        for (x1, z1), (x2, z2) in zip(ring, ring[1:] + ring[:1]):
            length = math.hypot(x2 - x1, z2 - z1) or 1
            nxo, nzo = (z2 - z1) / length, -(x2 - x1) / length
            votes = []
            for f in (0.25, 0.5, 0.75):
                mx, mz = x1 + (x2 - x1) * f, z1 + (z2 - z1) * f
                other = label[pixel(mx + nxo * 1.6, mz + nzo * 1.6)]
                if other and other != k + 1 and tops[other - 1] > built[k][1] + 3:
                    votes.append(0)
                else:
                    votes.append(2 if street_near[pixel(mx + nxo * 2.5, mz + nzo * 2.5)] else 1)
            row += str(sorted(votes)[1])
        flags.append(row)
    cx, cz = np.mean(np.array(o), axis=0)
    buildings.append({
        'id': i, 'n': t.get('name', ''), 'b': round(built[k][0], 2), 't': round(tops[k], 2), 'm': round(built[k][1], 2),
        's': int('historic' in t or t['building'] in ('cathedral', 'church', 'chapel')),
        'f': flags, 'r': [[round(c, 2) for p in ring for c in p] for ring in [o] + holes]})

for b in buildings:
    if b['id'] == '177663381':  # the kiosk "roslena" is built in src/city/stands.js
        b['gone'] = 1

# ---------------------------------------------------------------- walls, rails, trees
walls = []
for i, (refs, t) in ways.items():
    kind = t.get('barrier')
    if (kind in ('city_wall', 'wall', 'retaining_wall') or t.get('historic') == 'citywalls') and 'building' not in t:
        pts = line(refs)
        if len(pts) < 2 or not in_world(pts):
            continue
        city = kind == 'city_wall' or t.get('historic') == 'citywalls'
        try:
            h = float(t['height'])
        except (KeyError, ValueError):
            h = 8.0 if city else 1.4
        # Walls are broken wherever a street or path goes through them.
        run = []
        for (x1, z1), (x2, z2) in zip(pts, pts[1:]):
            n = max(1, math.ceil(math.hypot(x2 - x1, z2 - z1) / 2))
            for j in range(n):
                a = (x1 + (x2 - x1) * j / n, z1 + (z2 - z1) * j / n)
                b = (x1 + (x2 - x1) * (j + 1) / n, z1 + (z2 - z1) * (j + 1) / n)
                if open_way[pixel((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)]:
                    if len(run) > 1:
                        walls.append({'c': int(city), 'h': h, 'p': run})
                    run = []
                else:
                    run = run or [[round(a[0], 2), round(a[1], 2)]]
                    run.append([round(b[0], 2), round(b[1], 2)])
        if len(run) > 1:
            walls.append({'c': int(city), 'h': h, 'p': run})
rails = [[[round(x, 2), round(z, 2)] for x, z in line(r)] for r, t in ways.values()
         if t.get('railway') == 'rail' and t.get('tunnel') != 'yes' and len(line(r)) > 1]

leafy = ndi.gaussian_filter(raster('data/mdsn_v025.bin'), 1.2)
peak = (leafy == ndi.maximum_filter(leafy, size=7)) & (leafy > 2.6) & (label == 0) & ~road_1m
trees = []
taken = np.zeros((grid[1] // 4 + 2, grid[0] // 4 + 2), bool)


def plant(x, z, h, kind):
    if not in_world([(x, z)]):
        return
    r, c = pixel(x, z)
    if label[r, c] or taken[r // 4, c // 4]:
        return
    taken[r // 4, c // 4] = True
    kind = kind or int(by_the_balcony(x, z))
    trees.append([round(x, 1), round(z, 1), round(float(h), 1), kind])


def by_the_balcony(x, z):
    return 160 < x < 260 and 90 < z < 300


def species(t):
    text = ' '.join(t.get(k, '') for k in ('species', 'genus', 'taxon', 'leaf_type', 'species:ca', 'species:es')).lower()
    return 1 if any(w in text for w in ('phoenix', 'washingtonia', 'palm', 'trachycarpus')) else 0


for i, (la, lo, t) in nodes.items():
    if t.get('natural') == 'tree':
        x, z = pos[i]
        if in_world([(x, z)]):
            r, c = pixel(x, z)
            seen = leafy[max(r - 3, 0):r + 4, max(c - 3, 0):c + 4].max()
            plant(x, z, np.clip(seen, 5, 16), species(t))
for refs, t in ways.values():
    if t.get('natural') == 'tree_row':
        pts = line(refs)
        for (x1, z1), (x2, z2) in zip(pts, pts[1:]):
            n = max(1, int(math.hypot(x2 - x1, z2 - z1) / 7))
            for j in range(n):
                plant(x1 + (x2 - x1) * j / n, z1 + (z2 - z1) * j / n, 8, species(t))
for r, c in np.argwhere(peak):
    plant(c + W0 - E0 + 0.5, r + N0 - N1 + 0.5, min(leafy[r, c] * 1.1, 17), 0)

# ---------------------------------------------------------------- far land
FAR, HALF = 129, 8000.0
fx, fz = np.meshgrid(np.linspace(-HALF, HALF, FAR), np.linspace(-HALF, HALF, FAR))
far_east, far_north = 353400 + fx, 4553200 - fz
far = sample_asc(read_asc('data/dem_far.asc'), far_east, far_north)
far = np.where(far < 0.6, -6, far)

(ground * 100).round().astype('<i2').tofile(f'{OUT}/ground.bin')
(far * 10).round().astype('<i2').tofile(f'{OUT}/far.bin')
Image.open('data/orto_near.jpg').save(f'{OUT}/orto.jpg', quality=82)
Image.open('data/orto_far.jpg').save(f'{OUT}/far.jpg', quality=82)
json.dump({
    'grid': {'nx': nx, 'nz': nz, 'step': STEP, 'x0': W0 - E0, 'z0': N0 - N1},
    'far': {'n': FAR, 'half': HALF, 'x': 353400 - E0, 'z': N0 - 4553200},
    'buildings': buildings, 'walls': walls, 'rails': rails, 'passages': passages, 'trees': trees, 'streets': streets,
    'roads': [{**r, 'p': [[round(x, 1), round(z, 1)] for x, z in r['p']]} for r in roads],
}, open(f'{OUT}/city.json', 'w'), separators=(',', ':'), ensure_ascii=False)

print('buildings', len(buildings), 'measured', int((measured > 2.6).sum()), 'trees', len(trees),
      'palms', sum(t[3] for t in trees), 'walls', len(walls), 'roads', len(roads))
for b in buildings:
    if any(w in b['n'] for w in ('Catedral', 'Pretori', 'Circ', 'Ajuntament', 'Arena')):
        r = np.array(b['r'][0]).reshape(-1, 2)
        print(b['id'], b['n'], b['b'], b['t'], r.min(0), r.max(0), len(r))
for name, la, lo in (('castellers', 41.11783, 1.24794), ('amfiteatre', 41.1146, 1.25861), ('balco', 41.1137, 1.2565)):
    x, z = local(la, lo)
    print(name, round(float(x), 1), round(float(z), 1), height([x], [z]))
for i, (la, lo, t) in nodes.items():
    if t.get('historic') or t.get('tourism') == 'artwork' or t.get('amenity') == 'fountain':
        print(pos[i], t.get('name'), t.get('historic') or t.get('amenity') or t.get('artwork_type'))

# ---------------------------------------------------------------- kerbs and crossings
import cv2  # noqa: E402

KERB, RAMP = 0.12, 1.6
KERBED = {'primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'residential', 'unclassified', 'service'}
kerbed = Image.new('L', size)
d_kerbed = ImageDraw.Draw(kerbed)
crossings = []
for refs, t in ways.values():
    if t.get('highway') not in ROAD or t.get('tunnel') in ('yes', 'building_passage'):
        continue
    pts = line(refs)
    match = [r for r in roads if r['p'] == pts]
    if not match:
        continue
    if t['highway'] in KERBED and t.get('bridge') != 'yes':
        stroke(d_kerbed, pts, match[0]['w'] + 1.5)
    for i, ref in enumerate(refs):
        tag = nodes.get(ref, (0, 0, {}))[2]
        if tag.get('highway') != 'crossing' or tag.get('crossing') in ('unmarked', 'no') or not in_world([pos[ref]], 20):
            continue
        a, b = pos[refs[max(i - 1, 0)]], pos[refs[min(i + 1, len(refs) - 1)]]
        n = math.hypot(b[0] - a[0], b[1] - a[1]) or 1
        x, z = pos[ref]
        if all(math.hypot(c[0] - x, c[1] - z) > 4 for c in crossings):
            crossings.append([round(x, 2), round(z, 2), round((b[0] - a[0]) / n, 3), round((b[1] - a[1]) / n, 3), match[0]['w']])

fine = cv2.resize(soft[0], None, fx=2, fy=2, interpolation=cv2.INTER_LINEAR)
outlines, _ = cv2.findContours((fine > 127).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
allowed = np.asarray(kerbed) > 0
kerbs = []
for c in outlines:
    if len(c) < 60:
        continue
    c = c[:, 0].astype(float)
    c = np.stack([np.convolve(np.concatenate([c[-7:, k], c[:, k], c[:7, k]]), np.ones(15) / 15, 'valid') for k in (0, 1)], 1)
    c = c[::3] / (2 * SCALE) + [W0 - E0, N0 - N1]
    q = np.roll(c, -1, 0) - c
    side = np.stack([-q[:, 1], q[:, 0]], 1) / np.maximum(np.hypot(*q.T), 1e-6)[:, None]
    probe = c + side * 0.8
    px = np.clip(((probe - [W0 - E0, N0 - N1]) * SCALE).astype(int), 0, [size[0] - 1, size[1] - 1])
    if (R[px[:, 1], px[:, 0]] > 127).mean() > 0.5:  # keep the street on the right hand
        c = c[::-1]
    run = []

    def finish():
        if len(run) > 6:
            p = cv2.approxPolyDP(np.array([r[:2] for r in run], np.float32)[:, None], 0.05, False)[:, 0]
            out = [p[0]]
            for a, b in zip(p, p[1:]):
                n = max(1, math.ceil(float(np.hypot(*(b - a))) / 2))
                out += [a + (b - a) * j / n for j in range(1, n + 1)]
            kerbs.append([[round(float(x), 2), round(float(z), 2),
                           0.02 if any(math.hypot(x - k[0], z - k[1]) < k[4] / 2 + 1.6 and abs((x - k[0]) * k[2] + (z - k[1]) * k[3]) < 1.9 for k in crossings) else KERB]
                          for x, z in out])

    for x, z in np.concatenate([c, c[:1]]):
        r, k = pixel(x, z)
        mx, mz = int((x + E0 - W0) * SCALE), int((z + N1 - N0) * SCALE)
        if in_world([(x, z)], 6) and not label[r, k] and allowed[min(mz, size[1] - 1), min(mx, size[0] - 1)]:
            run.append((x, z))
        else:
            finish()
            run = []
    finish()

rise = np.zeros((grid[1], grid[0]), np.float32)
edge = Image.new('F', grid)
d_edge = ImageDraw.Draw(edge)
for k in kerbs:
    for a, b in zip(k, k[1:]):
        d_edge.line(to_px([a[:2], b[:2]], 1), fill=max(a[2], b[2]), width=1)
edge = np.asarray(edge)
far_off, (er, ec) = ndi.distance_transform_edt(edge == 0, return_indices=True)
rise = np.where(road_1m, 0, edge[er, ec] * np.clip(1 - far_off / RAMP, 0, 1))
Image.fromarray((rise * 1000).round().astype('uint8')).save(f'{OUT}/step.webp', lossless=True, exact=True, quality=100, method=6)
json.dump({'ramp': RAMP, 'kerbs': kerbs, 'crossings': crossings}, open(f'{OUT}/street.json', 'w'), separators=(',', ':'))
print('STREET kerbs', len(kerbs), 'points', sum(map(len, kerbs)), 'crossings', len(crossings))
