"""Pictures of the traffic lights that scripts/city/signals_place.py found, to tell the real ones and their kind.

usage: signals_views.py      writes local/signals/posts.json (heads gathered by post) and local/signals/sheet_<n>.jpg
Each post has two pictures from different sides; the cross is the place that was worked out. Private use only, like the panoramas.
"""
import json
import math

import cv2
import numpy as np

import sys
sys.path.insert(0, 'scripts/panos')
import views
from signals_find import cameras, picture

SIDE, ACROSS, DOWN, SIZE = 300, 6, 4, 5.0      # pixels of a picture, pictures a sheet, metres shown
NEAR = 0.8


def posts(heads):
    """Heads close together hang on one post; the one seen most often comes first and gives the place."""
    out = []
    for h in sorted(heads, key=lambda h: -h['views']):
        p = next((p for p in out if math.hypot(p['x'] - h['x'], p['z'] - h['z']) < NEAR), None)
        if p:
            p['heads'].append(h)
        else:
            out.append({'x': h['x'], 'z': h['z'], 'heads': [h]})
    return sorted(out, key=lambda p: (round(p['x'] / 40), p['z']))


def look(im, eye, x, y, z):
    """The picture im cut out around the point x, y, z, upright, SIZE metres wide."""
    far = math.hypot(x - eye[0], z - eye[2])
    d = (x - eye[0]) / far, (z - eye[2]) / far
    u, v = np.meshgrid((np.arange(SIDE) + 0.5) / SIDE - 0.5, 0.5 - (np.arange(SIDE) + 0.5) / SIDE)
    dx, dz, dy = d[0] * far - d[1] * u * SIZE, d[1] * far + d[0] * u * SIZE, y - eye[1] + v * SIZE
    h, w = im.shape[:2]
    col = ((np.arctan2(dx, -dz) - views.TURN) / (2 * math.pi) + 0.5) * w
    row = (0.5 - np.arctan2(dy, np.hypot(dx, dz)) / math.pi) * h
    return cv2.remap(im, (col % w).astype(np.float32), row.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)


if __name__ == '__main__':
    world = views.World(real=True)
    all_of = posts(json.load(open('local/signals/heads.json')))
    json.dump(all_of, open('local/signals/posts.json', 'w'), indent=0)
    info, eye = cameras()
    shots = []
    for n, p in enumerate(all_of):
        x, z = p['x'], p['z']
        y = float(world.height([x], [z])[0]) + (p['heads'][0]['low'] + p['heads'][0]['high']) / 2
        far, first = np.hypot(eye[:, 0] - x, eye[:, 2] - z), None
        far[np.abs(eye[:, 1] - 2.12 - float(world.height([x], [z])[0])) > 2.5] = 99      # taken in the underpass below, or on the road above
        for i in np.argsort(far):
            way = math.atan2(eye[i][0] - x, eye[i][2] - z)
            if far[i] < 4 or (first is not None and abs(math.sin((way - first) / 2)) < 0.5):
                continue
            if far[i] >= 22:
                break
            im = picture(info[i]['file'])
            if im is None:
                continue
            cut = look(im, eye[i], x, y, z)
            cv2.drawMarker(cut, (SIDE // 2, SIDE // 2), (255, 255, 0), cv2.MARKER_CROSS, 12, 1)
            text = f"{n}: {len(p['heads'])}h {p['heads'][0]['views']}v {x:.0f} {z:.0f}" if first is None else f'{far[i]:.0f} m'
            for c, t in (((0, 0, 0), 3), ((0, 255, 255), 1)):
                cv2.putText(cut, text, (5, 16), cv2.FONT_HERSHEY_SIMPLEX, 0.45, c, t, cv2.LINE_AA)
            shots.append(cut)
            if first is not None:
                break
            first = way
        while len(shots) < 2 * n + 2:
            blank = np.zeros((SIDE, SIDE, 3), np.uint8)
            cv2.putText(blank, f'{n}: no other view', (5, 16), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (0, 255, 255), 1, cv2.LINE_AA)
            shots.append(blank)
    full = ACROSS * DOWN
    for k in range(0, len(shots), full):
        sheet = np.zeros((SIDE * DOWN, SIDE * ACROSS, 3), np.uint8)
        for j, s in enumerate(shots[k:k + full]):
            sheet[j // ACROSS * SIDE:(j // ACROSS + 1) * SIDE, j % ACROSS * SIDE:(j % ACROSS + 1) * SIDE] = s
        cv2.imwrite(f'local/signals/sheet_{k // full}.jpg', sheet, [cv2.IMWRITE_JPEG_QUALITY, 88])
    print('posts', len(all_of), 'sheets', math.ceil(len(shots) / full))
