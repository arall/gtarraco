"""Labels every panorama in use (sky, plants, cars, people...) with SegFormer, into local/masks.

A mask covers the rows from 1/8 to 5/8 of the panorama, 2048 x 512 pixels, with Cityscapes classes.
usage: masks.py [x z radius | zones]    (zones: what the plates of whole houses need; reads local/full where there is no small panorama)
"""
import math
import os
import sys
import time

import cv2
import numpy as np
import torch
from transformers import SegformerForSemanticSegmentation

import views

OUT = 'local/masks'
MODEL = 'nvidia/segformer-b1-finetuned-cityscapes-1024-1024'

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    zones = 'zones' in sys.argv
    spot = [float(a) for a in sys.argv[1:4] if a != 'zones']
    world = views.World()
    wanted = set()
    for wall in world.walls():
        m = (wall['p'] + wall['q']) / 2
        if not spot or math.hypot(m[0] - spot[0], m[1] - spot[1]) < spot[2]:
            wanted.update(i for _, i in world.look(wall, 6))
    if zones:
        first, B = world.city['parcels_from'], world.city['buildings']
        wanted = {i for x in world.walls() if x['b'] >= first and B[x['b']]['f'][0][x['edge']] == '2' for _, i in world.look(x, 8)}
        wanted = {i for i in wanted if any(os.path.exists(f'local/{d}/{world.file[i]}') for d in ('panos', 'full'))}
    elif not spot:
        # Cutting the blocks anew changes which panoramas are used, so label all there are.
        wanted = {i for i, f in enumerate(world.file) if os.path.exists('local/panos/' + f)}
    todo = [world.file[i] for i in sorted(wanted) if not os.path.exists(f'{OUT}/{world.file[i][:-4]}.png')]
    print('masks to make', len(todo), 'of', len(wanted), flush=True)
    device = 'mps' if torch.backends.mps.is_available() else 'cpu'
    net = SegformerForSemanticSegmentation.from_pretrained(MODEL).to(device).eval()
    mean = torch.tensor([0.485, 0.456, 0.406], device=device).view(1, 3, 1, 1)
    std = torch.tensor([0.229, 0.224, 0.225], device=device).view(1, 3, 1, 1)
    begin = time.time()
    for n, name in enumerate(todo, 1):
        im = cv2.imread('local/panos/' + name) if os.path.exists('local/panos/' + name) else cv2.imread('local/full/' + name)
        im = cv2.resize(im, (4096, 2048), interpolation=cv2.INTER_AREA)[256:1280, :, ::-1]
        # Pieces overlap, so that nothing is judged at the edge of its piece.
        wide = np.concatenate([im[:, -128:], im, im[:, :128]], axis=1)
        parts = np.stack([wide[:, k * 1024:k * 1024 + 1280] for k in range(4)]).copy()
        with torch.no_grad():
            x = torch.from_numpy(parts).to(device).permute(0, 3, 1, 2).float() / 255
            y = net((x - mean) / std).logits
            y = torch.nn.functional.interpolate(y, size=(512, 640), mode='bilinear').argmax(1)
        label = np.concatenate(list(y[:, :, 64:576].cpu().numpy().astype(np.uint8)), axis=1)
        cv2.imwrite(f'{OUT}/{name[:-4]}.png', label)
        if n % 100 == 0 or n == 10:
            print(n, 'of', len(todo), f'{(time.time() - begin) / n:.2f} s each', flush=True)
    print('done', device, flush=True)
