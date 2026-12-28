"""Contact sheets of the street furniture as the panoramas show it, to tell which model stands where.

python3 scripts/city/furniture_views.py <kind> [most]     kind as in public/city/furniture.json, or `meter` for the parking meters of the map
Writes local/plan/furniture/<kind>_<n>.jpg; the number on a picture is the place in the list of that kind, then x, z and the distance.
Only panoramas that are on this disk are used. Private use only, like the panoramas.
"""
import glob
import json
import math
import os
import sys
import xml.etree.ElementTree as ET

import cv2
import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, 'scripts/panos')
import views

Image.MAX_IMAGE_PIXELS = None
# height of the middle of the picture over the ground, and the metres it shows
FRAME = {'lamp': (4, 10), 'signal': (2.2, 5.5), 'stop': (1.3, 5), 'recycling': (1, 7), 'meter': (1, 3)}
W, H, COLS, ROWS = 400, 400, 5, 4

def places(kind):
    if kind != 'meter':
        return [(x, z) for k, x, z, *_ in json.load(open('public/city/furniture.json')) if k == kind]
    out = {}
    for path in sorted(glob.glob('data/map*.osm')):
        for n in ET.parse(path).getroot().iter('node'):
            if any(t.get('v') == 'parking_tickets' for t in n.findall('tag')):
                out[n.get('id')] = tuple(float(v) for v in views.utm(float(n.get('lat')), float(n.get('lon'))))
    return list(out.values())

def picture(world, x, z, middle, size):
    away = np.hypot(world.eye[:, 0] - x, world.eye[:, 2] - z)
    for i in np.argsort(away):
        e, far = world.eye[i], away[i]
        if far > 25:
            break
        path = next((p for p in (f'local/{d}/{world.file[i]}' for d in ('full', 'panos')) if os.path.exists(p)), None)
        if far < 3.5 or not path:
            continue
        im = np.asarray(Image.open(path).convert('RGB'))
        d = np.array([x - e[0], z - e[2]]) / far
        u, v = np.meshgrid((np.arange(W) + 0.5) / W - 0.5, 0.5 - (np.arange(H) + 0.5) / H)
        dx, dz = d[0] * far - d[1] * u * size, d[1] * far + d[0] * u * size
        dy = middle + v * size - 2.12
        h, w = im.shape[:2]
        col = ((np.arctan2(dx, -dz) - views.TURN) / (2 * math.pi) + 0.5) * w
        row = (0.5 - np.arctan2(dy, np.hypot(dx, dz)) / math.pi) * h
        return cv2.remap(im, col.astype(np.float32) % w, row.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP), far
    return None, 0

if __name__ == '__main__':
    kind, most = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 1000
    os.makedirs('local/plan/furniture', exist_ok=True)
    world, all_places = views.World(real=True), places(kind)
    step = max(1, math.ceil(len(all_places) / most))
    shots = []
    for n in range(0, len(all_places), step):
        x, z = all_places[n]
        im, far = picture(world, x, z, *FRAME.get(kind, (0.8, 4)))
        if im is None:
            continue
        im = Image.fromarray(im)
        ImageDraw.Draw(im).text((5, 5), f'{n}: {x:.0f} {z:.0f}  {far:.0f} m', fill=(255, 255, 0), stroke_width=2, stroke_fill=(0, 0, 0))
        shots.append(im)
    for k in range(0, len(shots), COLS * ROWS):
        sheet = Image.new('RGB', (W * COLS, H * ROWS))
        for j, im in enumerate(shots[k:k + COLS * ROWS]):
            sheet.paste(im, (j % COLS * W, j // COLS * H))
        sheet.save(f'local/plan/furniture/{kind}_{k // (COLS * ROWS)}.jpg', quality=88)
    print(kind, len(all_places), 'places', len(shots), 'seen')
