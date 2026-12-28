"""Fetches the CC0 surfaces from Poly Haven and evens them out: colour over its mean, so that any paint can go on."""
import json
import os
import urllib.request

import cv2
import numpy as np

SETS = {'plaster': 'grey_plaster_03', 'stone': 'sandstone_blocks_08', 'brick': 'red_brick_03', 'wood': 'wood_planks_grey',
        'asphalt': 'asphalt_04', 'earth': 'sandy_gravel'}
os.makedirs('public/tex', exist_ok=True)


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'tarragona-bike'}), timeout=60).read()


for name, asset in SETS.items():
    if os.path.exists(f'public/tex/{name}_n.jpg'):
        continue
    files = json.loads(get(f'https://api.polyhaven.com/files/{asset}'))
    for part, short in (('Diffuse', 'c'), ('nor_gl', 'n')):
        im = cv2.imdecode(np.frombuffer(get(files[part]['1k']['jpg']['url']), np.uint8), cv2.IMREAD_COLOR)
        im = cv2.resize(im, (1024, 1024), interpolation=cv2.INTER_AREA)
        if short == 'c':
            f = (im.astype(np.float32) / 255) ** 2.2
            f /= cv2.GaussianBlur(f, (0, 0), 200, borderType=cv2.BORDER_REFLECT)
            grey = f.mean(-1, keepdims=True)
            im = np.clip((grey + (f - grey) * 0.5) * 127, 0, 255).astype(np.uint8)
        cv2.imwrite(f'public/tex/{name}_{short}.jpg', im, [cv2.IMWRITE_JPEG_QUALITY, 88])
    print(name, asset)
