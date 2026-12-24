"""Corrects a tint from the check picture: same patch of wall in the photograph and in the game, both in sun or both in shade.

usage: tint_from_check.py local/checks/<house>.jpg ROW R,G,B x0,y0,x1,y1 [x0,y0,x1,y1] [ref=x0,y0,x1,y1/x0,y0,x1,y1]
ROW counts from 0; boxes are in pixels of one half (1000 x 750), the first in the photograph, the second in the game (the same
place if left out); R,G,B is the present tint. `ref` is something in the same light whose colour is right in the game already
(a white frame, grey stone, a wall that was approved), in both halves: it takes away the photograph's cast and exposure.
Always give one: without it shade makes everything too blue, and only half of the difference in lightness is taken over. Prints the new tint; look at the picture again after using it.
"""
import sys

import cv2
import numpy as np

im = cv2.imread(sys.argv[1])[:, :, ::-1]
k = im.shape[1] / 2000
row = int(sys.argv[2])
tint = np.array([float(v) for v in sys.argv[3].split(',')]) / 255
parse = lambda b: [int(float(v) * k) for v in b.split(',')]
boxes = [parse(b) for b in sys.argv[4:] if not b.startswith('ref=')]
ref = [parse(b) for a in sys.argv[4:] if a.startswith('ref=') for b in a[4:].split('/')]
lin = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.clip(c, 0, 1) ** (1 / 2.4) - 0.055)


def patch(box, half):
    x0, y0, x1, y1 = box
    top, left = int(row * 750 * k), int(half * 1000 * k)
    return lin(np.median(im[top + y0:top + y1, left + x0:left + x1].reshape(-1, 3), axis=0) / 255)


photo, game = patch(boxes[0], 0), patch(boxes[-1], 1)
if ref:
    photo = photo * patch(ref[-1], 1) / np.maximum(patch(ref[0], 0), 1e-3)
grey = np.array([0.2126, 0.7152, 0.0722])
ratio = (photo / (photo @ grey)) / np.maximum(game / (game @ grey), 1e-3)
new = lin(tint) * np.clip(ratio, 0.6, 1.6)
new *= (lin(tint) @ grey) / (new @ grey) * np.clip((photo @ grey) / (game @ grey), 0.5, 2) ** (1 if ref else 0.5)
print('photo', (srgb(photo) * 255).round().astype(int).tolist(), 'game', (srgb(game) * 255).round().astype(int).tolist(),
      'new tint', (srgb(np.clip(new, 0, 0.86)) * 255).round().astype(int).tolist())
