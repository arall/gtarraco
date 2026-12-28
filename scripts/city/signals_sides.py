"""Each traffic light from its four sides, to read by eye where its heads look.

usage: signals_sides.py      writes local/signals/sides_<n>.jpg
A row has three posts of public/city/signals.json, four pictures each: seen from the side k, that is from yaw + k * 90 degrees (yaw 0 = from +z, 90 = from +x).
A front that shows in picture k looks to the side k. Black: no panorama from there. Private use only, like the panoramas.
"""
import json
import math

import cv2
import numpy as np

import signals_views as v
import sys
sys.path.insert(0, 'scripts/panos')
import views
from signals_find import cameras, picture

SIDE, POSTS, ROWS = 150, 3, 10
v.SIDE, v.SIZE = SIDE, 1.7

if __name__ == '__main__':
    world = views.World(real=True)
    info, eye = cameras()
    cells = []
    for n, p in enumerate(json.load(open('public/city/signals.json'))['posts']):
        x, z = p['p']
        ground = float(world.height([x], [z])[0])
        far = np.hypot(eye[:, 0] - x, eye[:, 2] - z)
        level = np.abs(eye[:, 1] - 2.12 - ground) < 2.5
        way = np.arctan2(eye[:, 0] - x, eye[:, 2] - z)
        for k in range(4):
            off = np.abs(np.angle(np.exp(1j * (way - p['yaw'] - k * math.pi / 2))))
            cut = np.zeros((SIDE, SIDE, 3), np.uint8)
            for i in np.argsort(off * 12 + np.abs(far - 7)):
                if not (level[i] and 3 < far[i] < 20 and off[i] < math.radians(42)):
                    continue
                im = picture(info[i]['file'])
                if im is not None:
                    cut = v.look(im, eye[i], x, ground + p['low'] + 0.3, z)
                    break
            text = f"{n} {p['k']}" if k == 0 else str(k)
            for c, t in (((0, 0, 0), 3), ((0, 255, 255), 1)):
                cv2.putText(cut, text, (3, 14), cv2.FONT_HERSHEY_SIMPLEX, 0.45, c, t, cv2.LINE_AA)
            if k == 0:
                cut[:, :2] = (0, 255, 255)
            cells.append(cut)
    wide = 4 * POSTS
    while len(cells) % (wide * ROWS):
        cells.append(np.zeros((SIDE, SIDE, 3), np.uint8))
    for s in range(0, len(cells), wide * ROWS):
        cv2.imwrite(f'local/signals/sides_{s // (wide * ROWS)}.jpg', np.vstack([np.hstack(cells[i:i + wide]) for i in range(s, s + wide * ROWS, wide)]), [cv2.IMWRITE_JPEG_QUALITY, 88])
    print('sheets', len(cells) // (wide * ROWS))
