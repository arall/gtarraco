"""Fetches the CC0 scans of the ground from Poly Haven into public/tex/ground, colour evened out over its mean."""
import json
import os

import cv2
import numpy as np

from textures import get

SETS = {'grain': 'granular_concrete', 'pebble': 'gravel_embedded_concrete', 'grass': 'leafy_grass', 'soil': 'brown_mud_rocks_01', 'tar': 'clean_asphalt'}
OUT = 'public/tex/ground'
os.makedirs(OUT, exist_ok=True)
for name, asset in SETS.items():
    if os.path.exists(f'{OUT}/{name}_n.jpg'):
        continue
    files = json.loads(get(f'https://api.polyhaven.com/files/{asset}'))
    for part, short in (('Diffuse', 'c'), ('nor_gl', 'n')):
        im = cv2.imdecode(np.frombuffer(get(files[part]['1k']['jpg']['url']), np.uint8), cv2.IMREAD_COLOR)
        if short == 'c':
            f = (im.astype(np.float32) / 255) ** 2.2
            f /= cv2.GaussianBlur(f, (0, 0), 160, borderType=cv2.BORDER_REFLECT)
            grey = f.mean(-1, keepdims=True)
            im = np.clip((grey + (f - grey) * 0.6) * 127, 0, 255).astype(np.uint8)
        cv2.imwrite(f'{OUT}/{name}_{short}.jpg', im, [cv2.IMWRITE_JPEG_QUALITY, 88])
    print(name, asset)
