"""For house_check.mjs: the panoramas from which a house is seen in the street, cut out as a camera would see them.

usage: house_views.py HOUSE FOLDER   writes FOLDER/<n>_p.jpg and FOLDER/views.json
"""
import json
import math
import os
import sys

import cv2
import numpy as np

import views

house, folder = sys.argv[1:3]
w = views.World()
k, b = next((k, b) for k, b in enumerate(w.city['buildings']) if b['id'] == house and not b.get('gone'))
W, H, out, used = 1000, 750, [], set()
walls = sorted((x for x in w.walls() if x['b'] == k and b['f'][0][x['edge']] == '2'), key=lambda x: -x['len'])
# the three longest, and the longest of every other direction the house shows to a street
sides = {}
for x in walls:
    v = (x['q'] - x['p']) / x['len']
    sides.setdefault(round(math.degrees(math.atan2(v[1], v[0])) / 60) % 6, x)
walls = walls[:3] + [x for x in sides.values() if x['len'] > 3 and not any(x is y for y in walls[:3])]
for wall in walls:
    mid, d = (wall['p'] + wall['q']) / 2, (wall['q'] - wall['p']) / wall['len']
    n = np.array([d[1], -d[0]])
    square, aslant = [], []
    for score, i in w.look(wall, 8):
        if i in used or not os.path.exists('local/full/' + w.file[i]):
            continue
        to = mid - w.eye[i][[0, 2]]
        turn = abs(math.degrees(math.atan2(to @ d, -(to @ n))))
        (square if turn < 28 else aslant).append((score, i))
    for group in (square, aslant)[:2 if wall is walls[0] else 1] if square else (aslant,):
        if not group:
            continue
        i = max(group)[1]
        used.add(i)
        e, to = w.eye[i], mid - w.eye[i][[0, 2]]
        az = math.atan2(to[0], -to[1])
        # wide enough for the whole wall, from the pavement to the roof
        spread = max(abs((math.atan2(c[0] - e[0], -(c[1] - e[2])) - az + math.pi) % (2 * math.pi) - math.pi) for c in (wall['p'], wall['q']))
        far = np.hypot(*to)
        low, high = math.atan2(wall['low'] - e[1], far), math.atan2(wall['top'] + 1 - e[1], far)
        pitch = min((low + high) / 2, 0.6)
        fov = min(max((high - low) * 1.15, 2 * math.atan(math.tan(min(spread * 1.1, 1.0)) * H / W), 0.7), 1.65)
        im = cv2.imread('local/full/' + w.file[i])
        t = math.tan(fov / 2)
        x, y = np.meshgrid(np.linspace(-t * W / H, t * W / H, W), np.linspace(t, -t, H))
        y2, z = y * math.cos(pitch) + math.sin(pitch), math.cos(pitch) - y * math.sin(pitch)
        u = (((np.arctan2(x, z) + az - views.TURN) / (2 * np.pi) + 0.5) % 1) * im.shape[1]
        v = (0.5 - np.arctan2(y2, np.hypot(x, z)) / np.pi) * im.shape[0]
        ph = cv2.remap(im, u.astype(np.float32), v.astype(np.float32), cv2.INTER_AREA, borderMode=cv2.BORDER_WRAP)
        ph = np.clip(ph * np.clip(150 / max(np.percentile(ph.max(-1), 60), 20), 0.8, 2.2), 0, 255).astype(np.uint8)
        cv2.imwrite(f'{folder}/{len(out)}_p.jpg', ph, [1, 92])
        out.append({'eye': e.tolist(), 'az': az, 'pitch': pitch, 'fov': math.degrees(fov), 'wall': w.name(k, 0, wall['edge'])})
json.dump(out, open(f'{folder}/views.json', 'w'))
