"""Finds the traffic lights in the panoramas: labels them with SegFormer and notes the direction of each, for scripts/city/signals_place.py.

usage: signals_find.py [most]     looks at every panorama on this disk within 25 m of a traffic light of the map
Writes local/signals/seen.json: { panorama: { eye: [x, y, z], seen: [[bearing, elevation of the top, of the foot, width, pixels], ...] } }, in radians;
bearing 0 is north and grows to the east. Goes on where it stopped. The panoramas: `icgc.download`, private use only.
"""
import glob
import json
import math
import os
import sys
import time
import xml.etree.ElementTree as ET

import cv2
import numpy as np
import torch
from scipy import ndimage as ndi
from transformers import SegformerForSemanticSegmentation

sys.path.insert(0, 'scripts/panos')
import icgc
import views
from masks import MODEL

OUT, REACH, LIGHT = 'local/signals', 25, 6
WIDE, HIGH, TOP, PIECE, OVER = 6144, 3072, 768, 1024, 128      # the picture looked at, its first row used, pieces and their overlap


def nodes():
    """Traffic lights of the map: { id: (x, z, tags) }."""
    out = {}
    for path in sorted(glob.glob('data/map*.osm')):
        for n in ET.parse(path).getroot().iter('node'):
            t = {k.get('k'): k.get('v') for k in n.findall('tag')}
            if t.get('highway') == 'traffic_signals' or t.get('crossing') == 'traffic_signals':
                x, z = (float(v) for v in views.utm(float(n.get('lat')), float(n.get('lon'))))
                if abs(x) < 1230 and abs(z) < 930:
                    out[n.get('id')] = (x, z, t)
    return out


def cameras():
    """Every panorama of the listing: its data and its eye, [x, height, z]."""
    all_of = list(icgc.listing().values())
    x, z = views.utm(np.array([p['lat'] for p in all_of]), np.array([p['lon'] for p in all_of]))
    return all_of, np.column_stack([x, [p['alt'] for p in all_of], z])


def picture(name):
    path = next((p for p in (f'local/full/{name}', f'local/panos/{name}') if os.path.exists(p)), None)
    return cv2.imread(path) if path else None


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    path = f'{OUT}/seen.json'
    done = json.load(open(path)) if os.path.exists(path) else {}
    info, eye = cameras()
    near = np.min([np.hypot(eye[:, 0] - x, eye[:, 2] - z) for x, z, _ in nodes().values()], axis=0)
    todo = [i for i in np.argsort(near) if near[i] < REACH and info[i]['file'] not in done]
    todo = todo[:int(sys.argv[1])] if len(sys.argv) > 1 else todo
    print('panoramas to look at', len(todo), flush=True)
    device = 'cuda' if torch.cuda.is_available() else 'mps' if torch.backends.mps.is_available() else 'cpu'
    net = SegformerForSemanticSegmentation.from_pretrained(MODEL).to(device).eval()
    mean = torch.tensor([0.485, 0.456, 0.406], device=device).view(1, 3, 1, 1)
    std = torch.tensor([0.229, 0.224, 0.225], device=device).view(1, 3, 1, 1)
    begin = time.time()
    for n, i in enumerate(todo, 1):
        im = picture(info[i]['file'])
        if im is None:
            continue
        im = cv2.resize(im, (WIDE, HIGH), interpolation=cv2.INTER_AREA)[TOP:TOP + PIECE, :, ::-1]
        wide = np.concatenate([im[:, -OVER:], im, im[:, :OVER]], axis=1)
        parts = np.stack([wide[:, k * PIECE:k * PIECE + PIECE + 2 * OVER] for k in range(WIDE // PIECE)]).copy()
        with torch.no_grad():
            y = net((torch.from_numpy(parts).to(device).permute(0, 3, 1, 2).float() / 255 - mean) / std).logits
            y = torch.nn.functional.interpolate(y, scale_factor=2, mode='bilinear').argmax(1)
        lit = np.concatenate(list((y[:, :, OVER // 2:-OVER // 2] == LIGHT).cpu().numpy()), axis=1)
        marks, many = ndi.label(np.concatenate([lit, lit[:, :200]], axis=1))
        step, seen = WIDE / lit.shape[1], []
        for r, c in ndi.find_objects(marks):
            if c.start >= lit.shape[1] or (c.start == 0 and lit[r, -1].any()):     # those over the seam count once, on its far side
                continue
            h, w = (r.stop - r.start) * step, (c.stop - c.start) * step
            if h < 14 or w < 6:
                continue
            up = lambda row: (0.5 - (TOP + row * step) / HIGH) * math.pi
            turn = (((c.start + c.stop) / 2 * step / WIDE) - 0.5) * 2 * math.pi + views.TURN
            seen.append([round(float(v), 5) for v in (turn, up(r.start), up(r.stop), w / WIDE * 2 * math.pi, h * w)])
        done[info[i]['file']] = {'eye': [round(float(v), 3) for v in eye[i]], 'seen': seen}
        if n % 100 == 0 or n == 5:
            print(n, f'{(time.time() - begin) / n:.2f} s each', flush=True)
            json.dump(done, open(path, 'w'))
    json.dump(done, open(path, 'w'))
    print('looked at', len(done), 'lights seen', sum(len(d['seen']) for d in done.values()))
