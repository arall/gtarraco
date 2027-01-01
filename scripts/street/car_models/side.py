"""Turns lines read in a photograph of the side into metres, and draws them over it.

python3 scripts/street/car_models/side.py CAR_side.json PHOTO OUT.png      prints the measures; the picture shows a photograph and stays in local/
CAR_side.json: pixels; "wheels": the two hubs, "wheelbase" and "size" [length, width, height] as published, "lines": { NAME: [[px, py], ...] } with `outline` among them, "arches" and "tyre": radii.
s runs from the front axle to the rear, y up from the road. The front wheel comes first, and the car may face either way. The wheels give scale and tilt; the ends come out short, for they lie farther from the lens.
"""
import json
import math
import sys
from pathlib import Path


class Side:
    def __init__(self, path):
        self.D = json.loads(Path(path).read_text())
        (ax, ay), (bx, by) = self.D['wheels']
        self.way = 1 if bx > ax else -1                    # -1: the car faces right
        self.at, self.tilt = (ax, ay), math.atan2(by - ay, (bx - ax) * self.way)
        self.scale = math.dist((ax, ay), (bx, by)) / self.D['wheelbase']
        self.radius = self.D['tyre'] / self.scale

    def metres(self, p):
        """From the front axle, and up from the road."""
        dx, dy, c, s = (p[0] - self.at[0]) * self.way, p[1] - self.at[1], math.cos(self.tilt), math.sin(self.tilt)
        return ((dx * c + dy * s) / self.scale, self.radius - (dy * c - dx * s) / self.scale)


if __name__ == '__main__':
    from PIL import Image, ImageDraw
    k = Side(sys.argv[1])
    D, lines = k.D, {n: [k.metres(p) for p in v] for n, v in k.D['lines'].items()}
    out = lines['outline']
    front, rear, top = min(p[0] for p in out), max(p[0] for p in out), max(p[1] for p in out)
    print(f'{k.scale:.1f} pixels a metre, tilt {math.degrees(k.tilt):.2f} degrees, wheel {k.radius:.3f} m')
    print(f'length {rear - front:.3f} (true {D["size"][0]}), height {top:.3f} (true {D["size"][2]}), front overhang {-front:.3f}, rear {rear - D["wheelbase"]:.3f}')
    for n, v in lines.items():
        print(n, ' '.join(f'{s:.2f},{y:.2f}' for s, y in v))
    m = Image.open(sys.argv[2]).convert('RGB')
    g = ImageDraw.Draw(m)
    tones = ['#00e5ff', '#ffe600', '#39ff14', '#ff9d00', '#ffffff', '#b388ff']
    for i, v in enumerate(D['lines'].values()):
        g.line([tuple(p) for p in v], fill=tones[i % len(tones)], width=3)
    for (x, y), r in zip(D['wheels'], D['arches'].values()):
        for q, c in ((r, '#00e5ff'), (D['tyre'], '#ffe600')):
            g.ellipse([x - q, y - q, x + q, y + q], outline=c, width=3)
    m.save(sys.argv[3])
