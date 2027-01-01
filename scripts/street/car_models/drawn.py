"""Draws the flat detail of a car into one picture, so that a light mesh can wear it: scales, buttons, vents, nets, bolts, what lies in the lamps.

Each card is a look straight at some parts of the full car, `draw`; the parts of the light one that lie there, `wear`, take their colour from it by their place alone.
The picture holds colour (sRGB) and, beside it, roughness and metal. Its lowest row are plain tones for all that wears no card.
"""
import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter

from looks import LOOK

WIDE, HIGH, SWATCH = 2048, 1024, 8
unit = lambda v: np.array(v, float) / np.linalg.norm(v)
sides = lambda p: np.column_stack([np.abs(p[:, 0]), p[:, 1:]])
same = lambda p: p
# look: towards the viewer; dots: a metre; fold: brings both sides, or all wheels, to one place; a part is a name or (name, tone)
CARDS = {
    'dials': dict(look=(0, 0, 1), dots=1900, fold=same, draw=['dials', 'needle'], wear=['dials']),
    'dash': dict(look=(0, 0, 1), dots=900, fold=same, draw=['dashboard', 'vent', 'glove box'], wear=['dashboard', ('vent', 'hole')]),
    'console': dict(look=(0, .6, .8), dots=1100, fold=same, draw=['console'], wear=['console']),
    'cups': dict(look=(0, 1, 0), dots=500, fold=same, draw=['tunnel', 'cup holder'], wear=[('tunnel', 'dash')]),
    'steering': dict(look=(0, .389, .921), dots=1000, fold=same, draw=['steering wheel'], wear=[('steering wheel', 'gloss'), ('steering wheel', 'dash')]),
    'grille': dict(look=(0, 0, -1), dots=1300, fold=sides, draw=['grille net', 'grille floor'], wear=['grille floor']),
    'intake': dict(look=(0, 0, -1), dots=1100, fold=sides, draw=['intake net', ('intake', 'hole')], wear=[('intake', 'hole')]),
    'lamp': dict(look=(.35, 0, -.94), dots=1200, fold=sides, draw=['bezel', 'lamp line', 'lamp wing', 'dipped beam', 'main beam', 'dipped beam bulb', 'main beam bulb', 'indicator', 'day light'], wear=['bezel', 'dipped beam', 'main beam', 'flat lamp']),
    'tail': dict(look=(.55, 0, .84), dots=1000, fold=sides, draw=['tail lamp', 'tail indicator', 'reversing lamp', 'brake light', 'tail light', 'tail line', 'tail gap'], wear=[('tail pane', 'red clear')], tint={'tail lamp': (.95, .40, .40), 'brake light': (.95, .40, .40), 'tail light': (.95, .5, .5)}),
    'wheel': dict(look=(1, 0, 0), dots=800, fold='hub', draw=[('wheel', 'alloy'), ('wheel', 'alloy dark'), ('wheel', 'steel dark'), ('wheel', 'gloss'), ('badge', 'chrome')], wear=[('plain wheel', 'alloy'), ('flat wheel', 'alloy')]),
}
# what shines, in a picture of its own: red the indicators, green the beams in front and the brake light behind, blue the day light in front and the tail light behind, all three the reversing lamp
SHINES = {'indicator': (1, 0, 0), 'tail indicator': (1, 0, 0), 'side indicator': (1, 0, 0), 'repeater': (1, 0, 0), 'dipped beam': (0, 1, 0), 'dipped beam bulb': (0, 1, 0), 'brake light': (0, 1, 0), 'high brake light': (0, 1, 0), 'day light': (0, 0, 1), 'tail light': (0, 0, 1), 'reversing lamp': (1, 1, 1)}
EVEN = {'day light', 'tail light', 'reversing lamp'}       # light guides; the others have a bulb in their middle and are darker at the edge
listed = lambda some, name, tone: name in some or (name, tone) in some


def shining(part, q, t):
    """The triangles of a part by how bright they are: [(triangles, colour)]."""
    c = np.array(SHINES.get(part, (0, 0, 0)), float)
    if part not in SHINES or part in EVEN:
        return [(t, c)]
    m = q[t].mean(1)
    mid = (q.min(0) + q.max(0)) / 2
    k = .5 + .5 * np.exp(-((m - mid) ** 2).sum(1) / (.30 * np.linalg.norm(np.ptp(q, 0))) ** 2)
    step = np.round(k * 12) / 12
    return [(t[step == v], c * v) for v in np.unique(step)]


def paint(some, dots, low, size, look, U, V, fine=3):
    """[(points, triangles, colour, roughness, metal)] seen along `look`: pictures of colour, of roughness and metal, and how near what is seen lies."""
    W, H = size[0] * fine, size[1] * fine
    near, colour, rm = np.full((H, W), -9.), np.zeros((H, W, 3), np.float32), np.zeros((H, W, 2), np.float32)
    for p, t, tone, rough, metal in some:
        q = np.column_stack([(p @ U - low[0]) * dots * fine, H - (p @ V - low[1]) * dots * fine]) - .5
        z = p @ look
        a, b, c = p[t[:, 0]], p[t[:, 1]], p[t[:, 2]]
        n = np.cross(b - a, c - a)
        face = np.abs(n @ look) / (np.linalg.norm(n, axis=1) + 1e-20)
        shade = .45 + .55 * face ** (3 if metal > .6 else 1)      # what leans away is darker: that is all the relief that is left
        for k, tri in enumerate(t):
            (x0, y0), (x1, y1), (x2, y2) = q[tri]
            area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
            if abs(area) < 1e-6:
                continue
            i0, i1, j0, j1 = max(int(np.ceil(min(x0, x1, x2))), 0), min(int(max(x0, x1, x2)), W - 1), max(int(np.ceil(min(y0, y1, y2))), 0), min(int(max(y0, y1, y2)), H - 1)
            if i1 < i0 or j1 < j0:
                continue
            X, Y = np.meshgrid(np.arange(i0, i1 + 1), np.arange(j0, j1 + 1))
            u, v = ((X - x0) * (y2 - y0) - (x2 - x0) * (Y - y0)) / area, ((x1 - x0) * (Y - y0) - (X - x0) * (y1 - y0)) / area
            d = z[tri[0]] + u * (z[tri[1]] - z[tri[0]]) + v * (z[tri[2]] - z[tri[0]])
            hit = (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6) & (d > near[j0:j1 + 1, i0:i1 + 1])
            near[j0:j1 + 1, i0:i1 + 1][hit] = d[hit]
            colour[j0:j1 + 1, i0:i1 + 1][hit] = np.array(tone) * shade[k]
            rm[j0:j1 + 1, i0:i1 + 1][hit] = rough, metal
    empty = near < -8
    if empty.any():                                        # beyond the edge the nearest colour goes on, or a dark seam would show from afar
        at = distance_transform_edt(empty, return_distances=False, return_indices=True)
        colour, rm = colour[tuple(at)], rm[tuple(at)]
    mean = lambda a: a.reshape(size[1], fine, size[0], fine, -1).mean((1, 3))
    return mean(colour), mean(rm), near[fine // 2::fine, fine // 2::fine]


class Picture:
    def __init__(self, parts, car):
        """`parts`: [(tone, name, points, triangles)] of the full car, one side of what is there twice; `car` may change cards, which.py."""
        hub = lambda p: np.column_stack([np.abs(p[:, 0]), p[:, 1] - car.TYRE, p[:, 2] - np.where(p[:, 2] > car.BASE / 2, car.BASE, 0)])
        rim = lambda q: np.hypot(q[:, 1], q[:, 2]).max() < car.RIM + .0065
        self.colour, self.rm, self.cards = np.zeros((HIGH, WIDE, 3), np.float32), np.zeros((HIGH, WIDE, 2), np.float32), {}
        ready, self.lights = [], np.zeros((HIGH, WIDE, 3), np.float32)
        for name, c in CARDS.items():
            c = {**c, **car.CARDS.get(name, {})}
            if c['fold'] == 'hub':
                c.update(fold=hub, only=rim)
            look = unit(c['look'])
            U = unit(np.cross((0, 1, 0) if abs(look[1]) < .99 else (0, 0, -1), look))
            V = np.cross(look, U)
            some, box, lit = [], [], []
            for tone, part, p, t in parts:
                if part == 'badge' and p[:, 0].mean() < .5:      # those of the wheels, of one side only
                    continue
                q = c['fold'](p)
                if tone in LOOK and listed(c['draw'], part, tone) and c.get('only', lambda q: True)(q):
                    rgb, rough, metal = LOOK[tone]
                    some.append((q, t, np.array(rgb) * c.get('tint', {}).get(part, 1), rough, metal))
                    box.append(q)
                    lit += [(q, s, v, 1, 0) for s, v in shining(part, q, t)]
            if not some:
                continue
            q = np.concatenate(box)
            uv = np.column_stack([q @ U, q @ V])
            low = uv.min(0) - .003
            size = np.ceil((uv.max(0) + .003 - low) * c['dots']).astype(int)
            ready.append((name, c, look, U, V, low, size, some, lit))
        self.used = np.zeros(((HIGH - SWATCH) // 4, WIDE // 4), bool)      # squares of 4 dots that are taken
        for name, c, look, U, V, low, size, some, lit in sorted(ready, key=lambda r: -r[6][0] * r[6][1]):
            x, y = self.room(name, size)
            a, b, near = paint(some, c['dots'], low, size, look, U, V)
            self.colour[y:y + size[1], x:x + size[0]], self.rm[y:y + size[1], x:x + size[0]] = a, b
            if any(v.any() for _, _, v, _, _ in lit):
                m = paint(lit, c['dots'], low, size, look, U, V)[0]
                own = m * (m.min(-1, keepdims=True) < .5)            # the reversing lamp keeps to itself: three colours that meet would be taken for it
                self.lights[y:y + size[1], x:x + size[0]] = np.maximum(m, np.minimum(.45, .8 * gaussian_filter(own, (.016 * c['dots'], .016 * c['dots'], 0))))      # the glass round a lamp takes some of its light
            self.cards[name] = dict(c, look=look, U=U, V=V, low=low, size=size, at=(x, y), near=near)
        self.tones = {}
        for i, (tone, (rgb, rough, metal)) in enumerate(LOOK.items()):
            self.colour[-SWATCH:, i * SWATCH:(i + 1) * SWATCH], self.rm[-SWATCH:, i * SWATCH:(i + 1) * SWATCH] = rgb, (rough, metal)
            self.tones[tone] = ((i + .5) * SWATCH / WIDE, SWATCH / 2 / HIGH)

    def room(self, name, size):
        """The highest free place, furthest to the left, with a little space round it."""
        w, h = (size + 7) // 4
        n = np.pad(self.used.cumsum(0).cumsum(1), ((1, 0), (1, 0)))
        free = np.argwhere(n[h:, w:] - n[:-h, w:] - n[h:, :-w] + n[:-h, :-w] == 0)
        assert len(free), f'no room for {name}, {size}: give it or a larger card fewer `dots` in CARDS of the car'
        y, x = free[0]
        self.used[y:y + h, x:x + w] = True
        return x * 4, y * 4

    def wear(self, tone, name, p, t):
        """Places in the picture for the points, and which triangles take their colour there: those that look at the viewer of the card and that nothing covers."""
        for c in self.cards.values():
            if not listed(c['wear'], name, tone):
                continue
            q = c['fold'](p)
            uv = (np.column_stack([q @ c['U'], q @ c['V']]) - c['low']) * c['dots']
            a, b, d = q[t[:, 0]], q[t[:, 1]], q[t[:, 2]]
            n = np.cross(b - a, d - a)
            m = uv[t].mean(1)
            inside = ((uv[t] > -2) & (uv[t] < c['size'] + 2)).all((1, 2))
            i, j = np.clip(m[:, 0].astype(int), 0, c['size'][0] - 1), np.clip((c['size'][1] - m[:, 1]).astype(int), 0, c['size'][1] - 1)
            hit = inside & (np.abs(n @ c['look']) / (np.linalg.norm(n, axis=1) + 1e-20) > .30) & (c['near'][j, i] - (q @ c['look'])[t].mean(1) < .035)
            x, y = c['at']
            return np.column_stack([(x + uv[:, 0]) / WIDE, 1 - (y + c['size'][1] - uv[:, 1]) / HIGH]), hit
        return None, np.zeros(len(t), bool)

    def images(self):
        """8 bit: colour as sRGB; roughness and metal; what shines, half as large."""
        c = np.clip(self.colour, 0, 1)
        c = np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)
        return np.round(c * 255).astype(np.uint8), np.round(np.clip(self.rm, 0, 1) * 255).astype(np.uint8), np.round(np.clip(self.lights, 0, 1).reshape(HIGH // 2, 2, WIDE // 2, 2, 3).mean((1, 3)) * 255).astype(np.uint8)
