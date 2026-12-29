"""Finds the traffic signs in the panoramas: labels them with SegFormer and notes the direction of each, for scripts/city/signals_place.py.

usage: signs_find.py x z radius [most]     every panorama on this disk round a place in the game, the nearest first
Writes local/signs/seen.json, made like seen.json of scripts/city/signals_find.py, and local/signs/crops_<n>.jpg: the largest sightings, to judge the labels by eye.
Goes on where it stopped. The panoramas and the crops: private use only.
"""
import json
import math
import os
import sys
import time

import cv2
import numpy as np
import torch
from scipy import ndimage as ndi
from transformers import SegformerForSemanticSegmentation

sys.path.insert(0, 'scripts/panos')
import views
from masks import MODEL
from signals_find import HIGH, OVER, PIECE, TOP, WIDE, cameras, picture

OUT, SIGN = 'local/signs', 7
SIDE, ACROSS, DOWN = 150, 10, 8      # pixels of a crop, crops a sheet


def label(net, device, im):
    """Boxes of the signs in a panorama of WIDE x HIGH, RGB: [left, top, right, foot] in its pixels; right may pass the seam."""
    mean = torch.tensor([0.485, 0.456, 0.406], device=device).view(1, 3, 1, 1)
    std = torch.tensor([0.229, 0.224, 0.225], device=device).view(1, 3, 1, 1)
    band = im[TOP:TOP + PIECE]
    wide = np.concatenate([band[:, -OVER:], band, band[:, :OVER]], axis=1)
    parts = np.stack([wide[:, k * PIECE:k * PIECE + PIECE + 2 * OVER] for k in range(WIDE // PIECE)]).copy()
    with torch.no_grad():
        y = net((torch.from_numpy(parts).to(device).permute(0, 3, 1, 2).float() / 255 - mean) / std).logits
        y = torch.nn.functional.interpolate(y, scale_factor=2, mode='bilinear').argmax(1)
    lit = np.concatenate(list((y[:, :, OVER // 2:-OVER // 2] == SIGN).cpu().numpy()), axis=1)
    marks, _ = ndi.label(np.concatenate([lit, lit[:, :200]], axis=1))
    step, out = WIDE / lit.shape[1], []
    for r, c in ndi.find_objects(marks):
        if c.start >= lit.shape[1] or (c.start == 0 and lit[r, -1].any()):     # those over the seam count once, on its far side
            continue
        if (r.stop - r.start) * step >= 14 and (c.stop - c.start) * step >= 8:
            out.append([c.start * step, TOP + r.start * step, c.stop * step, TOP + r.stop * step])
    return out


if __name__ == '__main__':
    x, z, reach = map(float, sys.argv[1:4])
    os.makedirs(OUT, exist_ok=True)
    path = f'{OUT}/seen.json'
    done = json.load(open(path)) if os.path.exists(path) else {}
    info, eye = cameras()
    near = np.hypot(eye[:, 0] - x, eye[:, 2] - z)
    todo = [i for i in np.argsort(near) if near[i] < reach and info[i]['file'] not in done]
    todo = todo[:int(sys.argv[4])] if len(sys.argv) > 4 else todo
    print('panoramas to look at', len(todo), flush=True)
    device = 'cuda' if torch.cuda.is_available() else 'mps' if torch.backends.mps.is_available() else 'cpu'
    net = SegformerForSemanticSegmentation.from_pretrained(MODEL).to(device).eval()
    begin, crops = time.time(), []
    for n, i in enumerate(todo, 1):
        im = picture(info[i]['file'])
        if im is None:
            continue
        im = cv2.resize(im, (WIDE, HIGH), interpolation=cv2.INTER_AREA)[:, :, ::-1]
        up = lambda row: (0.5 - row / HIGH) * math.pi
        seen = []
        for a, b, c, d in label(net, device, im):
            turn = ((a + c) / 2 / WIDE - 0.5) * 2 * math.pi + views.TURN
            seen.append([round(float(v), 5) for v in (turn, up(b), up(d), (c - a) / WIDE * 2 * math.pi, (c - a) * (d - b))])
            half = int(max(c - a, d - b) * 0.7) + 4
            u, v = int((a + c) / 2), int((b + d) / 2)
            cut = np.take(im[max(v - half, 0):v + half], range(u - half, u + half), axis=1, mode='wrap')
            crops.append(((c - a) * (d - b), cv2.resize(cut, (SIDE, SIDE))[:, :, ::-1]))
        done[info[i]['file']] = {'eye': [round(float(v), 3) for v in eye[i]], 'seen': seen}
        if n % 50 == 0 or n == 5:
            print(n, f'{(time.time() - begin) / n:.2f} s each', flush=True)
            json.dump(done, open(path, 'w'))
    json.dump(done, open(path, 'w'))
    crops.sort(key=lambda c: -c[0])
    full = ACROSS * DOWN
    for k in range(0, min(len(crops), 3 * full), full):
        sheet = np.zeros((SIDE * DOWN, SIDE * ACROSS, 3), np.uint8)
        for j, (_, cut) in enumerate(crops[k:k + full]):
            sheet[j // ACROSS * SIDE:(j // ACROSS + 1) * SIDE, j % ACROSS * SIDE:(j % ACROSS + 1) * SIDE] = cut
        cv2.imwrite(f'{OUT}/crops_{k // full}.jpg', sheet, [cv2.IMWRITE_JPEG_QUALITY, 88])
    print('looked at', len(done), 'signs seen', sum(len(d['seen']) for d in done.values()))
