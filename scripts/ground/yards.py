"""What lies on the ground where no street, pavement or lawn does: writes public/city/yards_ground.webp for src/city/ground.js.

python3 scripts/ground/yards.py     after parcels.py or build_city.py; a few seconds

A pixel a metre from the corner of the grid. Red: tiles or concrete, the courts between houses. Green: earth, 0.62 bare (excavations, warm
wide ground), 1 with plants, where the orthophoto (PNOA, CC BY 4.0) is green. Blue: asphalt, the car parks of OpenStreetMap and wide grey ground among houses. Black: open country, which keeps the photograph.
"""
import glob
import json
import math
import xml.etree.ElementTree as ET

import cv2
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

import sys
sys.path.insert(0, 'scripts/panos')
from views import utm

Image.MAX_IMAGE_PIXELS = None
OUT = 'public/city/yards_ground.webp'

city = json.load(open('local/city.json'))
g = city['grid']
W, H = round((g['nx'] - 1) * g['step']), round((g['nz'] - 1) * g['step'])

def paint(im, ring, value=1):
    p = np.array(ring, float).reshape(-1, 2) - (g['x0'], g['z0'])
    cv2.fillPoly(im, [np.round(p * 16 - 8).astype(np.int32)], value, shift=4)

houses = np.zeros((H, W), np.uint8)
for b in city['buildings']:
    if not b.get('gone'):
        paint(houses, b['r'][0])
photo = np.asarray(Image.open('public/city/orto.jpg').convert('RGB').resize((W, H), Image.BOX)).astype(np.float32)
photo = cv2.medianBlur(photo.astype(np.uint8), 5).astype(np.float32)
light = photo.mean(2)
green = (photo[..., 1] - (photo[..., 0] + photo[..., 2]) / 2) / (light + 12)

parks, digs = np.zeros((H, W), np.uint8), np.zeros((H, W), np.uint8)
for path in sorted(glob.glob('data/map*.osm')):
    root = ET.parse(path).getroot()
    nodes = {n.get('id'): (float(n.get('lat')), float(n.get('lon'))) for n in root.iter('node')}
    # An area drawn as a relation has its tags there, not on its outline.
    whole = {m.get('ref'): {q.get('k'): q.get('v') for q in r.iter('tag')} for r in root.iter('relation') for m in r.iter('member') if m.get('type') == 'way' and m.get('role') == 'outer'}
    for w in root.iter('way'):
        t = {**whole.get(w.get('id'), {}), **{q.get('k'): q.get('v') for q in w.iter('tag')}}
        bare = t.get('historic') in ('archaeological_site', 'ruins', 'monument') or t.get('landuse') in ('brownfield', 'construction', 'greenfield') or t.get('leisure') in ('park', 'garden', 'playground')
        if bare or t.get('amenity') == 'parking' and t.get('parking') not in ('underground', 'multi-storey') and t.get('surface') not in ('unpaved', 'gravel'):
            r = [nodes[n.get('ref')] for n in w.iter('nd') if n.get('ref') in nodes]
            if len(r) > 3:
                paint(digs if bare else parks, [utm(*p) for p in r])

# Among houses: what is walled in, or near by on most sides.
built = cv2.blur(houses.astype(np.float32), (61, 61))
near = ndi.distance_transform_edt(houses == 0)
town = ndi.binary_closing(np.pad(houses, 20) > 0, iterations=12)[20:-20, 20:-20] | ((near < 14) & (built > 0.12))
grown = ndi.binary_opening(green > 0.035, iterations=1) & (light > 30)
grown = ndi.binary_dilation(grown, iterations=1)
wide = ndi.binary_opening(houses == 0, structure=np.ones((3, 3)), iterations=9)       # nowhere narrower than 19 m
out = np.zeros((H, W, 3), np.float32)
parks, digs = parks > 0, digs > 0
warm = cv2.blur((photo[..., 0] - photo[..., 2]) / (light + 1), (9, 9))
middle = np.median(warm[parks & (houses == 0)])
print('warmth of car parks', round(float(middle), 3), 'of digs', round(float(np.median(warm[digs & (houses == 0)])), 3))
town |= ndi.binary_dilation(digs, iterations=2) & (built > 0.02)
earth = town & ~parks & ~grown & (digs | (wide & (warm > middle + 0.1)))
out[..., 2] = parks | (town & wide & ~grown & ~earth)
out[..., 1] = np.where(town & grown & ~parks, 1, np.where(earth, 0.62, 0))
out[..., 0] = town & (out[..., 1:].sum(2) == 0)
out = np.stack([cv2.GaussianBlur(out[..., k], (0, 0), 0.8) for k in range(3)], 2)
Image.fromarray((out * 255).round().astype(np.uint8)).save(OUT, lossless=True, exact=True, quality=100, method=6)
print({n: int((out[..., k] > 0.5)[houses == 0].sum()) for k, n in enumerate(('hard', 'green', 'asphalt'))}, 'm2; car parks', int(parks.sum()))
