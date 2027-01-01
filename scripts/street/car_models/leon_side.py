"""Turns the lines of leon_side.json into metres and draws them over the photograph they were read from.

python3 scripts/street/car_models/leon_side.py PHOTO OUT.png      prints the measures; the picture shows a photograph and stays in local/
s runs from the nose along the car, y up from the road. The wheels give scale and tilt.
"""
import json
import math
import sys
from pathlib import Path

D = json.loads((Path(__file__).parent / 'leon_side.json').read_text())
(ax, ay), (bx, by) = D['wheels']
TILT = math.atan2(by - ay, bx - ax)
SCALE = math.dist((ax, ay), (bx, by)) / D['wheelbase']
RADIUS = D['tyre'] / SCALE


def metres(p):
    """From the front axle, and up from the road."""
    dx, dy = p[0] - ax, p[1] - ay
    return ((dx * math.cos(TILT) + dy * math.sin(TILT)) / SCALE, RADIUS - (dy * math.cos(TILT) - dx * math.sin(TILT)) / SCALE)


if __name__ == '__main__':
    from PIL import Image, ImageDraw
    lines = {k: [metres(p) for p in v] for k, v in D['lines'].items()}
    out = lines['outline']
    front, rear, top = min(p[0] for p in out), max(p[0] for p in out), max(p[1] for p in out)
    print(f'{SCALE:.1f} pixels a metre, tilt {math.degrees(TILT):.2f} degrees, wheel {RADIUS:.3f} m')
    print(f'length {rear - front:.3f} (true {D["size"][0]}), height {top:.3f} (true {D["size"][2]}), front overhang {-front:.3f}, rear {rear - D["wheelbase"]:.3f}')
    for k, v in lines.items():
        print(k, ' '.join(f'{s:.2f},{y:.2f}' for s, y in v))
    m = Image.open(sys.argv[1]).convert('RGB')
    g = ImageDraw.Draw(m)
    tones = ['#00e5ff', '#ffe600', '#39ff14', '#ff9d00', '#ffffff', '#b388ff']
    for i, v in enumerate(D['lines'].values()):
        g.line([tuple(p) for p in v], fill=tones[i % len(tones)], width=3)
    for (x, y), r in zip(D['wheels'], D['arches'].values()):
        for q, c in ((r, '#00e5ff'), (D['tyre'], '#ffe600')):
            g.ellipse([x - q, y - q, x + q, y + q], outline=c, width=3)
    m.crop((120, 360, 1800, 1010)).save(sys.argv[2])
