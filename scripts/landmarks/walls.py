"""Ground and trees about the Roman walls, from the LiDAR of the ICGC (CC BY 4.0): writes public/city/walls.{json,bin,png} for src/landmarks/walls.js.

python3 scripts/landmarks/walls.py     needs local/landmarks/walls/part1.npz (lidar.py and cut.py there make it from the tiles)
Done: the bastion at the Portal del Roser and the first 80 m of the Passeig Arqueologic; cypresses of the Via de l'Imperi Roma.
"""
import json
import math

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

SRC, OUT = 'local/landmarks/walls/', 'public/city/walls'
X0, Z0, X1, Z1, S = 30, -312, 126, -224, 0.5
W, H = int((X1 - X0) / S) + 1, int((Z1 - Z0) / S) + 1
KINDS = ['old', 'lawn', 'scrub', 'soil', 'ballast', 'asphalt', 'slabs', 'red', 'bike', 'rock', 'sand', 'concrete', 'terrace', 'pale']     # src/landmarks/cover.js
gx, gz = np.meshgrid(X0 + np.arange(W) * S, Z0 + np.arange(H) * S)
grid = json.load(open('public/city/city.json'))['grid']; st = grid['step']
old = np.fromfile('public/city/ground.bin', '<i2').reshape(grid['nz'], grid['nx']) / 100

def old_at(x, z):
    fx, fz = (np.asarray(x) - grid['x0']) / st, (np.asarray(z) - grid['z0']) / st
    i, j = np.floor(fx).astype(int), np.floor(fz).astype(int); u, v = fx - i, fz - j
    a, b, c, d = old[j, i], old[j, i + 1], old[j + 1, i], old[j + 1, i + 1]
    return np.where(u + v < 1, a * (1 - u - v) + b * u + c * v, d + (c - d) * (1 - u) + (b - d) * (1 - v))

def mask(poly, scale=1):
    im = Image.new('L', (W * 4, H * 4)); ImageDraw.Draw(im).polygon([((x - X0) / S * 4, (z - Z0) / S * 4) for x, z in poly], fill=1)
    return np.asarray(im)[::4, ::4] > 0

def along(pts):
    """Metres to a line, and the third number of its points at the nearest place."""
    d, v = np.full(gx.shape, 1e9), np.zeros(gx.shape)
    for a, b in zip(pts, pts[1:]):
        l = math.hypot(b[0] - a[0], b[1] - a[1]); t = np.clip(((gx - a[0]) * (b[0] - a[0]) + (gz - a[1]) * (b[1] - a[1])) / l / l, 0, 1)
        e = np.hypot(gx - a[0] - (b[0] - a[0]) * t, gz - a[1] - (b[1] - a[1]) * t); m = e < d; d[m] = e[m]
        if len(a) > 2: v[m] = (a[2] + (b[2] - a[2]) * t)[m]
    return d, v

# Whole cells of the old terrain; the town side of the great wall keeps its street, the border lies under the wall
RIM = [(36, -262), (32, -238), (34, -226), (42, -220), (50, -229), (56, -237), (64, -245), (92, -269), (110, -283), (114, -300), (114, -308), (84, -308), (70, -296)]
rim = mask(RIM); cells, inside = [], np.zeros((H, W), bool); n = int(st / S)
for j in range(grid['nz'] - 1):
    for i in range(grid['nx'] - 1):
        x, z = grid['x0'] + i * st, grid['z0'] + j * st
        if X0 <= x and x + st <= X1 and Z0 <= z and z + st <= Z1:
            a, b = int((x - X0) / S), int((z - Z0) / S)
            if rim[b:b + n + 1, a:a + n + 1].mean() > 0.5: cells.append(j * (grid['nx'] - 1) + i); inside[b:b + n + 1, a:a + n + 1] = True

P = np.load(SRC + 'part1.npz')['p']; cls = P[:, 3]
q = (P[:, 0] > X0) & (P[:, 0] < X1) & (P[:, 1] > Z0) & (P[:, 1] < Z1) & (cls == 2); Q = P[q]
G = np.full(W * H, 1e9); np.minimum.at(G, np.rint((Q[:, 1] - Z0) / S).astype(int) * W + np.rint((Q[:, 0] - X0) / S).astype(int), Q[:, 2]); G = G.reshape(H, W)
G = G[tuple(ndi.distance_transform_edt(G > 1e8, return_distances=False, return_indices=True))]; G = ndi.median_filter(G, 3)

# Under the great wall the level of the street behind it, so that nothing of the ground shows on either side
GREAT = [(43.2, -226.6), (56.2, -240.5), (63.5, -248), (92, -271.5), (108.8, -285.2), (112.5, -299), (113, -310)]
d, _ = along(GREAT); right = np.zeros(gx.shape, bool); right |= mask(GREAT + [(126, -310), (126, -226)])
G = np.where(right & (d < 6), old_at(gx, gz), G)
# The slope of the bastion and of the outer rampart is built: before its foot the ground outside, behind it the garden
FOOT = [(50.5, -243.8), (41, -253.5), (60, -270), (91, -296), (99, -306)]
d, _ = along(FOOT); within = mask(FOOT + [(113, -306), (109, -285), (92, -271.5), (63.5, -248), (57, -242)])
far = ndi.distance_transform_edt(within, return_distances=False, return_indices=True); outside = ndi.gaussian_filter(np.where(within | (d < 1.2), np.nan_to_num(old_at(gx, gz)), G), 1)
# How far behind its foot the leaning face ends: only there may the garden begin, or it comes through the stone
e, back = along([(50.5, -243.8, 2.3), (41, -253.5, 2.3), (49.3, -260.7, 2.0), (55.3, -265.9, 1.3), (61.5, -271.3, 0.5), (91, -296, 0.4)])
G = np.where(within & (d < back), G[tuple(ndi.distance_transform_edt(within | (d < 0.6), return_distances=False, return_indices=True))], G)
deep = within & (d > 3.6); G = np.where(within & (d >= back) & (d <= 3.6), G[tuple(ndi.distance_transform_edt(~deep, return_distances=False, return_indices=True))], G)
# The way in: steps, the gate, and a vault under the garden; it comes out where the laser sees the path again
WAY = [(51.5, -240.6, 60.0), (54.4, -243.6, 60.75), (57.6, -246.2, 61.3), (62.6, -250.8, 62.0)]
d, y = along(WAY); G = np.where(d < 1.7, y, G)

edge = ndi.distance_transform_edt(np.pad(inside, 1))[1:-1, 1:-1] * S - S; w = np.clip(edge / 3, 0, 1); w = w * w * (3 - 2 * w)
G = G * w + old_at(gx, gz) * (1 - w)

K = np.zeros((H, W), np.uint8)
def paint(kind, m): K[m] = KINDS.index(kind)
paint('lawn', inside & (along(FOOT)[0] < 5))
# The square keeps the paving of the town where the old picture has it; its dark shadows of the photograph become slabs too
town = Image.open('public/city/ground.webp').convert('RGB'); f = town.size[0] / ((grid['nx'] - 1) * st); T = np.asarray(town)
paved = T[np.clip(((gz - grid['z0']) * f).astype(int), 0, T.shape[0] - 1), np.clip(((gx - grid['x0']) * f).astype(int), 0, T.shape[1] - 1)][..., :2].max(-1) > 110
paint('slabs', mask([(28, -258), (41, -253.5), (50.5, -243.8), (57, -241), (46, -227), (30, -227)]) & ~paved); paint('lawn', within)
d, _ = along([(57, -245.7), (62.6, -250.8), (67, -257.5), (80, -269), (89.5, -282), (94, -291), (95, -308)]); paint('slabs', within & (d < 2.6))
d, _ = along([(43.5, -253.8), (61, -269), (91.5, -294), (100, -304)]); paint('pale', within & (d < 2.2)); paint('soil', right & within)
K[right & ~within & (along(GREAT)[0] > 1)] = 0; K[~inside] = 0

# ---------------------------------------------------------------- the cypresses of the promenade
def crowns(poly, kind, low, thin):
    s = 0.25; x0, x1 = min(p[0] for p in poly), max(p[0] for p in poly); z0, z1 = min(p[1] for p in poly), max(p[1] for p in poly); w, h = int((x1 - x0) / s) + 1, int((z1 - z0) / s) + 1
    m = (P[:, 0] > x0) & (P[:, 0] < x1) & (P[:, 1] > z0) & (P[:, 1] < z1) & np.isin(cls, [3, 4, 5]); R = P[m]
    a = np.zeros(w * h); np.maximum.at(a, ((R[:, 1] - z0) / s).astype(int) * w + ((R[:, 0] - x0) / s).astype(int), R[:, 2] - old_at(R[:, 0], R[:, 1])); a = ndi.grey_closing(a.reshape(h, w), 3); a[a < 2.5] = 0
    im = Image.new('L', (w, h)); ImageDraw.Draw(im).polygon([((x - x0) / s, (z - z0) / s) for x, z in poly], fill=1); a *= np.asarray(im)
    f = ndi.gaussian_filter(a, 2.4); top = np.argwhere((f == ndi.maximum_filter(f, 11)) & (f > 1.5)); lab = np.zeros(a.shape, int)
    for k, (j, i) in enumerate(top): lab[j, i] = k + 1
    own = lab[tuple(ndi.distance_transform_edt(lab == 0, return_distances=False, return_indices=True))] * (a > 0); out = []
    for k, (j, i) in enumerate(top):
        m = own == k + 1; hi = float(np.percentile(a[m], 97)); wide = 2 * math.sqrt(m.sum() * s * s / math.pi)
        if hi > low and thin < wide < 8: out.append([round(float(x0 + i * s), 1), round(float(z0 + j * s), 1), kind, round(min(hi, 15.5), 1), round(wide, 1)])
    return out
PROM = [(-112, -122), (-104, -136), (-64, -160), (-12, -193), (8, -208), (17, -224), (27, -216), (12, -199), (-14, -182), (-34, -174), (-58, -158), (-88, -139)]
GARDEN = [(46, -252), (58, -250), (68, -258), (90, -274), (104, -287), (107, -303), (92, -303), (62, -272)]
trees = crowns(PROM, 'cypress', 6, 1.5) + crowns(GARDEN, 'carob', 2.6, 1.6)
trees = [t[:2] + ['cypress'] + t[3:] if t[3] > 7.5 and t[2] == 'carob' else t for t in trees]; print('trees', len(trees), trees)

json.dump({'note': 'made by scripts/landmarks/walls.py from LiDAR v3 of the ICGC (CC BY 4.0)', 'x0': X0, 'z0': Z0, 'step': S, 'nx': W, 'nz': H, 'px': S, 'cells': cells, 'trees': trees, 'promenade': PROM, 'garden': GARDEN}, open(OUT + '.json', 'w'), separators=(',', ':'))
np.rint(G * 100).astype('<i2').tofile(OUT + '.bin'); Image.fromarray(K).save(OUT + '.png')
print(len(cells), 'cells', G[inside].min(), G[inside].max())
c = np.clip((G - 57) / 16, 0, 1) * 255; v = np.dstack([c, c * 0.8 + K * 12, 255 - c]).clip(0, 255).astype('u1'); v[~inside] //= 3; Image.fromarray(v).resize((W * 6, H * 6), 0).save(SRC + 'ground.png')
