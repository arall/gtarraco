"""Correct the pedestrian frontage south of Prim on a staging copy.

python scripts/ground/prim_sud_levels.py STAGING (contains ground.bin and panos.json).
Writes STAGING/candidate/ground.bin. The car passed only the ends; interpolate
between these controls using the plate thresholds, not a straight road grade.
"""
import json
from pathlib import Path
import sys

import numpy as np


def at(g, x, z):
    # Same diagonal as Ground.now.
    i, u = divmod((x + 1250) / 4, 1)
    j, v = divmod((z + 950) / 4, 1)
    (a, b), (c, d) = g[int(j):int(j)+2, int(i):int(i)+2]
    if u + v < 1:
        return a * (1-u-v) + b*u + c*v
    return d + (c-d)*(1-u) + (b-d)*(1-v)


def adjust(g, panos):
    # docs/ground.md: 2.12 m camera, 22 cm offset to the laser datum.
    west, east = [round(100*(panos[k]['alt'] - 1.90)) for k in ('7361259', '7361196')]
    # Camera positions (-387.08,449.67), (-330.01,457.21). Preserve both
    # intersections. Estimated intermediate profile in cm, allowing a small
    # fall from the sill to the street, then climbing past the garage.
    x = [-387.08, -378, -370, -366, -354, -350, -346, -342, -338, -330.01]
    y = [west, west+34, 789, 795, 821, 842, 859, 864, east-92, east]
    out = g.copy()
    for xx in range(-378, -337, 4):
        for zz in range(442, 459, 4):
            t = zz - (444.4 + (xx + 380.18)*.251)
            if -5 < t < 6:
                level = round(np.interp(xx, x, y) - 1.5*t)
                j, i = (zz+950)//4, (xx+1250)//4
                out[j, i] = min(g[j, i], level)
    # Keep the garage apron below its 8.67 m sill, including the tile lift.
    # Along Rebolledo the basement grilles start at 8.51 m. Ease the fall
    # towards the side entrance (8.30 m) before the last turn to the west.
    # These intermediate levels are estimated; leave the glazed entry alone.
    for zz, row in [
        (426, {-374: 890, -370: 943}),
        (430, {-378: 819, -374: 827, -370: 845}),
        (434, {-378: 805, -374: 829, -370: 850}),
        (438, {-378: 787, -374: 808, -370: 824}),
        (450, {-346: 862, -342: 865}),
        (454, {-346: 859, -342: 861}),
    ]:
        for xx, level in row.items():
            out[(zz+950)//4, (xx+1250)//4] = level
    return out


def main(folder):
    g = np.fromfile(folder/'ground.bin', '<i2').reshape(476, 626)
    panos = json.loads((folder/'panos.json').read_text(encoding='utf8'))
    out = adjust(g, panos)
    assert np.array_equal(adjust(out, panos), out)
    j, i = np.where(out != g)
    assert np.all((218 <= i) & (i <= 228) & (344 <= j) & (j <= 352))
    assert np.all((-3 <= g-out) & (g-out <= 500))
    print(len(i), 'nodes changed; largest cut (cm)', (g-out).max())
    # Absolute sills: original wall midpoint on triangles plus h0, cm.
    for name, a, b, sill in [('side', (-375.29,433.40), (-375.83,434.61), 830),
                             ('entrance', (-368.928,447.221), (-365.776,448.011), 800),
                             ('garage', (-346.443,452.861), (-342.612,453.825), 866.8)]:
        for grid in (g, out):
            h = [at(grid, *p) for p in np.linspace(a, b, 101)]
            print(name, round(min(h), 1), round(max(h), 1), 'cm')
        assert sill-18 <= min(h) <= max(h) <= sill+1
    dst = folder/'candidate'
    dst.mkdir(exist_ok=True)
    out.tofile(dst/'ground.bin')


if __name__ == '__main__':
    main(Path(sys.argv[1]))
