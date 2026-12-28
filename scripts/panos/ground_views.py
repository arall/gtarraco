"""Top views of the ground for reading paving: from the panoramas (full size) and the sharp orthophoto of the ICGC.

Private use only: all of it stays in local/ortho and local/full.
"""
import math
import os
import sys

import numpy as np
from PIL import Image

import icgc
import views

Image.MAX_IMAGE_PIXELS = None
WMS = ('https://geoserveis.icgc.cat/servei/catalunya/orto-local/wms?service=WMS&version=1.1.1&request=GetMap'
       '&layers=orto-local-rgb-vigents&styles=&srs=EPSG:25831&format=image/jpeg')
world = None

def town():
    global world
    world = world or views.World(real=True)
    return world

class Axis:
    """A straight street: `s` metres along it, `t` metres to its right hand (seen towards b)."""
    def __init__(self, a, b):
        self.a, self.b = np.array(a, float), np.array(b, float)
        self.len = float(np.hypot(*(self.b - self.a)))
        self.d = (self.b - self.a) / self.len
        self.n = np.array([-self.d[1], self.d[0]])

    def xz(self, s, t):
        s, t = np.asarray(s, float)[..., None], np.asarray(t, float)[..., None]
        p = self.a + s * self.d + t * self.n
        return p[..., 0], p[..., 1]

    def st(self, x, z):
        p = np.stack([np.asarray(x, float), np.asarray(z, float)], -1) - self.a
        return p @ self.d, p @ self.n

def pano(i):
    w = town()
    path = 'local/full/' + w.file[i]
    if not os.path.exists(path):
        os.makedirs('local/full', exist_ok=True)
        data = icgc.get(f"{icgc.BASE}files/{icgc.FOLDER}/{w.info[i]['folder']}/{w.file[i]}")
        open(path + '.part', 'wb').write(data)
        os.rename(path + '.part', path)
    return np.asarray(Image.open(path).convert('RGB'))

def ray(im, dx, dy, dz):
    import cv2
    h, w = im.shape[:2]
    col = ((np.arctan2(dx, -dz) - views.TURN) / (2 * math.pi) + 0.5) * w
    row = (0.5 - np.arctan2(dy, np.hypot(dx, dz)) / math.pi) * h
    return cv2.remap(im, col.astype(np.float32) % w, row.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)

def plan(axis, i, s0, s1, t0, t1, px=0.02, lift=0.0):
    """The ground seen from straight above by panorama i; s to the right, t downwards."""
    w = town()
    s, t = np.meshgrid(np.arange(s0, s1, px) + px / 2, np.arange(t0, t1, px) + px / 2)
    x, z = axis.xz(s, t)
    e = w.eye[i]
    return ray(pano(i), x - e[0], w.height(x, z) + lift - e[1], z - e[2])

def ortho(x0, z0, x1, z1, px=0.05):
    path = f'local/orto/{x0:.0f}_{z0:.0f}_{x1:.0f}_{z1:.0f}_{px * 100:.0f}.jpg'
    if not os.path.exists(path):
        os.makedirs('local/orto', exist_ok=True)
        E0, N1 = 353450 + x0, 4553150 - z0
        E1, N0 = 353450 + x1, 4553150 - z1
        open(path, 'wb').write(icgc.get(f'{WMS}&width={round((x1 - x0) / px)}&height={round((z1 - z0) / px)}&bbox={E0},{N0},{E1},{N1}'))
    return np.asarray(Image.open(path).convert('RGB'))

def eyes(axis, reach=45, before=20):
    w = town()
    s, t = axis.st(w.eye[:, 0], w.eye[:, 2])
    near = [i for i in range(len(s)) if -before < s[i] < axis.len + before and abs(t[i]) < reach]
    return sorted((round(float(s[i]), 1), round(float(t[i]), 1), i) for i in near)


# The car carries its camera this high over the road. The terrain model is up to 0.3 m off, so trust the car.
CAMERA = 2.12

def mosaic(axis, s0, s1, t0, t1, px=0.02, far=13.0, skip=(), only=None, lift=None, slope=False, row=(-2.5, 2.5)):
    """Every spot from the nearest panorama that is not right above it (the car hides 1.6 m).
    `lift(s, t)` tells how high a spot lies over the road; without it all is as high as the road.
    `slope`: the road falls as the camera of the car did, for streets on a hill; `row`: the t of the cameras that count for it.
    Where two roadways lie at different heights each has to be read with its own row."""
    w = town()
    s, t = np.meshgrid(np.arange(s0, s1, px) + px / 2, np.arange(t0, t1, px) + px / 2)
    x, z = axis.xz(s, t)
    y = lift(s, t) if lift else np.zeros(s.shape)
    near = eyes(axis)
    if slope:
        run = [(es, w.eye[i][1]) for es, et, i in near if row[0] < et < row[1]]
        y = y + np.interp(s, *np.array(run).T)
    best = np.full(s.shape, 1e9)
    out = np.zeros(s.shape + (3,), np.uint8)
    for es, et, i in near:
        if i in skip or (only and i not in only) or not (s0 - far < es < s1 + far and t0 - far < et < t1 + far):
            continue
        d = np.hypot(s - es, t - et)
        d = np.where(d < 2.2, 50 + d, d)
        if slope:  # in the narrow streets the car itself is in the way behind the camera
            d = np.where((s - es < 0) & (s - es > -5.8) & (abs(t - et) < 1.75), 50 + d, d)
        m = (d < best) & (d < far + 50)
        if m.sum() < 500:
            continue
        e = w.eye[i]
        rows, cols = np.where(m)
        a, b, c, d1 = rows.min(), rows.max() + 1, cols.min(), cols.max() + 1
        im = ray(pano(i), (x - e[0])[a:b, c:d1], (y - (e[1] if slope else 0) - CAMERA)[a:b, c:d1], (z - e[2])[a:b, c:d1])
        mm = m[a:b, c:d1]
        out[a:b, c:d1][mm] = im[mm]
        best[m] = d[m]
    return out

def ruled(im, s0, t0, px, step=1.0):
    """Rulers in metres along the top and the left side."""
    from PIL import ImageDraw
    im = Image.fromarray(im)
    d = ImageDraw.Draw(im)
    w, h = im.size
    for k in range(math.ceil(s0 / step), int((s0 + w * px) / step) + 1):
        u = (k * step - s0) / px
        d.line([u, 0, u, 10], fill=(255, 255, 0), width=2)
        d.text((u + 3, 1), f'{k * step:g}', fill=(255, 255, 0))
    for k in range(math.ceil(t0 / step), int((t0 + h * px) / step) + 1):
        v = (k * step - t0) / px
        d.line([0, v, 10, v], fill=(255, 0, 255), width=2)
        d.text((12, v - 6), f'{k * step:g}', fill=(255, 0, 255))
    return im

RAMBLA = Axis((-270, 28), (-103, 139))
MAJOR = Axis((227.7, -158.3), (259.8, -207.7))
MERCERIA = Axis((264.6, -205.4), (303.7, -181.3))
CALDERERS = Axis((267.1, -125.5), (303.7, -181.3))
CUIRATERIES = Axis((227.7, -158.3), (270.2, -129.5))
BAIXADA = Axis((169.5, -74.0), (189.7, -101.7))        # Major from its lower end
MAJOR_LOW = Axis((193.0, -102.6), (227.7, -158.3))
MERCERIA_EAST = Axis((303.7, -181.3), (338.7, -159.8))
MERCERIA_END = Axis((338.7, -159.8), (400.0, -131.0))
SEU = Axis((262.3, -229.9), (319.6, -228.6))         # Pla de la Seu, along the foot of the cathedral
MISERICORDIA = Axis((168.0, -118.0), (228.0, -76.0))   # crosses Major at its foot
COQUES = Axis((262.3, -229.9), (234.2, -250.0))
IGLESIAS = Axis((303.7, -181.3), (323.9, -219.9))
RAMBLA_ALL = Axis(RAMBLA.a, RAMBLA.a + RAMBLA.d * 520)      # the same s and t, on to the Balco
RAMBLA_WEST = Axis(RAMBLA.a - RAMBLA.d * 350, RAMBLA.a)      # to the west: here s counts from -350 of the Rambla's own axis
FONT = Axis((2.0, -105.5), (124.0, -27.0))        # the square, from the town hall down to its lower end
SANT_DOMENEC = Axis((12.5, -129.0), (106.0, -90.0))
FONT_FOOT = Axis((143.5, -63.1), (101.4, 11.3))        # the road across the foot of the square
SANT_FRUCTUOS = Axis((18.4, -70.3), (0.6, -40.9))
PALMA = Axis((96.5, -92.9), (87.0, -71.9))
SALINES = Axis((-29.9, -142.6), (12.5, -129.0))
ARCS = Axis((12.5, -129.0), (25.7, -155.7))
CUIRATERIES_W = Axis((133.0, -33.0), (178.0, -5.0))
TRINQUET = Axis((119.1, -11.8), (162.0, 14.8))
AJUNT = Axis((-14.5, -80.0), (11.28, -127.14))        # along the front of the town hall, t out of it
CAVALLERS = Axis((61.0, -174.3), (188.5, -103.5))        # from the Placa del Pallol to Carrer Major, along its line of cameras after s 20
PALLOL = Axis((60.6, -179.2), (62.2, -190.0))
COMTE = Axis((82.0, -164.0), (91.3, -174.7))
MEDIONA = Axis((117.8, -146.0), (129.8, -166.1))
NAU = Axis((188.5, -97.2), (224.0, -68.8))
NAU_LOW = Axis((224.0, -68.8), (261.6, -36.7))
NAU_END = Axis((261.6, -36.7), (284.2, -11.5))
DESTRAL = Axis((224.0, -69.5), (239.0, -89.8))
NATZARET = Axis((272.4, -26.2), (285.2, -41.7))
ENREJOLAT = Axis((181.0, -66.5), (211.9, -50.1))
ENREJOLAT_E = Axis((211.9, -50.1), (264.9, -12.8))
FERRERS = Axis((45.0, -162.9), (98.7, -126.1))
FERRERS_E = Axis((98.7, -126.1), (157.0, -85.5))
VELLA = Axis((-138.0, -124.0), (-60.0, -72.5))        # Rambla Vella from the Imperial Tarraco down to Sant Francesc
VELLA_MID = Axis((-60.0, -72.5), (91.0, 26.0))        # to Portalet and Sant Agusti
VELLA_LOW = Axis((91.0, 26.0), (212.0, 107.5))        # to the head of the circus
VELLA_END = Axis((212.0, 107.5), (262.0, 134.0))        # to the Passeig de Sant Antoni
ASSALT_N = Axis((-128.0, -113.0), (-172.5, -54.2))        # Carrer Assalt, north of the Rambla Nova
FRANCESC = Axis((-61.2, -64.8), (-87.4, -22.5))
RERA = Axis((-60.6, -86.8), (-50.6, -104.5))
RIUS = Axis((-5.1, -34.9), (-30.0, 5.7))
AGUSTI = Axis((91.0, 26.0), (66.0, 61.0))
PORTALET = Axis((93.8, 25.9), (103.5, 9.0))
MARAGALL = Axis((129.5, 55.7), (112.2, 84.1))
FRANCESC_S = Axis((-87.4, -22.5), (-137.0, 56.0))        # the four streets down to the Rambla Nova
ASSALT = Axis((-172.5, -54.2), (-212.0, 7.0))
RIUS_S = Axis((-18.0, -14.0), (-83.0, 92.0))
VERDAGUER = Axis((-54.0, 66.0), (23.8, 117.0))        # down Carrer d'August; the square lies at s 94 to 168, t -50 to 0
GIRONA_S = Axis((139.2, 120.1), (84.0, 203.0))
GIRONA = Axis((166.0, 80.0), (139.2, 120.1))
CLARA = Axis((194.5, 105.9), (167.6, 147.9))
OLEGUER = Axis((167.0, 77.0), (194.9, 34.4))
