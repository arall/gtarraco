"""Paint of each house from its Catastro photograph, into local/colours.json: {reference: {tint, share, spread}}.

The house is taken to stand in the middle of the picture; SegFormer tells walls from sky, trees and cars.
"""
import glob
import json
import os

import cv2
import numpy as np
import torch
from transformers import SegformerForSemanticSegmentation

MODEL = 'nvidia/segformer-b1-finetuned-cityscapes-1024-1024'
PATH = 'local/colours.json'


def paint(im, label):
    h, w = label.shape
    wall = label == 2
    zone = np.zeros_like(wall)
    zone[int(h * 0.08):int(h * 0.68), int(w * 0.39):int(w * 0.61)] = True
    use = wall & zone
    share = float(use.sum() / zone.sum())
    if share < 0.35 or (label == 10).mean() < 0.01:  # no sky: a picture from the air, or of a corner
        return None
    lab = cv2.cvtColor(im.astype(np.float32) / 255, cv2.COLOR_BGR2LAB)[use]
    lab = lab[lab[:, 0] > np.percentile(lab[:, 0], 35)]  # windows, blinds and shade are the darker part
    _, who, mid = cv2.kmeans(lab[::max(1, len(lab) // 6000)].copy(), 4, None, (3, 30, 0.5), 3, cv2.KMEANS_PP_CENTERS)
    size = np.bincount(who.ravel(), minlength=4) / len(who)
    # Neighbouring shades of one paint count together.
    near = np.array([sum(size[j] for j in range(4) if np.hypot(*(mid[i, 1:] - mid[j, 1:])) < 9) for i in range(4)])
    best = int(np.argmax(near + size * 0.1))
    same = [j for j in range(4) if np.hypot(*(mid[best, 1:] - mid[j, 1:])) < 9]
    c = np.average(mid[same], axis=0, weights=size[same])
    strong = float(np.hypot(c[1], c[2]))
    blue = c[2] < 4
    if near[best] < 0.5 or strong < 9 or (blue and strong < 24):  # grey, in shade or mixed: says nothing sure
        return None
    c = np.float32([np.clip(c[0] * 1.12, 48, 80) if strong > 26 else np.clip((66 if strong < 17 else 58) + (c[0] - 52) * 0.6, 48, 82), c[1] * 1.12, c[2] * 1.12])
    bgr = cv2.cvtColor(np.float32([[c]]), cv2.COLOR_LAB2BGR)[0, 0]
    return {'tint': [int(v) for v in np.clip(bgr[::-1] * 255, 0, 255)], 'share': round(share, 2), 'sure': round(float(near[best]), 2)}


if __name__ == '__main__':
    done = json.load(open(PATH)) if os.path.exists(PATH) else {}
    device = 'mps' if torch.backends.mps.is_available() else 'cpu'
    net = SegformerForSemanticSegmentation.from_pretrained(MODEL).to(device).eval()
    mean, std = (torch.tensor(v, device=device).view(1, 3, 1, 1) for v in ([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]))
    for f in sorted(glob.glob('local/catastro/*.jpg')):
        ref = os.path.basename(f)[:-4]
        if ref in done or os.path.getsize(f) < 5000:
            continue
        im = cv2.imread(f)
        if im is None:
            continue
        k = 640 / max(im.shape[:2])
        im = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
        with torch.no_grad():
            x = torch.from_numpy(im[:, :, ::-1].copy()).to(device).permute(2, 0, 1)[None].float() / 255
            y = torch.nn.functional.interpolate(net((x - mean) / std).logits, size=im.shape[:2], mode='bilinear').argmax(1)[0].cpu().numpy()
        done[ref] = paint(im, y)
    json.dump(done, open(PATH, 'w'))
    print('photographs', len(done), 'with a colour', sum(v is not None for v in done.values()))
