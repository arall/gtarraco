"""The daylight colour of patches on a plate, so that nobody has to guess tints.

usage: colour_at.py PLATE.jpg x0,h0,x1,h1 [more boxes] [white=x0,h0,x1,h1 | grey=x0,h0,x1,h1]
Boxes are in metres of the plate's ruler. `white` (painted white frame) or `grey` (neutral stone) is something of known
colour in the same light as the patches: with it the cast and darkness of shade are taken away. Prints sRGB medians.
"""
import json
import os
import re
import sys

import cv2
import numpy as np

path = sys.argv[1]
name = re.sub(r'_(v\d|clean)$', '', os.path.basename(path)[:-4])
wall = next(w for h in json.load(open('local/plates/houses.json')).values() for w in h['walls'] if w['wall'] == name)
im = cv2.imread(path)[:-40, 46:, ::-1]
kx, ky, high = im.shape[1] / wall['len'], im.shape[0] / (wall['high'] + 1.9), wall['high'] + 1.5
lin = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.clip(c, 0, 1) ** (1 / 2.4) - 0.055)


def patch(box):
    x0, h0, x1, h1 = map(float, box.split(','))
    p = im[max(int((high - h1) * ky), 0):int((high - h0) * ky), max(int(x0 * kx), 0):int(x1 * kx)].reshape(-1, 3) / 255
    return lin(np.median(p, axis=0))


gain = np.ones(3)
for a in sys.argv[2:]:
    if '=' in a:
        kind, box = a.split('=')
        gain = lin(np.array({'white': [230, 229, 224], 'grey': [165, 163, 158]}[kind]) / 255) / np.maximum(patch(box), 1e-3)
for a in sys.argv[2:]:
    if '=' not in a:
        c = patch(a)
        print(a, 'as seen', (srgb(c) * 255).round().astype(int).tolist(), 'daylight', (srgb(np.clip(c * gain, 0, 1)) * 255).round().astype(int).tolist())
