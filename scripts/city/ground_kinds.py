"""What the ground is, everywhere in the town: writes public/city/ground_kinds.png, four points a metre, one number a point (KINDS). For whoever has to know where one may walk or drive.

python3 scripts/city/ground_kinds.py      reads the surveyed pavings, ground.webp, city.json, curb_zones.json, roads.json and data/map*.osm
A point of the world x, z is the column (x + 1250) * 4 and the row (z + 950) * 4. SURVEYED is added where a paving was surveyed: there kerbs are true to some 10 cm. Elsewhere all comes from
the open map with widths by the kind of street, and is a guess. Run it again after a new survey; then scripts/street/walks.py.
"""
import glob
import json
import math
import xml.etree.ElementTree as ET

import numpy as np
from PIL import Image, ImageDraw
from shapely import STRtree
from shapely.geometry import LineString, MultiPoint, Point, Polygon

Image.MAX_IMAGE_PIXELS = None
KINDS = ['other', 'carriageway', 'shared', 'pavement', 'promenade', 'green', 'crossing', 'house']   # shared: living streets, cars and people; promenade: for walkers only
SURVEYED, S, X0, Z0, W, H = 16, 4, -1250, -950, 10000, 7600
OTHER, ROAD, SHARED, WALK, PROMENADE, GREEN, CROSSING, HOUSE = range(8)
PLANTED, PAINT = {'lawn', 'ivy', 'earth', 'pit'}, {'white', 'blue', 'yellow', 'red', 'gutter', 'patch', 'drain', 'lid', 'cover', 'hatch', 'mortar'}
COLOURS = [(40, 40, 44), (96, 100, 108), (176, 140, 92), (206, 206, 200), (236, 214, 150), (74, 140, 74), (255, 255, 255), (120, 60, 52)]


def place():
    """The way of build_city.py from degrees to metres."""
    space = {}
    source = open('scripts/city/road_rules.py').read()
    exec(source[source.index('import glob'):source.index('nodes, ways = ')], space)
    return space['place']


class Sheet:
    def __init__(self, dtype='L'):
        self.im = Image.new(dtype, (W, H)); self.d = ImageDraw.Draw(self.im)

    @staticmethod
    def px(p):
        return [((x - X0) * S - 0.5, (z - Z0) * S - 0.5) for x, z in p]

    def ring(self, rings, v=1):
        """A polygon with holes."""
        xs, zs = [x for x, _ in rings[0]], [z for _, z in rings[0]]
        a, b = max(0, int((min(xs) - X0) * S) - 2), max(0, int((min(zs) - Z0) * S) - 2)
        c, e = min(W, int((max(xs) - X0) * S) + 3), min(H, int((max(zs) - Z0) * S) + 3)
        if c <= a or e <= b:
            return
        m = Image.new('1', (c - a, e - b)); d = ImageDraw.Draw(m)
        for i, r in enumerate(rings):
            if len(r) > 2:
                d.polygon([(x - a, y - b) for x, y in self.px(r)], fill=int(i == 0))
        self.im.paste(v, (a, b), m)

    def line(self, p, wide, v=1):
        self.d.line(self.px(p), fill=v, width=max(1, round(wide * S)), joint='curve')

    def array(self):
        return np.asarray(self.im)


def painted(surveys, lanes):
    """Crossings that the surveys have in white paint, as rings: bars side by side, and pairs of dotted lines. A lane must run across them."""
    bars, dots, found = [], [], []
    for d in surveys:
        for a in d['areas']:
            if a['k'] != 'white':
                continue
            box = Polygon(a['p'][0]).minimum_rotated_rectangle
            if box.geom_type != 'Polygon':
                continue
            q = list(box.exterior.coords)[:4]
            u, v = math.dist(q[0], q[1]), math.dist(q[1], q[2])
            (short, long), way = sorted((u, v)), (q[0], q[1]) if u > v else (q[1], q[2])
            c = box.centroid
            if 0.3 < short < 0.75 and long < 0.8:
                dots.append((c.x, c.y))
            elif 0.3 < short < 0.9 and 1.4 < long < 7:
                bars.append((c.x, c.y, (way[1][0] - way[0][0]) / long, (way[1][1] - way[0][1]) / long, long))
    segments = [LineString(p) for p in lanes for p in zip(p, p[1:]) if p[0] != p[1]]
    tree = STRtree(segments)

    def crossed(shape, ux, uz):
        """Does a lane run through it, more across u than along it?"""
        for i in tree.query(shape):
            (ax, az), (bx, bz) = segments[i].coords
            if segments[i].intersects(shape) and abs((bx - ax) * ux + (bz - az) * uz) < 0.75 * segments[i].length:
                return True
        return False

    def groups(items, near):
        left = set(range(len(items)))
        while left:
            open_ = [left.pop()]
            group = list(open_)
            while open_:
                i = open_.pop()
                for j in [j for j in left if near(items[i], items[j])]:
                    left.discard(j)
                    open_.append(j)
                    group.append(j)
            yield [items[i] for i in group]

    # bars: the next one lies beside, not behind, and looks the same way
    beside = lambda p, q: abs(p[2] * q[2] + p[3] * q[3]) > 0.97 and abs((q[0] - p[0]) * p[2] + (q[1] - p[1]) * p[3]) < 1.2 and 0.5 < abs((q[1] - p[1]) * p[2] - (q[0] - p[0]) * p[3]) < 1.9
    for g in groups(bars, beside):
        if len(g) < 3:
            continue
        _, _, dx, dz, _ = g[0]
        along = [(x * -dz + z * dx, x * dx + z * dz, l) for x, z, _, _, l in g]
        a, b = min(t for t, _, _ in along) - 0.3, max(t for t, _, _ in along) + 0.3
        lo, hi = min(m - l / 2 for _, m, l in along), max(m + l / 2 for _, m, l in along)
        ring = [(-dz * t + dx * m, dx * t + dz * m) for t, m in ((a, lo), (b, lo), (b, hi), (a, hi))]
        if hi - lo < 8 and b - a < 32 and crossed(Polygon(ring), -dz, dx):
            found.append((ring, (-dz, dx)))
    # dots: straight rows of some a metre apart, then two rows side by side
    rows, used = [], set()
    ground = STRtree([Point(p) for p in dots]) if dots else None
    for i, p in enumerate(dots):
        for j in ground.query(Point(p).buffer(1.5)):
            q = dots[j]
            l = math.dist(p, q)
            if j <= i or (i, int(j)) in used or not 0.7 < l < 1.45:
                continue
            ux, uz, row = (q[0] - p[0]) / l, (q[1] - p[1]) / l, [i, int(j)]
            for end, sign in ((p, -1), (q, 1)):
                while True:
                    want = [k for k in ground.query(Point(end).buffer(1.5)) if k not in row and 0.7 < sign * ((dots[k][0] - end[0]) * ux + (dots[k][1] - end[1]) * uz) < 1.45 and abs((dots[k][0] - p[0]) * uz - (dots[k][1] - p[1]) * ux) < 0.3 + 0.03 * math.dist(p, dots[k])]
                    if not want:
                        break
                    k = int(min(want, key=lambda k: math.dist(end, dots[k])))
                    row.append(k)
                    end = dots[k]
            used |= {(min(a, b), max(a, b)) for a in row for b in row}
            if len(row) >= 3:
                pts = sorted((dots[k] for k in row), key=lambda c: c[0] * ux + c[1] * uz)
                n = math.dist(pts[0], pts[-1])
                rows.append((pts, ((pts[-1][0] - pts[0][0]) / n, (pts[-1][1] - pts[0][1]) / n), n))
    for i, (p, u, l) in enumerate(rows):
        best = None
        for j, (q, v, m) in enumerate(rows):
            if i == j or abs(u[0] * v[0] + u[1] * v[1]) < 0.96:
                continue
            off = abs((q[0][0] + q[-1][0] - p[0][0] - p[-1][0]) / 2 * u[1] - (q[0][1] + q[-1][1] - p[0][1] - p[-1][1]) / 2 * u[0])
            s = sorted((c[0] - p[0][0]) * u[0] + (c[1] - p[0][1]) * u[1] for c in (q[0], q[-1]))
            both = min(l, s[1]) - max(0, s[0])
            if 1.8 < off < 6.5 and both > 0.6 * min(l, m) and (best is None or off < best[0]):
                best = (off, j)
        if best and best[1] > i or best and rows[best[1]][2] < 2:
            shape = MultiPoint([*p, *rows[best[1]][0]]).convex_hull
            if crossed(shape, *u):
                found.append((list(shape.exterior.coords), u))
    return found


def reaching(ring, u, reach=2.5):
    """The ring made longer at both ends, for paint stops before the kerb."""
    c = [(x * u[0] + z * u[1], x * -u[1] + z * u[0]) for x, z in ring]
    a, b, lo, hi = min(t for t, _ in c) - reach, max(t for t, _ in c) + reach, min(m for _, m in c), max(m for _, m in c)
    return [(u[0] * t - u[1] * m, u[1] * t + u[0] * m) for t, m in ((a, lo), (b, lo), (b, hi), (a, hi))]


def joined(out, ring, u, most=5):
    """The ring of a crossing made longer at each end, until all its middle meets ground for walkers, or None where there is none within `most` metres."""
    c = [(x * u[0] + z * u[1], x * -u[1] + z * u[0]) for x, z in ring]
    a, b, lo, hi = min(t for t, _ in c), max(t for t, _ in c), min(m for _, m in c), max(m for _, m in c)
    mid, ends = (lo + hi) / 2, []
    for t0, way in ((a, -1), (b, 1)):
        for k in range(-8, most * 4 + 1):
            t = t0 + way * k / 4
            x, z = u[0] * t - u[1] * mid, u[1] * t + u[0] * mid
            i, j = int((z - Z0) * S), int((x - X0) * S)
            if 0 <= i < H and 0 <= j < W and out[i, j] % SURVEYED in (WALK, PROMENADE):
                ends.append(t + way * 0.6)
                break
        else:
            return None
    return [(u[0] * t - u[1] * m, u[1] * t + u[0] * m) for t, m in ((ends[0], lo), (ends[1], lo), (ends[1], hi), (ends[0], hi))]


def build():
    city = json.load(open('public/city/city.json'))
    # The guess for all the town, from the picture of build_city.py
    soft = np.asarray(Image.open('public/city/ground.webp').convert('RGB').resize((W, H), Image.BILINEAR))
    out = np.zeros((H, W), 'uint8')
    out[soft[..., 2] > 127] = GREEN
    out[soft[..., 1] > 127] = WALK
    out[soft[..., 0] > 127] = ROAD
    del soft
    # Streets for walkers and living streets
    at, walkers, living, mapped, nodes = place(), Sheet(), Sheet(), Sheet(), {}
    ways = {}
    for path in sorted(glob.glob('data/map*.osm')):
        root = ET.parse(path).getroot()
        nodes.update({n.get('id'): (float(n.get('lat')), float(n.get('lon'))) for n in root.iter('node')})
        for w in root.iter('way'):
            t = {g.get('k'): g.get('v') for g in w.findall('tag')}
            if (t.get('highway') in ('pedestrian', 'living_street') or t.get('footway') == 'crossing') and t.get('tunnel') != 'yes':
                ways[w.get('id')] = ([r.get('ref') for r in w.findall('nd')], t)
    for refs, t in ways.values():
        p = [at(*nodes[r]) for r in refs if r in nodes]
        if len(p) < 2:
            continue
        if t.get('footway') == 'crossing':
            mapped.line(p, 3)
            continue
        sheet = walkers if t['highway'] == 'pedestrian' else living
        sheet.ring([p]) if t.get('area') == 'yes' and refs[0] == refs[-1] else sheet.line(p, 7)
    lanes, driven = Sheet(), []   # where cars drive nobody but cars has the ground
    for q in json.load(open('public/cars/roads.json'))['lanes']:
        for p in [q['p']] if q['k'] == 'living_street' else [q['p'], *(n[1] for n in q['next'])]:
            driven.append(p)
            (living if q['k'] == 'living_street' else lanes).line(p, 7 if q['k'] == 'living_street' else 2.4)
    # The surveys: what lies over what is as in the game, height tells the road from the walk
    whole, bed, road, walk = (Sheet() for _ in range(4))
    names, surveys = json.load(open('src/city/pavings.json')), []
    for f in [*(f'public/city/ground/{n}.json' for n in names), *(f'public/city/{n}.json' for n in ('balco', 'ferrers', 'palmeres', 'prim'))]:
        d = json.load(open(f))
        surveys.append(d)
        for p in d['outline']:
            whole.ring(p)
        level = max((a['h'] for a in d['areas'] if a['k'] == 'road' and a['h'] < 0.1), default=0)
        for a in d['areas']:
            low = a['h'] <= level + 0.015
            sheet = bed if a['k'] in PLANTED else road if a['k'] == 'road' or (low and level + 0.001 >= a['h']) or (low and a['k'] in PAINT) else walk
            sheet.ring(a['p'])
    whole, bed, road, walk, walkers, living, lanes = (s.array() > 0 for s in (whole, bed, road, walk, walkers, living, lanes))
    out[lanes] = ROAD   # the lanes were read off the aerial photographs, better than the width of a kind of street
    out[whole] = WALK
    out[whole & road] = ROAD
    out[whole & walk] = WALK
    out[whole & bed] = GREEN
    out[whole & lanes & (out != GREEN)] = ROAD   # streets of one level: the strip where the cars drive, walkers keep to its sides
    paved = (out == ROAD) | (out == WALK)
    out[paved & walkers & ~lanes & ~(whole & walk & ~walkers)] = PROMENADE
    out[(out == ROAD) & living & ~lanes] = SHARED
    # Painted crossings, only where they lie on the road
    paint = Sheet()
    for z in json.load(open('public/city/curb_zones.json')):
        if z['kind'] == 'crossing' and z.get('ring'):
            q = list(Polygon(z['ring']).minimum_rotated_rectangle.exterior.coords)
            a, b = max(zip(q, q[1:]), key=lambda s: math.dist(*s))
            u = (-z['stripeAxis'][1], z['stripeAxis'][0]) if 'stripeAxis' in z else ((b[0] - a[0]) / math.dist(a, b), (b[1] - a[1]) / math.dist(a, b))   # across the street
            paint.ring([joined(out, z['ring'], u) or z['ring']])
    for x, z, dx, dz, w in json.load(open('public/city/street.json'))['crossings']:
        paint.ring([[(x + dx * a - dz * b, z + dz * a + dx * b) for a, b in ((-1.7, -w / 2 - 0.3), (1.7, -w / 2 - 0.3), (1.7, w / 2 + 0.3), (-1.7, w / 2 + 0.3))]])
    seen = painted(surveys, driven)
    for ring, u in seen:
        paint.ring([joined(out, ring, u) or reaching(ring, u)])
    print(len(seen), 'crossings read from the paint of the surveys')
    # A crossing that only the map has counts where nothing was surveyed
    out[((out == ROAD) | (out == SHARED)) & ((paint.array() > 0) | ((mapped.array() > 0) & ~whole))] = CROSSING
    house = Sheet()
    for b in city['buildings']:
        if not b.get('gone') and not b.get('yard'):
            house.ring([list(zip(r[::2], r[1::2])) for r in b['r']])
    out[(house.array() > 0) & ~(whole & (road | walk))] = HOUSE
    out[whole] += SURVEYED
    return out


if __name__ == '__main__':
    out = build()
    im = Image.fromarray(out); im.putpalette([c for i in range(32) for c in (COLOURS[i % 16] if i % 16 < 8 else (255, 0, 255))])
    im.save('public/city/ground_kinds.png', optimize=True)
    n = np.bincount(out.ravel(), minlength=32)
    for i, k in enumerate(KINDS):
        print(f'{k:12} {n[i] / 16:9.0f} m2 guessed, {n[i + 16] / 16:8.0f} m2 surveyed')
