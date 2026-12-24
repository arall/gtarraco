"""Fetches the CC0 surfaces of the fronts (Poly Haven, ambientCG) and evens them out: NAME_c.jpg is the colour over its own low
frequencies with a mean of half, so that the tint decides the colour; NAME_n.jpg holds the slope in red and green and in blue
the roughness, about a mean of half."""
import io
import json
import os
import urllib.request
import zipfile

import cv2
import numpy as np

# name: asset, width in pixels of what counts as low, share of the scan's own hues, turned a quarter (grain of wood upright)
SETS = {'fine': ('white_stucco', 90, 0.4, 0), 'rough': ('plastered_wall_05', 90, 0.3, 0), 'old': ('Plaster003', 120, 0.6, 0),
        'stone': ('scuffed_cement', 90, 0.6, 0), 'rock': ('Concrete012', 110, 0.5, 0), 'travertine': ('Travertine009', 160, 0.8, 0),
        'marble': ('Marble012', 200, 0.6, 0), 'granite': ('Granite002A', 90, 0.8, 0), 'concrete': ('Concrete034', 160, 0.6, 0),
        'wood': ('Wood026', 160, 0.8, 1), 'oldwood': ('Wood060', 120, 0.6, 1), 'rust': ('Rust007', 200, 1, 0),
        'metal': ('Metal009', 90, 0.3, 0), 'fabric': ('Fabric036', 90, 0.3, 0)}
OUT, SIZE = 'public/tex/fronts', 1024
os.makedirs(OUT, exist_ok=True)

def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'tarragona-bike'}), timeout=120).read()

def fetch(asset):
    """Colour, normal, roughness and occlusion (None if there is none), 0 to 1."""
    if asset[0].isupper():
        z = zipfile.ZipFile(io.BytesIO(get(f'https://ambientcg.com/get?file={asset}_1K-JPG.zip')))
        parts = [next((z.read(n) for n in z.namelist() if n.endswith(f'_{p}.jpg')), None) for p in ('Color', 'NormalGL', 'Roughness', 'AmbientOcclusion')]
    else:
        files = json.loads(get(f'https://api.polyhaven.com/files/{asset}'))
        parts = [get(files[p]['1k']['jpg']['url']) if p in files else None for p in ('Diffuse', 'nor_gl', 'Rough', 'AO')]
    return [None if p is None else cv2.resize(cv2.imdecode(np.frombuffer(p, np.uint8), cv2.IMREAD_COLOR), (SIZE, SIZE), interpolation=cv2.INTER_AREA).astype(np.float32) / 255 for p in parts]

def low(im, wide):
    """Blurred as the tile it is: what leaves on one side comes in on the other."""
    k = SIZE // 2
    return cv2.GaussianBlur(cv2.copyMakeBorder(im, k, k, k, k, cv2.BORDER_WRAP), (0, 0), wide)[k:-k, k:-k]

for name, (asset, wide, hue, turned) in SETS.items():
    if os.path.exists(f'{OUT}/{name}_n.jpg'):
        continue
    colour, normal, rough, ao = fetch(asset)
    c = colour ** 2.2
    if ao is not None:
        c *= 0.4 + 0.6 * ao
    c /= low(c, wide) + 1e-4
    grey = c.mean(-1, keepdims=True)
    c = grey + (c - grey) * hue
    for _ in range(4):
        c = np.clip(c / c.mean((0, 1)), 0, 2)
    n = normal[..., ::-1] * 2 - 1   # x, y, z
    n[..., :2] -= n[..., :2].mean((0, 1))
    r = rough[..., 0] - rough[..., 0].mean() + 0.5
    if turned:   # a quarter turn clockwise: what pointed up points right, what pointed right points down
        c, n, r = (np.rot90(q, -1) for q in (c, n, r))
        n = np.dstack([n[..., 1], -n[..., 0], n[..., 2]])
    packed = np.dstack([r, n[..., 1] * 0.5 + 0.5, n[..., 0] * 0.5 + 0.5])
    cv2.imwrite(f'{OUT}/{name}_c.jpg', np.ascontiguousarray(c * 127.5).round().astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 88])
    cv2.imwrite(f'{OUT}/{name}_n.jpg', (np.clip(packed, 0, 1) * 255).round().astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 88, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444])
    print(name, asset, 'rough', r.mean().round(2), 'slope', np.abs(n[..., :2]).mean().round(3), 'spread', c.std().round(3))
