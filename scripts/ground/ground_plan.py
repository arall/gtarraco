"""What the surveys of the ground share: streets with an axis, layers of paving that cut each other, and the file for src/city/paving.js."""
import json
import math
import os

import numpy as np
from shapely import affinity, set_precision
from shapely.geometry import LinearRing, LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import linemerge, unary_union

BLEND = 3.2        # over this length, from every end, the new ground fades into the old one

class Street:
    """s along the street, t to its right hand, in metres; shapes come out in the game's x, z."""
    def __init__(self, a, b):
        self.a, self.b = np.array(a, float), np.array(b, float)
        self.len = float(np.hypot(*(self.b - self.a)))
        self.d = (self.b - self.a) / self.len
        self.n = np.array([-self.d[1], self.d[0]])
        self.angle = math.atan2(self.d[1], self.d[0])

    def at(self, s, t):
        return tuple(self.a + self.d * s + self.n * t)

    def shape(self, g):
        return affinity.affine_transform(g, [self.d[0], self.n[0], self.d[1], self.n[1], *self.a])

    def rect(self, s0, t0, s1, t1):
        return self.shape(box(min(s0, s1), min(t0, t1), max(s0, s1), max(t0, t1)))

    def poly(self, pts):
        return self.shape(Polygon(pts))

    def end(self, s, t, ds, dt, half):
        """An end of the survey: the way in, and how far it reaches to both sides."""
        return [*self.at(s, t), *(self.d * ds + self.n * dt), half]

def laid_at(name):
    """The file of a survey; those of the landmarks lie beside the rest of what these need."""
    path = f'public/city/ground/{name}.json'
    return path if os.path.exists(path) else f'public/city/{name}.json'

def houses(path='local/city.json'):
    city = json.load(open(path))
    return unary_union([Polygon([(r[i], r[i + 1]) for i in range(0, len(r), 2)]).buffer(0) for b in city['buildings'] if not b.get('gone') for r in b['r'][:1]])

def smooth(pts, turns=2):
    """Rounds the corners of a line, ends held (Chaikin)."""
    for _ in range(turns):
        out = [pts[0]]
        for (a, b), (c, d) in zip(pts, pts[1:]):
            out += [(a * .75 + c * .25, b * .75 + d * .25), (a * .25 + c * .75, b * .25 + d * .75)]
        pts = out + [pts[-1]]
    return pts

def bed_line(shape, world):
    """The rim of a bed (s, t) with the bed on its right hand; open where the bed runs on beyond `world`."""
    ring = LineString(shape.exterior.coords if shape.exterior.is_ccw else shape.exterior.coords[::-1])
    if world.contains(shape):
        return [ring]
    cut = ring.intersection(world)
    cut = linemerge(cut) if cut.geom_type.startswith('Multi') else cut
    out = []
    for g in getattr(cut, 'geoms', [cut]):
        a, b = g.interpolate(g.length / 2 - .05), g.interpolate(g.length / 2 + .05)
        right = Point((a.x + b.x) / 2 - (b.y - a.y), (a.y + b.y) / 2 + (b.x - a.x))
        out.append(g if shape.contains(right) else LineString(g.coords[::-1]))
    return out

def polygons(g):
    return [p for p in getattr(g, 'geoms', [g]) if p.geom_type == 'Polygon' and p.area > .004]

def rings(p):
    return [[[round(float(v), 3) for v in c] for c in r.coords[:-1]] for r in (p.exterior, *p.interiors)]

def cleared(outline, ends):
    """Where the old ground is taken away: a little inside the outline, and not where the two fade into each other."""
    out = outline.buffer(-.06, join_style='mitre')
    for x, z, dx, dz, *half in ends:
        w, n = half[0] if half else 200, (-dz, dx)
        out = out.difference(Polygon([(x + n[0] * u + dx * v, z + n[1] * u + dz * v) for u, v in ((-w, -2.5), (w, -2.5), (w, BLEND - .3), (-w, BLEND - .3))]))
    return out

STROKES = {'M': [[(0, 0), (0, 1), (.5, .35), (1, 1), (1, 0)]], 'O': [[(.2, 0), (0, .2), (0, .8), (.2, 1), (.8, 1), (1, .8), (1, .2), (.8, 0), (.2, 0)]], 'T': [[(0, 1), (1, 1)], [(.5, 1), (.5, 0)]],
           'P': [[(0, 0), (0, 1), (.8, 1), (1, .85), (1, .6), (.8, .45), (0, .45)]],
           'S': [[(1, .85), (.75, 1), (.2, 1), (0, .8), (.15, .55), (.85, .45), (1, .2), (.8, 0), (.2, 0), (0, .15)]], 'E': [[(1, 1), (0, 1), (0, 0), (1, 0)], [(0, .52), (.8, .52)]],
           'B': [[(0, 0), (0, 1), (.75, 1), (.95, .85), (.95, .65), (.75, .52), (0, .52)], [(.75, .52), (1, .38), (1, .15), (.8, 0), (0, 0)]], 'U': [[(0, 1), (0, .2), (.2, 0), (.8, 0), (1, .2), (1, 1)]],
           '3': [[(0, .9), (.3, 1), (.8, 1), (1, .75), (.55, .52), (1, .28), (.8, 0), (.2, 0), (0, .12)]]}
STROKES['0'] = STROKES['O']

class Marks:
    """Paint on the road, in the street's metres."""
    def __init__(self):
        self.paint = {}

    def add(self, c, shape):
        self.paint.setdefault(c, []).append(shape)

    def line(self, c, s0, t0, s1, t1, w=.1, dash=0, gap=0):
        n = math.hypot(s1 - s0, t1 - t0)
        step = dash + gap or n
        for k in range(max(1, int((n + gap) / step + 1e-6))):
            a, b = k * step / n, min(1, (k * step + (dash or n)) / n)
            self.add(c, LineString([(s0 + (s1 - s0) * a, t0 + (t1 - t0) * a), (s0 + (s1 - s0) * b, t0 + (t1 - t0) * b)]).buffer(w / 2, cap_style='flat'))

    def zebra(self, s0, s1, first, n, step=1.02):
        for k in range(n):
            self.line('white', s0, first + k * step, s1, first + k * step, .48)

    def bars(self, at, t0, t1, w=.46):
        for s in at:
            self.line('white', s, t0, s, t1, w)

    def dots(self, s0, t0, s1, t1, step=1.0):
        n = max(1, round(math.hypot(s1 - s0, t1 - t0) / step))
        for k in range(n + 1):
            s, t = s0 + (s1 - s0) * k / n, t0 + (t1 - t0) * k / n
            self.add('white', box(s - .25, t - .25, s + .25, t + .25))

    def arrow(self, s, t, turn, long=4.8):
        """The tail at s, t; turn in degrees, 0 along s."""
        shape = Polygon([(0, -.07), (long - 1.9, -.07), (long - 1.9, -.35), (long, 0), (long - 1.9, .35), (long - 1.9, .07), (0, .07)])
        self.add('white', affinity.translate(affinity.rotate(shape, turn, origin=(0, 0)), s, t))

    def left_arrow(self, s, t, turn, long=3.55):
        """An arrow for those who turn left. The tail at s, t; turn as in `arrow`."""
        top = long - 1.05
        shape = Polygon([(0, -.07), (top - .7, -.07), (top - .45, -.4), (top - .95, -.85), (top, -.85), (top + .3, -.68), (long, -.55), (top, .07), (0, .07)])
        self.add('white', affinity.translate(affinity.rotate(shape, turn, origin=(0, 0)), s, t))

    def zigzag(self, c, s0, s1, half, ta, tb, w=.11):
        n = max(1, round((s1 - s0) / half))
        for k in range(n):
            self.line(c, s0 + (s1 - s0) * k / n, (ta, tb)[k % 2], s0 + (s1 - s0) * (k + 1) / n, (tb, ta)[k % 2], w)

    def text(self, c, words, s, t, w, h, step, turn=0, thick=.09):
        for k, q in enumerate(words):
            g = unary_union([LineString([(x * w, -y * h) for x, y in p]).buffer(thick / 2, cap_style='square', join_style='mitre') for p in STROKES[q]])
            self.add(c, affinity.translate(affinity.rotate(affinity.translate(g, k * step, 0), turn, origin=(0, 0)), s, t))

    def limit(self, s, t, way):
        """A 30 in its ring with the middle at s, t, to be read by who drives along `way`: 0 towards +s, else towards -s."""
        oval = lambda a, b: affinity.scale(Point(s, t).buffer(1, quad_segs=8), a, b)
        self.add('white', oval(.92, .6).difference(oval(.8, .48)))
        k = 1 if way == 0 else -1
        w, h, step = .25, .84, .36           # the digits grow forwards from their foot, and to the right of the reader
        self.text('white', '30', s - k * h / 2, t - k * (step + w) / 2, w, h, step, 90 * k, .11)

    def lay(self, plan, street, road, order):
        """Colours in `order` lie one over the other, the first on top."""
        over = Polygon()
        for c in order:
            shape = street.shape(unary_union(self.paint.get(c, []))).intersection(road)
            plan.lay(c, shape.difference(over), 0, street)
            over = over.union(shape)

# Seen from afar: small things are left out, and paint and squares lie on an uncut ground instead of being let into it (src/city/paving.js).
SMALL = {'cover', 'lid', 'hatch', 'sheet', 'pit', 'patch', 'row', 'pale', 'earth', 'gutter', 'mortar', 'grid', 'drain'}
OVER = {'white', 'yellow', 'blue', 'cobble', 'setts'}

def plain(pieces):
    """The ground for the distance out of the same layers: (kind, shape, h, o, turn)."""
    over, found = Polygon(), {}
    for kind, shape, h, o, turn in reversed(pieces):
        if kind in SMALL or kind in OVER:
            continue
        left, over = shape.difference(over), over.union(shape)
        if kind != 'void':
            found.setdefault((kind, round(h, 3)), []).append((left, o, turn))
    out = []
    for (kind, h), parts in found.items():
        # Neighbours of one kind become one piece; their patterns are too fine to be told apart from here.
        # Rounded and mended here: an outline that crosses itself by a millimetre loses whole triangles in the game.
        whole = unary_union([g.buffer(.004, join_style='mitre') for g, *_ in parts]).simplify(.03)
        for p in polygons(set_precision(whole.buffer(-.012, join_style='mitre').buffer(.012, join_style='mitre'), .001)):
            if p.area > .3:
                spot = p.representative_point()
                _, o, turn = min(parts, key=lambda q: q[0].distance(spot))
                out.append({'k': kind, 'h': h, 'o': [round(float(v), 3) for v in o], 'a': round(turn, 5), 'p': rings(p)})
    return out

class Plan:
    """Layers in the game's metres: later ones lie over earlier ones and cut them, so that every spot belongs to one."""
    def __init__(self, outline):
        self.outline, self.pieces, self.kerbs = outline, [], []

    def lay(self, kind, shape, h, street, o=(0, 0), turn=0.0):
        """`o` (in the street's metres) and `turn`: where the pattern starts and how it lies."""
        self.pieces.append((kind, shape.intersection(self.outline), h, street.at(*o), street.angle + turn))

    def iron(self, kind, street, spots, h):
        """Round ones have a radius, the others their length along the street and across it."""
        for s, t, w, *d in spots:
            self.lay(kind, street.shape(Point(s, t).buffer(w, quad_segs=6)) if kind == 'lid' else street.rect(s - w / 2, t - (d[0] if d else w) / 2, s + w / 2, t + (d[0] if d else w) / 2), h, street, (s, t))

    def _store_kerb(self, kind, line, h, w):
        # Millimetre rounding can collapse neighbouring vertices. A zero-length
        # edge has no normal and makes the game discard the whole mesh; one of
        # a few millimetres may point anywhere and twists the mitre beside it.
        points = []
        for x, z in line.coords:
            p = [round(float(x), 3), round(float(z), 3)]
            if not points or math.dist(p, points[-1]) > .01:
                points.append(p)
            elif len(points) > 1:
                points[-1] = p
        if len(points) < 2:
            return
        self.kerbs.append({'k': kind, 'h': h, 'w': w, 'p': points})
        self.pieces.append(('void', line.buffer(w, single_sided=True, join_style='mitre'), 0, (0, 0), 0))

    def kerb(self, kind, street, pts, h, w):
        """The higher side on the right hand of the line."""
        line = street.shape(LineString(pts))
        self._store_kerb(kind, line, h, w)

    def game_kerb(self, kind, line, high, h, w):
        """Along a line in the game's metres, turned so that the ground of `high` is on its right hand."""
        a, b = line.interpolate(line.length / 2 - .05), line.interpolate(line.length / 2 + .05)
        n = a.distance(b)
        if not n:
            return
        at = lambda k: Point((a.x + b.x) / 2 - (b.y - a.y) / n * k, (a.y + b.y) / 2 + (b.x - a.x) / n * k)
        if high.distance(at(.1)) > high.distance(at(-.1)):
            line = LineString(line.coords[::-1])
        self._store_kerb(kind, line, h, w)

    def edges(self, shape, road, kind, h, w):
        """Kerbs wherever a raised surface meets the road."""
        road = road.buffer(-.02).buffer(.02)        # no hair-thin slivers along the rim of the plan
        for p in polygons(shape):
            run = p.boundary.intersection(road.buffer(.01)).simplify(.004)
            run = linemerge(run) if run.geom_type.startswith('Multi') else run
            for g in getattr(run, 'geoms', [run]):
                if g.geom_type == 'LineString' and g.length > .5:
                    self.game_kerb(kind, g, p, h, w)

    def write(self, path, street, ends, beside=(), **more):
        """`beside`: surveyed ground that goes on at our edge; there no strip of the old one is left between the two."""
        over, areas, total = Polygon(), [], {}
        for kind, shape, h, o, turn in reversed(self.pieces):
            left, over = shape.difference(over), over.union(shape)
            if kind == 'void':
                continue
            # Rounded shapes may have rings that run the wrong way: `buffer` would fill their holes and drop the small ones.
            left = unary_union([orient(p) for p in polygons(left)])
            for p in polygons(left.buffer(-.004, join_style='mitre').buffer(.004, join_style='mitre')):
                # Neighbours overlap by a few millimetres: no light comes through the seams.
                laid, whole = p.simplify(.002).buffer(.003, join_style='mitre'), None
                if not Polygon(rings(laid)[0], rings(laid)[1:]).is_valid:   # rounded to millimetres a ring may touch itself
                    whole = polygons(set_precision(laid, .001))
                for q in whole or [laid]:
                    areas.append({'k': kind, 'h': round(h, 3), 'o': [round(float(v), 3) for v in o], 'a': round(turn, 5), 'p': rings(q)})
                total[kind] = total.get(kind, 0) + p.area
        out = {'axis': [*street.a.tolist(), *street.b.tolist()], 'angle': round(street.angle, 6), 'ends': [[round(float(v), 4) for v in e] for e in ends], 'blend': BLEND,
               'outline': [rings(p) for p in polygons(self.outline)], 'clear': [rings(p) for p in polygons(cleared(unary_union([self.outline.buffer(.02), *beside]) if beside else self.outline, ends))],
               'areas': areas, 'plain': plain(self.pieces), 'kerbs': self.kerbs, 'dips': [], 'pits': [], 'cubes': [], **more}
        json.dump(out, open(path, 'w'), separators=(',', ':'), default=float)
        print(path, len(areas), 'areas', {k: round(v, 1) for k, v in sorted(total.items())}, 'missing', round(self.outline.difference(over).area, 3))
