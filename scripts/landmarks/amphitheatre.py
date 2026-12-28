"""The Roman amphitheatre and its park, from the LiDAR of the ICGC: writes public/city/amphitheatre.{json,bin,png} for src/landmarks/amphitheatre.js.

python3 scripts/landmarks/amphitheatre.py      needs local/landmarks/amphitheatre/points.npz, which lidar.py there makes from two tiles of the ICGC (CC BY 4.0)

Axes of the monument: u along the arena towards the church, v towards the sea, metres from the middle of the arena; heights over the sea.
"""
import json
import math

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
from scipy.interpolate import LinearNDInterpolator
from scipy.spatial import Delaunay

SRC, OUT = 'local/landmarks/amphitheatre/', 'public/city/amphitheatre'
CX, CZ, A, B, TURN = 363.434, 215.304, 30.984, 20.793, -0.5289     # the ellipse of the podium, fitted to 23 points of its face
CO, SI = math.cos(TURN), math.sin(TURN)
X0, Z0, X1, Z1, S = 258, 78, 430, 306, 0.25
W, H = int((X1 - X0) / S) + 1, int((Z1 - Z0) / S) + 1
KINDS = ['old', 'sand', 'gravel', 'path', 'lawn', 'earth', 'rock', 'ruin', 'pit', 'concrete', 'lane']

def world(u, v):
    return CX + u * CO - v * SI, CZ + u * SI + v * CO

def local(x, z):
    return (x - CX) * CO + (z - CZ) * SI, -(x - CX) * SI + (z - CZ) * CO

gx, gz = np.meshgrid(X0 + np.arange(W) * S, Z0 + np.arange(H) * S)
gu, gv = local(gx, gz)

def polar(u, v):
    """Angle parameter of the ellipse in degrees, and the distance from it along its normal."""
    t = np.arctan2(v / B, u / A)
    for _ in range(40):
        n = np.hypot(B * np.cos(t), A * np.sin(t))
        t = t + ((u - A * np.cos(t)) * -A * np.sin(t) + (v - B * np.sin(t)) * B * np.cos(t)) / n / (n + 12)
    n = np.hypot(B * np.cos(t), A * np.sin(t))
    return np.degrees(t) % 360, ((u - A * np.cos(t)) * B * np.cos(t) + (v - B * np.sin(t)) * A * np.sin(t)) / n

def ring(t, o):
    t = np.radians(t)
    n = np.hypot(B * np.cos(t), A * np.sin(t))
    return A * np.cos(t) + o * B * np.cos(t) / n, B * np.sin(t) + o * A * np.sin(t) / n

# ---------------------------------------------------------------- the old terrain, as Ground.at gives it
grid = json.load(open('public/city/city.json'))['grid']
old = np.fromfile('public/city/ground.bin', '<i2').reshape(grid['nz'], grid['nx']) / 100

def old_at(x, z):
    fx, fz = (np.asarray(x) - grid['x0']) / grid['step'], (np.asarray(z) - grid['z0']) / grid['step']
    i, j = np.floor(fx).astype(int), np.floor(fz).astype(int)
    u, v = fx - i, fz - j
    a, b, c, d = old[j, i], old[j, i + 1], old[j + 1, i], old[j + 1, i + 1]
    return np.where(u + v < 1, a * (1 - u - v) + b * u + c * v, d + (c - d) * (1 - u) + (b - d) * (1 - v))

# ---------------------------------------------------------------- polygons
def mask(poly, uv=False, grow=0.0):
    pts = [world(*p) for p in poly] if uv else poly
    im = Image.new('L', (W * 2, H * 2))
    ImageDraw.Draw(im).polygon([((x - X0) / S * 2, (z - Z0) / S * 2) for x, z in pts], fill=1)
    m = np.asarray(im)[::2, ::2] > 0
    return ndi.distance_transform_edt(~m) * S <= grow if grow else m

def line(pts, width):
    d = np.full(gx.shape, 1e9)
    for (ax, az), (bx, bz) in zip(pts, pts[1:]):
        l = math.hypot(bx - ax, bz - az)
        t = np.clip(((gx - ax) * (bx - ax) + (gz - az) * (bz - az)) / l / l, 0, 1)
        d = np.minimum(d, np.hypot(gx - ax - (bx - ax) * t, gz - az - (bz - az) * t))
    return d <= width / 2

def box(u0, u1, v0, v1):
    return (gu >= u0) & (gu <= u1) & (gv >= v0) & (gv <= v1)

# The part of the terrain that is made again. It ends on roads and yards, where both agree; whole cells of the old grid.
RIM = [(270, 118), (276, 104), (300, 94), (346, 80), (362, 78), (374, 110), (390, 152), (398, 162), (422, 202), (430, 226), (430, 238), (398, 256), (358, 276), (326, 292), (300, 304), (284, 300), (282, 262), (274, 246), (266, 220), (264, 180), (264, 140)]
cells, st = [], grid['step']
rim = Image.new('L', (W * 2, H * 2)); ImageDraw.Draw(rim).polygon([((x - X0) / S * 2, (z - Z0) / S * 2) for x, z in RIM], fill=1)
rim = np.asarray(rim)[::2, ::2] > 0
inside = np.zeros((H, W), bool)
for j in range(grid['nz'] - 1):
    for i in range(grid['nx'] - 1):
        x, z = grid['x0'] + i * st, grid['z0'] + j * st
        if X0 <= x and x + st <= X1 and Z0 <= z and z + st <= Z1:
            a, b, n = int((x - X0) / S), int((z - Z0) / S), int(st / S)
            if rim[b:b + n + 1, a:a + n + 1].mean() > 0.5:
                cells.append(j * (grid['nx'] - 1) + i)
                inside[b:b + n + 1, a:a + n + 1] = True
depth = ndi.distance_transform_edt(np.pad(inside, 1))[1:-1, 1:-1] * S - S
weight = np.clip(depth / np.where(gz < 112, 8, 5), 0, 1); weight = weight * weight * (3 - 2 * weight)

# ---------------------------------------------------------------- the points
P = np.load(SRC + 'points.npz')['p']
P = P[(P[:, 0] > X0) & (P[:, 0] < X1 - S) & (P[:, 1] > Z0) & (P[:, 1] < Z1 - S) & (P[:, 3] != 7)]
at = np.rint((P[:, 1] - Z0) / S).astype(int) * W + np.rint((P[:, 0] - X0) / S).astype(int)
def gather(sel, f, start):
    a = np.full(W * H, start, float); f.at(a, at[sel], P[sel, 2]); a = a.reshape(H, W)
    bad = a == start
    r, c = ndi.distance_transform_edt(bad, return_distances=False, return_indices=True)
    return a[r, c]
cls = P[:, 3]
# The laser takes the deck of the viaduct for ground: under it the slope is drawn from both its sides.
SPAN = [(287, 250.8), (294, 253.6), (301.1, 257.1), (306, 262.9), (308.6, 270.5), (308.2, 277.7), (303.8, 285.6), (296.6, 290.9), (286, 296.8)]
under = np.zeros(len(P), bool)
for (ax, az), (bx, bz) in zip(SPAN, SPAN[1:]):
    l2 = (bx - ax) ** 2 + (bz - az) ** 2; q = np.clip(((P[:, 0] - ax) * (bx - ax) + (P[:, 1] - az) * (bz - az)) / l2, 0, 1)
    under |= np.hypot(P[:, 0] - ax - (bx - ax) * q, P[:, 1] - az - (bz - az) * q) < 6.2
cls[under & (P[:, 2] > 21)] = 6
soil = ndi.median_filter(gather(cls == 2, np.minimum, 1e9), 3)
hard = ndi.median_filter(gather(~np.isin(cls, [3, 4, 5]), np.minimum, 1e9), 3)
top = gather(~np.isin(cls, [3, 4, 5]), np.maximum, -1e9)
leaf = gather(np.ones(len(P), bool), np.maximum, -1e9)

T, O = polar(gu, gv)
O[np.hypot(gu, gv) > 60] = 99     # far from the ellipse its normals are of no use
# How far the face of the podium stands from the ellipse, read off the profiles
FACE = [(0, 0.8), (55, 0.8), (72, 0.5), (90, 0.3), (104, 0.4), (130, 0.6), (163, 0.8), (178, 0.7), (192, 0.5), (200, 0.2), (224, 0.0), (232, -0.2), (245, -0.5), (260, -0.8), (280, -0.9), (300, 0.0), (315, 0.5), (328, 0.8), (360, 0.8)]
face = np.interp(T, *zip(*FACE))
CORE = [(-23, -33.2), (16.8, -28.7), (27.5, -28), (38.4, -30), (39.6, -30), (40.2, 26), (31, 33), (26, 41), (8, 43), (-6, 43), (-22, 38), (-35, 27), (-52, 22), (-56, 13), (-56, -10), (-48, -14), (-44, -12), (-30, -27)]
core = mask(CORE, True)
G = np.where(core, hard, soil)
G = np.where(core, ndi.median_filter(G, 3), ndi.gaussian_filter(G, 1.6))
span = line(SPAN, 13) & ~core; blur = np.where(span, ndi.gaussian_filter(G, 12), G); G = np.where(span, ndi.gaussian_filter(blur, 3), G)

# Via Augusta and the bend of Carrer de William J. Bryan end at a wall, nine metres over the park: each side from its own points
EDGE = [(267.4, 147.5), (270.2, 147.8), (272.3, 147.3), (275.9, 145.1), (278.7, 141.3), (280.2, 135.8), (280.5, 130.4), (280.0, 124.7), (278.2, 119.5), (280.6, 118.0), (284.7, 115.7), (290.6, 113.2), (352.1, 92.4)]
street = mask(EDGE + [(352.1, 60), (240, 60), (240, 147.5)])
def level(sel, sigma):
    a, n = np.zeros(W * H), np.zeros(W * H); np.add.at(a, at[sel], P[sel, 2]); np.add.at(n, at[sel], 1); a, n = a.reshape(H, W), n.reshape(H, W)
    f = [ndi.gaussian_filter(q, k) for k in (sigma, sigma * 5) for q in (a, n)]
    return np.where(f[1] > 1e-3, f[0] / np.maximum(f[1], 1e-9), f[2] / np.maximum(f[3], 1e-9))
upper, on_street = np.isin(cls, [2, 12]) & (P[:, 2] > 42.2) & (P[:, 2] < 46), street.ravel()[at]
near_edge = line(EDGE, 24) & ~((gz > 147) & (gx < 268.5))
G = np.where(street & (gx > 262), level(upper & on_street, 4), np.where(near_edge & ~street, level((cls == 2) & ~on_street & (P[:, 2] < 43), 1.6), G))
# Under the trees of the carrer the road runs on: its own height, carried across to the bars
bend = (gz > 147) & (gz < 246) & (gx < np.interp(gz, [147, 156, 166, 182, 217, 235, 246], [267.4, 266.9, 267, 268, 272, 277, 286])); G = np.where(bend, old_at(gx, gz), G)

# The lane of the steps: where masts and wires hid it the ground beside it was taken; its own points give one height every half metre
LANE = [(367.1, 123.9), (380.6, 161.7), (408.6, 207.5), (421, 229.5)]
for a, b in zip(LANE, LANE[1:]):
    l = math.hypot(b[0] - a[0], b[1] - a[1]); d = ((b[0] - a[0]) / l, (b[1] - a[1]) / l)
    ps, po = (P[:, 0] - a[0]) * d[0] + (P[:, 1] - a[1]) * d[1], (P[:, 1] - a[1]) * d[0] - (P[:, 0] - a[0]) * d[1]
    m = (abs(po) < 1.4) & (ps > -1) & (ps < l + 1) & ~np.isin(cls, [3, 4, 5]); n = int(l * 2) + 1
    y = np.array([np.percentile(P[m & (abs(ps - k / 2) < 0.5), 2], 30) if (m & (abs(ps - k / 2) < 0.5)).sum() > 3 else np.nan for k in range(n)])
    y = np.interp(np.arange(n), np.where(~np.isnan(y))[0], y[~np.isnan(y)]); y = ndi.gaussian_filter1d(ndi.median_filter(y, 9), 1.5, mode='nearest')
    gs, go = (gx - a[0]) * d[0] + (gz - a[1]) * d[1], (gz - a[1]) * d[0] - (gx - a[0]) * d[1]
    on_lane = (gs >= 0) & (gs <= l) & (abs(go) < 2.8); want = np.interp(gs, np.arange(n) / 2, y); G[on_lane] = want[on_lane]

# ---------------------------------------------------------------- what is built on it by hand: the ground goes under it
LEVEL = {}
def flat(m, h):
    G[m] = h if np.isscalar(h) else h[m]
arena = O < face + 0.12
sand = np.interp(gu, [-30, 0, 9, 19], [12.13, 11.95, 11.93, 11.8])
sand = np.where(gv > 13.2, np.minimum(sand, 11.9), sand)
flat(arena, sand)
# Drain between the kerb and the podium
flat((O > face - 0.75) & (O < face + 0.3) & (T > 62) & (T < 172), 11.3 * np.ones_like(G))

PITS = [  # u0, u1, v0, v1, floor there and here along u
    (-28.2, -13.4, -1.4, 1.9, 9.4, 8.9), (-13.5, -2.0, -4.4, 1.9, 8.9, 8.5), (-2.1, 12.4, -4.4, 0.4, 8.5, 8.6), (12.3, 14.2, -1.4, 0.4, 8.7, 8.8), (0.1, 3.0, -18.1, -4.3, 8.75, 8.75),
    (2.0, 3.2, 13.3, 20.6, 9.2, 9.2), (14.9, 18.9, -1.5, 0.8, 9.2, 9.3), (19.9, 23.3, -1.5, 1.4, 9.7, 9.8), (25.2, 31.0, -1.4, 1.8, 9.4, 9.4)]
# The church: floors, then its walls stand on them
for u0, u1, v0, v1, h in [(0, 19, 3, 10, 12.35), (19, 24, 3, 10, 11.9), (-2, 13, 12, 20.3, 11.45), (25, 32, -4.2, 3, 11.8), (33, 39, 3.4, 9.6, 13.05), (33.2, 38.4, -5, 2, 12.1), (35.4, 39, 11, 16.8, 15.0)]:
    flat(box(u0, u1, v0, v1), h)
flat(box(14, 24, 11.6, 19) & (O < 0.6), 11.2)
trans = box(23.6, 32.2, 2.8, 17)
flat(trans, np.where((gu - 26) * 8 + (gv - 12) * 5.4 > 0, 13.3, 11.5) * np.ones_like(G))
for u0, u1, v0, v1, a, b in PITS:
    flat(box(u0 - 0.3, u1 + 0.3, v0 - 0.3, v1 + 0.3), a + (b - a) * np.clip((gu - u0) / (u1 - u0), 0, 1))     # their edges are built
# West gate: the way in rises through the tunnel to the yard outside
flat(box(-57, -34, -0.9, 2.5), np.interp(-gu, [35, 48, 56], [12.2, 13.6, 15.4]))
flat(box(-36, -29, -2.4, 3.6), 12.2)

# The rings of seats: borders outwards from the podium, and what the laser saw between them
ROWS = [0.75, 2.0, 2.95, 4.45, 5.0] + [round(5.0 + 0.86 * k, 2) for k in range(1, 11)] + [14.1, 14.9, 15.6, 16.3, 17.1, 17.9, 18.7, 19.6, 20.4, 21.2, 22.0, 22.8, 23.6]
TS = np.arange(60, 236.01, 1.0)
Pu, Pv = local(P[:, 0], P[:, 1]); near = (np.hypot(Pu, Pv) < 62) & ~np.isin(cls, [3, 4, 5]); Pt, Po = polar(Pu[near], Pv[near]); Py = P[near, 2]
seats = np.full((len(ROWS) - 1, len(TS)), np.nan)
for i, t in enumerate(TS):
    m = abs(Pt - t) < 1.1
    for r in range(len(ROWS) - 1):
        pad = 0.12 if r != 3 else 0.02
        q = Py[m & (Po > ROWS[r] + pad) & (Po < ROWS[r + 1] - pad)]
        q = q[q > 13.2]
        if len(q) > 2: seats[r, i] = np.percentile(q, 55)
have = ~np.isnan(seats)
seats = seats[tuple(ndi.distance_transform_edt(~have, return_distances=False, return_indices=True))]
seats = ndi.median_filter(seats, (1, 3))
def there(r, t):
    u, v = ring(t, (ROWS[r] + ROWS[r + 1]) / 2)
    if -4.6 < u < 4.5 and 23.4 < v < 30.6: return False          # the great arch and its platform
    if u > (15.3 if r > 3 else 13.2) or (v < -10 and u > -23): return False
    if -2.4 < v < 3.6 and u > -35.6: return False                  # the west gate
    if r >= 15 and t >= 184 or r >= 16 and 117 < t < 150 or r >= 18 and not 150 <= t <= 171 or r >= 22 and not 153 <= t <= 169: return False
    return t <= (235 if r < 3 else 229)
on = np.array([[there(r, t) for t in TS] for r in range(len(ROWS) - 1)])
ri = np.searchsorted(ROWS, O) - 1; ti = np.rint(T - TS[0]).astype(int); ok = (ri >= 0) & (ri < len(ROWS) - 1) & (ti >= 0) & (ti < len(TS))
rows_on = np.zeros(G.shape, bool); rows_on[ok] = on[ri[ok], ti[ok]]
rows_on = ndi.binary_erosion(rows_on, iterations=1)
flat(rows_on, ndi.minimum_filter(G, 5) - 1.4)
flat(box(-48, -34, -0.9, 2.5), np.interp(-gu, [35, 48, 56], [12.2, 13.6, 15.4]))
# Behind the seats and in the west yard the laser left stumps of masonry that is built here, and single stones: the earth without them
hind = (O > 13) & (O < 32) & (T > 95) & (T < 184) & (gv > 0) & ~rows_on
yard = (gu < -34) & (gu > -76) & (gv > -30) & (gv < 26) & (O > 14) & ~rows_on
plain = ndi.gaussian_filter(ndi.grey_opening(G, 11), 2.0)
foot = ndi.minimum_filter(plain, 9)
G = np.where(hind & ndi.binary_dilation(rows_on, iterations=6), foot, np.where(hind | yard, plain, G))
flat(box(-48, -34, -0.9, 2.5), np.interp(-gu, [35, 48, 56], [12.2, 13.6, 15.4]))
# The platform behind the great arch, and the way through it to the sea
flat(box(-4.5, 4.4, 23.6, 40), 16.1)
vault = {'u': [-4.6, 4.5], 'v': [30.4, 37.4], 'floor': 16.1, 'crown': 19.9}

G = G * weight + old_at(gx, gz) * (1 - weight)

# ---------------------------------------------------------------- walls: from a to b (u, v), thick, foot; their tops as the laser saw them
LOW = {'lane': 45, 'garden': 25, 'ledge_s': 15, 'terrace2': 85, 'stair': 85, 'office': 60}
def crest(a, b, thick, step=0.5, q=70):
    l = math.hypot(b[0] - a[0], b[1] - a[1]); n = max(1, round(l / step)); d = ((b[0] - a[0]) / l, (b[1] - a[1]) / l)
    s = (Pu - a[0]) * d[0] + (Pv - a[1]) * d[1]; o = -(Pu - a[0]) * d[1] + (Pv - a[1]) * d[0]
    m = (abs(o) < thick * 0.42) & ~np.isin(cls, [3, 4, 5]); out = []
    for i in range(n):
        y = P[m & (s > l * i / n) & (s < l * (i + 1) / n), 2]
        out.append(round(float(np.percentile(y, q)), 2) if len(y) > 1 else None)
    good = [v for v in out if v is not None]
    return [v if v is not None else (min((abs(i - j), w) for j, w in enumerate(out) if w is not None)[1] if good else 0) for i, v in enumerate(out)]

WALLS = [  # name, a, b, thick, foot, skin, openings [s0, s1, foot, crown, head]
    ('nave_n', (0, 2.3), (25.2, 2.3), 1.8, 8.4, 'ashlar', []),
    ('ledge_n', (-2, 0.85), (14.3, 0.85), 1.1, 8.2, 'ashlar', []),
    ('front', (-1.0, 0.3), (-1.0, 12.1), 1.9, 8.2, 'ashlar', []),
    ('nave_s', (0, 10.85), (25.4, 10.85), 1.8, 10.8, 'ashlar', [[2.9, 3.9, 14.0, 16.2, 'flat'], [20.6, 21.6, 13.4, 16.3, 'round']]),
    ('ledge_s', (-1.6, 12.4), (17, 12.4), 1.3, 11, 'ashlar', []),
    ('trans_w', (24.3, -5.1), (24.3, 3.2), 1.9, 9, 'ashlar', []),
    ('trans_n', (25.2, -4.6), (32, -4.6), 1.2, 9, 'ashlar', []),
    ('trans_e', (32.7, -5.2), (32.7, 3.9), 1.9, 9, 'ashlar', [[2.5, 5.6, 13.0, 17.3, 'round'], [7.0, 7.9, 11.6, 13.9, 'flat']]),
    ('apse_n', (33.6, 2.75), (38.4, 2.75), 1.7, 11.5, 'ashlar', [[1.7, 2.4, 17.4, 18.2, 'flat']]),
    ('apse_s', (32, 10.1), (39.2, 10.1), 1.6, 11.5, 'ashlar', []),
    ('south_w', (24.6, 11.8), (24.6, 18.3), 1.8, 10.8, 'ashlar', []),
    ('south_s', (25.5, 17.45), (39.2, 17.45), 1.6, 12.5, 'ashlar', []),
    ('south_e', (33.6, 11), (33.6, 16.7), 3.4, 12.5, 'ashlar', [[1.6, 3.6, 13.4, 17.6, 'niche']]),
    ('stub', (32.4, 5.8), (32.4, 8.6), 1.4, 12.5, 'ashlar', []),
    ('tank_w', (14.55, -3.4), (14.55, 0.4), 0.7, 9, 'blocks', []), ('tank_n', (14.9, -3.05), (19, -3.05), 0.7, 9, 'blocks', []), ('tank_e', (19.35, -3.4), (19.35, 1.4), 0.7, 9, 'blocks', []),
    ('chancel', (13.9, 4), (13.9, 9.7), 0.8, 12, 'blocks', []), ('chord', (18.9, 3.6), (18.9, 9.7), 0.7, 11.6, 'blocks', []),
    # the piers of the west gate outside
    ('pier_a', (-51.8, -8.2), (-51.8, -5.9), 6.8, 15.6, 'ashlar', []), ('pier_b', (-53.8, -3.5), (-53.8, -0.85), 3.1, 13.6, 'ashlar', []), ('pier_b2', (-50.1, -2.4), (-50.1, -0.85), 4.2, 13.4, 'ashlar', []),
    ('pier_c', (-53.6, 2.45), (-53.6, 5.7), 3.6, 13.6, 'ashlar', []), ('pier_c2', (-49.9, 2.45), (-49.9, 4.9), 3.8, 13.4, 'rubble', []), ('pier_d', (-51.6, 7.4), (-51.6, 9.8), 6, 16.4, 'ashlar', []),
    # end wall of the seats over the great arch, with its stair
    ('stair', (15.4, 24.2), (16.9, 35), 0.8, 14.5, 'rubble', []),
    # the retaining wall under the lane, and those of the two terraces on the land side
    ('lane', (39.3, -31), (39.6, 11), 1.5, 11.5, 'rubble', []), ('lane2', (39.6, 11), (40.3, 32), 1.0, 14, 'rubble', []),
    ('office', (-6, -41.9), (16.6, -38.2), 0.5, 21.8, 'concrete', []), ('garden', (17.8, -40.2), (38.6, -31.2), 0.5, 22, 'brick', []),
    ('terrace', (-22.6, -32.8), (27.4, -27.9), 0.7, 17.0, 'rubble', []), ('terrace2', (-20.6, -29.7), (6, -26.9), 0.8, 15.4, 'rubble', []), ('cut', (-22.7, -32.6), (-22.9, -19.5), 0.6, 13.5, 'rubble', []),
]
walls = []
# The podium all round: its top just behind the face
POD = [t for t in range(60, 346, 2)]
podium = []
for t in POD:
    f = np.interp(t, *zip(*FACE)); q = Py[(abs(Pt - t) < 1.3) & (Po > f + 0.05) & (Po < f + 0.8)]; q = q[q > 12.9]
    podium.append(round(float(np.percentile(q, 60)), 2) if len(q) > 2 else None)
for name, a, b, thick, foot, skin, holes in WALLS:
    walls.append({'n': name, 'a': a, 'b': b, 'w': thick, 'foot': foot, 'top': crest(a, b, thick, q=LOW.get(name, 70)), 'skin': skin, 'holes': holes})

# The laser saw the walls as ground: it is taken down where they stand, and on their lower side to the level beside them.
def beside(a, b, o):
    l = math.hypot(b[0] - a[0], b[1] - a[1]); d = ((b[0] - a[0]) / l, (b[1] - a[1]) / l); q = np.linspace(0.5, l - 0.5, 40)
    x, z = world(a[0] + d[0] * q - d[1] * o, a[1] + d[1] * q + d[0] * o)
    return G[np.clip(((z - Z0) / S).round().astype(int), 0, H - 1), np.clip(((x - X0) / S).round().astype(int), 0, W - 1)]
CLEAR = G.copy()
for name, a, b, thick, foot, skin, holes in WALLS:
    l = math.hypot(b[0] - a[0], b[1] - a[1]); d = ((b[0] - a[0]) / l, (b[1] - a[1]) / l)
    along, off = (gu - a[0]) * d[0] + (gv - a[1]) * d[1], (gv - a[1]) * d[0] - (gu - a[0]) * d[1]
    k = np.clip((along / l * 39).round().astype(int), 0, 39); lo, hi = beside(a, b, -thick / 2 - 0.7), beside(a, b, thick / 2 + 0.7)
    low, retains = ndi.minimum_filter1d(np.minimum(lo, hi), 3), np.median(np.abs(lo - hi)) > 0.9
    side = np.where(np.median(lo) < np.median(hi), -off, off)
    reach = (side < thick / 2 + 0.45) & (side > (-thick / 2 + 0.3 if retains else -thick / 2 - 0.45))
    m = reach & (along > (0 if retains else -0.3)) & (along < l + (0 if retains else 0.3))
    CLEAR[m] = np.minimum(CLEAR[m], np.maximum(low[k][m], foot + 0.3))
way = box(-57, -47.5, -1.2, 2.8); CLEAR[way] = np.interp(-gu, [48, 56], [13.6, 15.4])[way]
G = CLEAR * weight + G * (1 - weight)

# ---------------------------------------------------------------- what the ground is made of
K = np.full(G.shape, KINDS.index('lawn'), np.uint8)
def paint(kind, m): K[m] = KINDS.index(kind)
def runs(kind, pts, width): paint(kind, line(pts, width))
paint('earth', gz > 176); paint('earth', (gx < 297) & (gz < 172)); paint('gravel', mask([(279, 118), (293, 114), (300, 127), (300, 145), (296, 156), (286, 167), (272, 168), (270, 146), (280, 141), (281, 128)]))
paint('earth', mask([(346, 121), (366, 121), (376, 160), (352, 163), (347, 147)])); paint('rock', mask([(350, 146), (354, 141), (361, 129), (367, 134), (367, 146), (362, 152), (352, 150)]))
paint('path', mask([(298, 111), (308, 109.5), (312, 114), (305, 118), (299, 119)])); runs('path', [(309, 113), (317.5, 129.5), (321, 134.5), (333, 158)], 3.4)
paint('path', np.hypot(gx - 321, gz - 134.6) < 4.6); paint('path', mask([(329, 157), (338.3, 154.6), (343.5, 163.5), (340, 167), (337, 172), (331, 168), (327.5, 163.5)]))
for q, w in [([(324, 131), (341, 109)], 1.9), ([(310.6, 130.6), (315, 128), (320, 121), (327, 118), (336.5, 117.6), (343.5, 119), (349.5, 114.7)], 1.3), ([(329, 143), (334, 140), (337.6, 135), (345, 127)], 1.3), ([(304.7, 161), (310.6, 157), (315, 149.4), (322, 143.5)], 1.3),
             ([(335.1, 160.7), (321.7, 163.3), (313.8, 163.4), (309.8, 165.3), (306.8, 167.8), (304.6, 173.2), (303.9, 176.2), (301, 180.2), (298.1, 180.7), (295.5, 179.4), (294.2, 176.7), (294.9, 173.8), (299.2, 167.5), (304, 162.3)], 1.7), ([(305.7, 136.7), (317, 135.5)], 1.5)]: runs('path', q, w)
RAMP = [(336, 164.8), (321.4, 173.4), (307.1, 184.3), (297.4, 194.6), (289.9, 207.5), (287.6, 218.9), (287, 230), (287.2, 242)]
runs('concrete', RAMP, 5); runs('concrete', [(338, 170), (342, 168.3), (354.9, 167.8), (356.5, 172.5), (350, 177), (342.2, 180.4), (331, 189)], 4.6)
runs('concrete', [(336, 165), (358, 165.3), (379, 164.5)], 2.6)
paint('ruin', core); paint('gravel', mask([(-23, -33), (17, -28.5), (18, -40), (8, -41), (-10, -41), (-28, -38), (-52, -24), (-56, -12), (-46, -12), (-43, -16)], True))
paint('gravel', mask([(17, -28.7), (27.4, -27.8), (22, -33), (18, -40)], True)); paint('rock', mask([(-20, -27.5), (6, -26.5), (18, -28.2), (27.6, -27.7), (18, -38), (38.4, -31), (38.4, -20), (26, -18.5), (15, -19.6), (-20, -20.4)], True))
paint('earth', mask([(-6, 38), (-22, 34), (-34, 26), (-50, 18), (-60, 24), (-40, 46), (-10, 47)], True)); paint('gravel', mask([(-22, -33), (6, -30), (6, -27.5), (-20.4, -30)], True))
paint('sand', arena); paint('ruin', (O > -0.7) & (O < 0.9)); paint('ruin', box(-2, 40, 0, 18.4)); paint('sand', box(25, 39, 3, 17)); paint('sand', box(0, 24, 3.2, 9.9)); paint('sand', box(-4.5, 4.4, 24, 40.5)); paint('gravel', mask([(26, 19), (40, 19), (40, 33), (30, 31)], True))
for u0, u1, v0, v1, *_ in PITS: paint('pit', box(u0 - .3, u1 + .3, v0 - .3, v1 + .3))
paint('earth', box(-62, -47.8, -10, 12)); paint('ruin', box(-56, -35, -1, 2.6)); paint('sand', box(-36, -29, -2.4, 3.6))
runs('lane', [(353.5, 87), (367.1, 123.9), (380.6, 161.7), (408.6, 207.5), (421, 229.5)], 5.2)
# Beyond the walls of the park the streets stay as they were
paint('old', street); paint('old', (gz > 147) & (gx < np.interp(gz, [147, 156, 166, 182, 217, 235, 243, 262], [267.4, 266.9, 267, 268, 272, 277, 284.5, 290])))
lane_e = np.interp(gz, [87, 123.9, 161.7, 207.5, 229.5, 240], [356.6, 370, 383.6, 411.5, 424.5, 431]); paint('old', gx > lane_e)
paint('old', gz > np.interp(gx, [300, 330, 380, 430], [306, 292, 268, 246]))

# Rounded borders instead of the corners of a grid; what is built with a ruler stays as it is
soft_k = np.stack([ndi.gaussian_filter((K == i).astype('f4'), 1.5) for i in range(len(KINDS))]).argmax(0)
K = np.where(np.isin(K, [0, 1, 8]) | np.isin(soft_k, [0, 1, 8]), K, soft_k).astype(np.uint8)

# The viaduct of Carrer de William J. Bryan: its deck for the wheels, the slope under it for the eye
DECK = [(280.1, 247.1), (285.1, 250.0), (294.0, 253.6), (297.6, 255.0), (301.1, 257.1), (303.7, 259.6), (306.0, 262.9), (307.6, 266.4), (308.6, 270.5), (308.5, 274.8), (308.2, 277.7), (307.3, 280.2), (306.1, 282.6), (303.8, 285.6), (301.0, 288.1), (296.6, 290.9), (290, 294.6)]
deck = []
for x, z in DECK:
    m = (np.hypot(P[:, 0] - x, P[:, 1] - z) < 1.6) & np.isin(cls, [2, 6, 12, 1, 8, 75, 76, 77]); q = P[m, 2]
    deck.append([x, z, round(float(np.percentile(q, 60)), 2) if len(q) else None, round(float(G[int((z - Z0) / S), int((x - X0) / S)]), 2)])
print('deck', deck)
# The two gangways of the west yard: their floors as the laser saw them
def floor_of(pts):
    out = []
    for (ax, az), (bx, bz) in zip(pts, pts[1:]):
        n = max(1, round(math.hypot(bx - ax, bz - az) / 1.5)); out += [(ax + (bx - ax) * i / n, az + (bz - az) * i / n) for i in range(n)]
    out.append(pts[-1]); ys = []
    for x, z in out:
        q = P[(np.hypot(P[:, 0] - x, P[:, 1] - z) < 0.7) & ~np.isin(cls, [3, 4, 5]), 2]; ys.append(np.percentile(q, 30) if len(q) > 2 else np.nan)
    ys = np.array(ys); k = ~np.isnan(ys); ys = np.interp(np.arange(len(ys)), np.where(k)[0], ys[k]); ys = ndi.gaussian_filter1d(ndi.grey_opening(ys, 7, mode='nearest'), 1.2, mode='nearest')     # crowns and rails hang over them
    return [[round(x, 2), round(z, 2), round(float(y), 2)] for (x, z), y in zip(out, ys)]
walks = [floor_of([(308.3, 226.5), (303, 237), (301.6, 241), (303.4, 247), (306, 253.5), (315.5, 262)]), floor_of([(311.6, 227), (308.3, 234.5), (305.8, 240), (313, 243)])]
print('walks', walks)

# ---------------------------------------------------------------- trees: crowns of the laser, for the list below
def crowns():
    c = np.where(inside, leaf - soil, 0); c[core] = 0
    veg = np.zeros(W * H); np.add.at(veg, at[np.isin(cls, [4, 5])], 1); c = np.where(ndi.uniform_filter(veg.reshape(H, W), 5) > 0.2, c, 0)
    s = ndi.gaussian_filter(c, 3.2); peaks = np.argwhere((s == ndi.maximum_filter(s, 13)) & (s > 1.6)); out = []
    lab = np.zeros(c.shape, int)
    for n, (j, i) in enumerate(peaks): lab[j, i] = n + 1
    r, q = ndi.distance_transform_edt(lab == 0, return_distances=False, return_indices=True); own = lab[r, q] * (c > 1.2)
    for n, (j, i) in enumerate(peaks):
        m = own == n + 1; hi = float(np.percentile(c[m], 97)) if m.any() else 0
        out.append((round(float(gx[j, i]), 1), round(float(gz[j, i]), 1), round(hi, 1), round(2 * math.sqrt(m.sum() * S * S / math.pi), 1)))
    return out

# ---------------------------------------------------------------- the surface as few triangles
def triangulate(tol, rounds=26):
    use = ndi.binary_dilation(inside, iterations=1) & inside
    ij = np.argwhere(use); xy = ij[:, ::-1].astype(float); val = G[use]; t = tol[use]
    keep = np.zeros(len(ij), bool)
    edge = use & ~ndi.binary_erosion(use)
    keep |= edge[use] & ((ij[:, 0] % 4 == 0) & (ij[:, 1] % 4 == 0)); keep |= (ij[:, 0] % 32 == 0) & (ij[:, 1] % 32 == 0)
    for n in range(rounds):
        tri = Delaunay(xy[keep]); f = LinearNDInterpolator(tri, val[keep]); e = abs(f(xy) - val) / t; e = np.nan_to_num(e)
        worst = np.where(e > 1)[0]
        print(n, keep.sum(), len(worst), round(float(e.max()), 1))
        if len(worst) < 40: break
        s = tri.find_simplex(xy[worst]); order = np.lexsort((-e[worst], s)); s, w = s[order], worst[order]
        first = np.r_[True, s[1:] != s[:-1]]; keep[w[first]] = True
    p = xy[keep]; tri = Delaunay(p); mid = p[tri.simplices].mean(1); ok = inside[np.floor(mid[:, 1]).astype(int), np.floor(mid[:, 0]).astype(int)] & inside[np.ceil(mid[:, 1]).astype(int), np.ceil(mid[:, 0]).astype(int)]
    return np.c_[X0 + p[:, 0] * S, val[keep], Z0 + p[:, 1] * S], tri.simplices[ok]

if __name__ == '__main__':
    tol = np.where(core, 0.2, 0.22); tol[K == KINDS.index('rock')] = 0.2; tol[np.isin(K, [3, 9, 10])] = 0.09; tol[arena] = 0.12; tol[rows_on] = 1.5; tol[depth < 3] = 0.12; tol[span] = 0.5; tol[K == 0] = 0.035; tol[near_edge & (abs(G - ndi.uniform_filter(G, 3)) > 0.3)] = 0.6
    pts, tris = triangulate(tol)
    ride = G.copy(); np.savez_compressed(SRC + 'made.npz', G=G, K=K, core=core, inside=inside, pts=pts, tris=tris)
    q = [p for p in deck if p[2]]
    dd = np.full(G.shape, 1e9); dy = np.zeros(G.shape)
    for (ax, az, ay, _), (bx, bz, by, _) in zip(q, q[1:]):
        l = math.hypot(bx - ax, bz - az); t = np.clip(((gx - ax) * (bx - ax) + (gz - az) * (bz - az)) / l / l, 0, 1); d = np.hypot(gx - ax - (bx - ax) * t, gz - az - (bz - az) * t); m = d < dd
        dd[m] = d[m]; dy[m] = (ay + (by - ay) * t)[m]
    over = dd < 5.2; ride[over] = (dy * weight + old_at(gx, gz) * (1 - weight))[over]
    ride[rows_on] = seats[ri[rows_on], ti[rows_on]]
    tunnel = box(-57, -34, -1.2, 2.8); ride[tunnel] = np.interp(-gu, [35, 48, 56], [12.2, 13.6, 15.4])[tunnel]     # under the seats, not on them
    half = ride[::2, ::2]
    with open(OUT + '.bin', 'wb') as f:
        f.write(np.rint(half * 100).astype('<i2').tobytes()); pad = (-f.tell()) % 4; f.write(b'\0' * pad)
        f.write(np.rint((pts - [X0, 0, Z0]) * 100).astype('<i2').tobytes() + b'\0' * (len(pts) * 6 % 4)); f.write(tris[:, ::-1].astype('<u4').tobytes())
    Image.fromarray(K).save(OUT + '.png')
    trees = crowns(); planted = []
    # One great elm by the ticket hut that the crowns above break into three
    ELM = {(326.5, 181.8), (333.8, 183.0), (329.2, 186.0)}; trees = [t for t in trees if (t[0], t[1]) not in ELM] + [(329.6, 184.6, 12.7, 17)]
    # Read on the orthophoto and in the panoramas, tallness and girth in the points. None: a pergola, an awning, a roof
    KNOWN = [(317, 151.2, 'palm'), (319.8, 143.2, 'palm'), (287.2, 171.2, 'palm'), (348.5, 132, 'pine'), (363.8, 132.5, 'pine'), (350.2, 103.2, 'pine'), (351.5, 99.2, 'pine'),
             (304, 130, 'pepper'), (304.8, 141, 'pepper'), (299.2, 161.5, 'pepper'), (299.5, 163.5, None), (312, 166.5, 'olive'), (315.8, 166.8, 'olive'), (311.5, 170.8, 'olive'), (308.8, 169.8, 'olive'), (352.8, 173, 'olive'), (290.2, 190.5, 'olive'),
             (361.8, 169.2, 'cypress', 14.8, 4.6), (314, 185, 'cypress', 7.2, 1.5), (372.5, 167, 'cypress', 7, 1.3), (296.8, 131.8, None), (362.2, 103.2, None), (293.2, 120.8, None), (294.8, 131.5, None), (275, 207.5, None), (329.6, 184.6, 'great')]
    spots = set()
    for x, z, h, w in trees:
        i, j = int((x - X0) / S), int((z - Z0) / S); told = next((k for k in KNOWN if math.hypot(k[0] - x, k[1] - z) < 1.3), None)
        near_span = min(math.hypot(x - a, z - b) for a, b in SPAN) < 9
        if K[j, i] == 0 or w < 2.2 or h < 1.8 or near_span and h < 9 or w > 12.5 and not told or told and told[2] is None: continue
        if z > 262 and h > 2 * w: continue     # the masts of the railway
        k = told[2] if told else 'pagoda' if x < 286 and h > 6 else 'carob'
        if told and len(told) > 3: x, z, h, w = told[0], told[1], told[3], told[4]
        if (x, z) in spots: continue
        spots.add((x, z))
        if (x, z) == (352.8, 173): x, z = 351.4, 170.9     # its crown hangs over the path, its foot stands beside it
        planted.append([x, z, k, h, w])
    planted.append([312.4, 186.6, 'carob', 4, 4.6]); planted += [[x, z, 'hedge', 1.7, 3.4] for x, z in ((312.6, 194), (312, 197), (311.4, 200), (310.8, 203), (310, 206), (309.2, 209))]; print(sorted({t[2] for t in planted}), [t for t in planted if t[2] in ('palm', 'pine', 'cypress')])
    print('trees', len(planted))
    json.dump({'note': 'made by scripts/landmarks/amphitheatre.py from LiDAR v3 of the ICGC (CC BY 4.0)', 'x0': X0, 'z0': Z0, 'step': 0.5, 'nx': half.shape[1], 'nz': half.shape[0], 'px': S, 'w': W, 'h': H, 'points': len(pts), 'triangles': len(tris), 'cells': cells,
               'axis': [CX, CZ, A, B, TURN], 'rows': ROWS, 'ts': TS.tolist(), 'seats': np.round(seats, 2).tolist(), 'on': on.astype(int).tolist(), 'face': FACE, 'pod': [POD, podium], 'trees': planted, 'walls': walls, 'doors': [round(float(polar(np.array([u]), np.array([v]))[0][0]), 1) for u, v in [(-10.9, 24.6), (-22.7, 20.6), (-31.8, 12.6), (-32.8, -11.6)]], 'vault': vault, 'edge': EDGE, 'walks': walks, 'deck': deck}, open(OUT + '.json', 'w'), separators=(',', ':'))
    json.dump(trees, open(SRC + 'crowns.json', 'w'))
    print(len(pts), len(tris), len(trees)); print(trees)
