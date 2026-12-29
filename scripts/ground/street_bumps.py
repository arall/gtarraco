"""Rank base terrain irregularities along named street axes (read only).
python3 scripts/ground/street_bumps.py Enrejolat Ferrers Nau --top 10
Omit names for all streets. Each polyline is sampled separately every 25 cm.
Steps, bends and structures with custom ground can also produce peaks.
"""
import argparse
import json
import math
import struct
from pathlib import Path


def terrain(grid):
    nx, nz = grid['nx'], grid['nz']
    h = struct.unpack(f'<{nx*nz}h', Path('public/city/ground.bin').read_bytes())

    def height(x, z):
        # Same triangles as Ground.at, in centimetres. Skip points outside.
        a = (x - grid['x0']) / grid['step']
        b = (z - grid['z0']) / grid['step']
        if not (0 <= a < nx-1 and 0 <= b < nz-1):
            return None
        i, j = int(a), int(b)
        u, v, k = a-i, b-j, j*nx+i
        if u+v < 1:
            return h[k]*(1-u-v) + h[k+1]*u + h[k+nx]*v
        return h[k+nx+1]*(u+v-1) + h[k+1]*(1-v) + h[k+nx]*(1-u)
    return height


def profile(points, height):
    start = s = 0
    for a, b in zip(points, points[1:]):
        length = math.dist(a, b)
        if not length:
            continue
        while s <= start + length:
            x, z = (p + (q-p)*(s-start)/length for p, q in zip(a, b))
            yield x, z, height(x, z)
            s += .25
        start += length


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('names', nargs='*', help='street name fragments')
    parser.add_argument('--top', type=int, default=10)
    args = parser.parse_args()
    city = json.loads(Path('local/city.json').read_text())
    height = terrain(city['grid'])
    ranks = {'Grade change (pp, 1 m each side)': [], 'Chord residual (cm, ±4 m; negative = dip)': []}
    for street in city['streets']:
        name = street['n']
        if not name or (args.names and not any(n.casefold() in name.casefold() for n in args.names)):
            continue
        samples = list(profile(street['p'], height))
        for rows, radius in zip(ranks.values(), (4, 16)):
            for i in range(radius, len(samples)-radius):
                x, z, h = samples[i]
                left, right = samples[i-radius][2], samples[i+radius][2]
                if None in (left, h, right):
                    continue
                # Both differences cancel any constant longitudinal grade.
                value = left+right-2*h if radius == 4 else h-(left+right)/2
                if abs(value) >= .05:
                    rows.append((abs(value), value, name, x, z))
    for title, rows in ranks.items():
        print(title)
        shown = []
        for _, value, name, x, z in sorted(rows, reverse=True):
            if len(shown) >= args.top:
                break
            if any(n == name and math.hypot(x-a, z-b) < 4 for n, a, b in shown):
                continue
            shown.append((name, x, z))
            print(f'{value:+7.1f}  x,z={x:.2f},{z:.2f}  {name}')


if __name__ == '__main__':
    main()
