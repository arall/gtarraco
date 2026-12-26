"""Which panorama sees which wall: shared by the download and the baking."""
import json
import math
import os

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
from scipy.spatial import cKDTree

import icgc

# The part of town that gets real facades: west, north, east, south in the game's metres.
AREA = (-680, -540, 480, 540)
REACH = 38.0
# The panoramas are turned a little against the plan: median over 77 of them, from the level edges of the fronts.
TURN = math.radians(1.1)
CELL = 0.5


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
             + (15 * e2**2 / 256 + 45 * e2**3 / 1024) * np.sin(4 * p) - (35 * e2**3 / 3072) * np.sin(6 * p))
    east = k0 * n * (A + (1 - t + c) * A**3 / 6 + (5 - 18 * t + t**2 + 72 * c - 58 * ep2) * A**5 / 120) + 500000
    north = k0 * (m + n * np.tan(p) * (A**2 / 2 + (5 - t + 9 * c + 4 * c**2) * A**4 / 24
                                       + (61 - 58 * t + t**2 + 600 * c - 330 * ep2) * A**6 / 720))
    return east - 353450.0, 4553150.0 - north


class World:
    def __init__(self, plain=False, real=False):
        # Houses are measured from the terrain as it was when the first were described (ground_houses.bin, never changed again), so that
        # a street that gets its true level later does not move them. real=True: the terrain that is drawn, for streets and paving.
        split = 'local/city.json'
        self.city = json.load(open('public/city/city.json' if plain or not os.path.exists(split) else split))
        g = self.grid = self.city['grid']
        self.ground = np.fromfile('public/city/ground.bin' if real else 'public/city/ground_houses.bin', '<i2').reshape(g['nz'], g['nx']) / 100
        self.fine = []        # grounds one over the other: cells with heights of their own (ferrers_ground.py, prim_ground.py)
        for name in ('ferrers', 'prim'):
            if real and os.path.exists(f'public/city/{name}.bin'):
                s = json.load(open(f'public/city/{name}.json'))['site']
                self.fine.append({**s, 'h': np.fromfile(f'public/city/{name}.bin', '<i2').reshape(s['nz'], s['nx']) / 100})
                if 'deep' in s:        # the plot of the Roman theatre under Carrer dels Caputxins
                    self.fine.append({**s['deep'], 'h': np.fromfile(f'public/city/{name}_plot.bin', '<i2').reshape(s['deep']['nz'], s['deep']['nx']) / 100})
        listing = list(icgc.listing().values())
        x, z = utm(np.array([p['lat'] for p in listing]), np.array([p['lon'] for p in listing]))
        keep = (x > AREA[0] - 40) & (x < AREA[2] + 40) & (z > AREA[1] - 40) & (z < AREA[3] + 40)
        # street_levels.py refers to the original cameras by index. Append the
        # southern extension after the old coverage (430 m plus its 40 m margin).
        # Keep both groups stable when adding the western end of Figueres.
        # Catalunya extends north. Append its cameras after the Figueres group.
        original = keep & (z > -520)
        previous = original & (x > -700)
        order = np.r_[np.flatnonzero(previous & (z < 470)), np.flatnonzero(previous & (z >= 470)),
                      np.flatnonzero(original & ~previous), np.flatnonzero(keep & ~original)]
        self.info = [listing[i] for i in order]
        self.file = [p['file'] for p in self.info]
        self.eye = np.column_stack([x, [p['alt'] for p in listing], z])[order]
        self.tree = cKDTree(self.eye[:, [0, 2]])
        w, h = int(2500 / CELL), int(1900 / CELL)
        roof = Image.new('F', (w, h), -99.0)
        draw = ImageDraw.Draw(roof)
        for b in sorted((b for b in self.city['buildings'] if not b.get('gone')), key=lambda b: b['t']):
            rings = [[((r[i] + 1250) / CELL, (r[i + 1] + 950) / CELL) for i in range(0, len(r), 2)] for r in b['r']]
            draw.polygon(rings[0], fill=b['t'])
            for hole in rings[1:]:
                draw.polygon(hole, fill=-99.0)
        self.roof = np.asarray(roof)

    def height(self, x, z):
        g = self.grid
        x, z = np.asarray(x, float), np.asarray(z, float)
        y = ndi.map_coordinates(self.ground, [(z - g['z0']) / g['step'], (x - g['x0']) / g['step']], order=1, mode='nearest')
        for s in self.fine:
            u, v = (x - s['x0']) / s['step'], (z - s['z0']) / s['step']
            y = np.where((u >= 0) & (v >= 0) & (u < s['nx'] - 1) & (v < s['nz'] - 1), ndi.map_coordinates(s['h'], [v, u], order=1, mode='nearest'), y)
        return y

    def horizon(self, eye, x, z):
        """Slope (rise over run) that the houses in between hide, for points x, z of a wall."""
        dx, dz = x - eye[0], z - eye[2]
        far = np.hypot(dx, dz)
        s = np.arange(1.5, REACH + 12, CELL)[None, :]
        px, pz = eye[0] + dx[:, None] / far[:, None] * s, eye[2] + dz[:, None] / far[:, None] * s
        r = np.clip(((pz + 950) / CELL).astype(int), 0, self.roof.shape[0] - 1)
        c = np.clip(((px + 1250) / CELL).astype(int), 0, self.roof.shape[1] - 1)
        slope = (self.roof[r, c] - eye[1]) / s
        slope[s.repeat(len(far), 0) > far[:, None] - 1.2] = -99
        return slope.max(axis=1)

    def name(self, k, ring, edge):
        """What the files of a wall are called: houses by their reference, old pieces by their place in the list."""
        b = self.city['buildings'][k]
        return f"{b['id']}_{edge}" if b['id'][0] == 'c' else f'{k}_{ring}_{edge}'

    def walls(self):
        for k, b in enumerate(self.city['buildings']):
            if b.get('gone'):
                continue
            if b['id'] == 'r20270010':  # the cathedral has a model of its own
                continue
            for ri, ring in enumerate(b['r']):
                n = len(ring) // 2
                for i in range(n):
                    if b['f'][ri][i] == '0':
                        continue
                    p = np.array([ring[2 * i], ring[2 * i + 1]])
                    q = np.array([ring[(i + 1) % n * 2], ring[(i + 1) % n * 2 + 1]])
                    length = float(np.hypot(*(q - p)))
                    m = (p + q) / 2
                    # The west end of Mallorca lies inside the existing camera margin.
                    # Keep AREA unchanged so the numbered cameras retain their indices.
                    mallorca = -720 < m[0] <= AREA[0] and 155 < m[1] < 172 and b['id'].startswith('c')
                    if length < 0.6 or not (mallorca or (AREA[0] < m[0] < AREA[2] and AREA[1] < m[1] < AREA[3])):
                        continue
                    low = float(min(self.height([p[0], q[0]], [p[1], q[1]])))
                    if b['t'] - low < 2:
                        continue
                    yield {'b': k, 'ring': ri, 'edge': i, 'p': p, 'q': q, 'len': length, 'low': low, 'top': b['t']}

    def look(self, wall, most):
        """The best `most` panoramas for a wall, well spread, as [(score, index)]."""
        p, q, length = wall['p'], wall['q'], wall['len']
        d = (q - p) / length
        out = np.array([d[1], -d[0]])
        near = self.tree.query_ball_point((p + q) / 2, REACH + length / 2)
        parts = max(3, min(12, int(length / 3)))
        f = (np.arange(parts) + 0.5) / parts
        x, z = p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f
        high = (wall['low'] + 2 * wall['top']) / 3
        seen = []
        for i in near:
            eye = self.eye[i]
            off = (eye[0] - p[0]) * out[0] + (eye[2] - p[1]) * out[1]
            if off < 1.2:
                continue
            far = np.hypot(x - eye[0], z - eye[2])
            clear = (high - eye[1]) / far > self.horizon(eye, x, z)
            facing = off / far
            ideal = max(7.0, (wall['top'] - eye[1]) * 0.75)
            part = clear * facing ** 1.5 / (1 + (np.maximum(far - ideal, 0) / 14) ** 2) / (1 + (np.maximum(ideal * 0.5 - far, 0) / 5) ** 2)
            part[facing < 0.2] = 0
            if part.max() > 0.05:
                seen.append((part, i))
        chosen, have = [], np.zeros(parts)
        while seen and len(chosen) < most:
            gain = [float((part / (1 + 1.5 * have)).sum()) for part, _ in seen]
            j = int(np.argmax(gain))
            if gain[j] < 0.02 * parts:
                break
            part, i = seen.pop(j)
            chosen.append((float(part.mean()), i))
            have += part
            e = self.eye[i]
            seen = [s for s in seen if math.hypot(self.eye[s[1]][0] - e[0], self.eye[s[1]][2] - e[2]) > 2.5]
        return chosen
