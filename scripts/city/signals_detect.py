"""A second look for traffic lights, with a detector of objects (RT-DETR): it sees many that the labels of signals_find.py miss.

usage: signals_detect.py [x z radius]     every panorama on this disk within 25 m of a traffic light of the map, or round a place in the game
Writes local/signals/seen2.json, made like seen.json of signals_find.py; the fifth number of a sighting is how sure it is. Goes on where it stopped.
"""
import json
import math
import os
import sys

import cv2
import numpy as np
import torch
from transformers import AutoImageProcessor, AutoModelForObjectDetection

sys.path.insert(0, 'scripts/panos')
import views
from signals_find import OUT, REACH, cameras, nodes, picture

MODEL, SURE = 'PekingU/rtdetr_r101vd_coco_o365', 0.35
WIDE, HIGH, PIECE, STEP, ROWS = 4800, 2400, 640, 480, (560, 880)     # the picture looked at, square pieces, and the first rows of the two bands


def join(boxes):
    """Boxes of the same thing from pieces that overlap: the surest stays."""
    out = []
    for b in sorted(boxes, key=lambda b: -b[4]):
        for o in out:
            w = min(b[2], o[2]) - max(b[0], o[0])
            h = min(b[3], o[3]) - max(b[1], o[1])
            if w > 0 and h > 0 and w * h > 0.5 * min((b[2] - b[0]) * (b[3] - b[1]), (o[2] - o[0]) * (o[3] - o[1])):
                break
        else:
            out.append(b)
    return out


if __name__ == '__main__':
    path = f'{OUT}/seen2.json'
    done = json.load(open(path)) if os.path.exists(path) else {}
    info, eye = cameras()
    if len(sys.argv) > 3:
        x, z, reach = map(float, sys.argv[1:4])
        near = np.hypot(eye[:, 0] - x, eye[:, 2] - z)
    else:
        reach, near = REACH, np.min([np.hypot(eye[:, 0] - x, eye[:, 2] - z) for x, z, _ in nodes().values()], axis=0)
    todo = [i for i in np.argsort(near) if near[i] < reach and info[i]['file'] not in done]
    print('panoramas to look at', len(todo), flush=True)
    device = 'cuda' if torch.cuda.is_available() else 'mps' if torch.backends.mps.is_available() else 'cpu'
    ready, net = AutoImageProcessor.from_pretrained(MODEL), AutoModelForObjectDetection.from_pretrained(MODEL).to(device).eval()
    kind = next(k for k, v in net.config.id2label.items() if v.lower() == 'traffic light')
    spots = [(c, r) for r in ROWS for c in range(0, WIDE, STEP)]
    for n, i in enumerate(todo, 1):
        im = picture(info[i]['file'])
        if im is None:
            continue
        im = cv2.resize(im, (WIDE, HIGH), interpolation=cv2.INTER_AREA)[:, :, ::-1]
        im = np.concatenate([im, im[:, :PIECE]], axis=1)
        parts = [im[r:r + PIECE, c:c + PIECE] for c, r in spots]
        boxes = []
        for k in range(0, len(parts), 10):
            with torch.no_grad():
                out = net(**ready(images=parts[k:k + 10], return_tensors='pt').to(device))
            for (c, r), found in zip(spots[k:], ready.post_process_object_detection(out, threshold=SURE, target_sizes=[(PIECE, PIECE)] * len(parts[k:k + 10]))):
                for score, label, b in zip(found['scores'].tolist(), found['labels'].tolist(), found['boxes'].tolist()):
                    # what the edge of a piece cuts is whole in the next one
                    if label == kind and b[0] > 2 and b[2] < PIECE - 2 and (b[1] > 2 or r == ROWS[0]) and (b[3] < PIECE - 2 or r == ROWS[1]) and b[3] - b[1] > 8:
                        turn = ((b[0] + b[2]) / 2 + c) % WIDE - (b[0] + b[2]) / 2
                        boxes.append((b[0] + turn, b[1] + r, b[2] + turn, b[3] + r, score))
        up = lambda row: (0.5 - row / HIGH) * math.pi
        done[info[i]['file']] = {'eye': [round(float(v), 3) for v in eye[i]], 'seen': [[round(v, 5) for v in (((b[0] + b[2]) / 2 / WIDE - 0.5) * 2 * math.pi + views.TURN, up(b[1]), up(b[3]), (b[2] - b[0]) / WIDE * 2 * math.pi, b[4])] for b in join(boxes)]}
        if n % 100 == 0:
            print(n, flush=True)
            json.dump(done, open(path, 'w'))
    json.dump(done, open(path, 'w'))
    print('looked at', len(done), 'lights seen', sum(len(d['seen']) for d in done.values()))
