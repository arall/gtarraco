"""Where a thing really is that stands out from the wall: plates enlarge whatever is nearer to the camera than the wall.

usage: true_at.py <wall>_v<n> x,h,out [x,h,out ...]    x and h as read off the ruler of that plate, `out` in metres
       true_at.py <wall> v0:x,h v1:x,h [v2:x,h ...]     the same corner read in two or more plates: finds x, h and `out`
`out` counts from the line of the plan. In the descriptions it counts from the face of the wall: where the real wall stands off the plan
(solve a corner of the bare wall; `depth` in local/plates/houses.json is near it) take that distance away from a solved `out`, and add it to one you give.
Solve `out` from one sharp corner in three views before reading any height. A large `rest` means that the readings are
not of the same corner. Only for the single views; the clean plate is put together from several cameras.
"""
import json
import re
import sys

import numpy as np

sys.path.insert(0, 'scripts/panos')
import views

name, n = re.fullmatch(r'(?:.*/)?(c\w{14}_\d+)(?:_v(\d))?(?:\.jpg)?', sys.argv[1]).groups()
world = views.World()
wall = next(w for w in world.walls() if world.name(w['b'], w['ring'], w['edge']) == name)
depth = next(w for h in json.load(open('local/plates/houses.json')).values() for w in h['walls'] if w['wall'] == name).get('depth', 0)
seen = world.look(wall, 8)
d = (wall['q'] - wall['p']) / wall['len']
mid = (wall['p'] + wall['q']) / 2
street = float(world.height([mid[0]], [mid[1]])[0])


def camera(i):
    """x, h and distance from the wall of the camera of plate i."""
    eye = world.eye[seen[int(i)][1]]
    to = eye[[0, 2]] - wall['p']
    return wall['len'] - float(to @ d), float(eye[1] - street), float(to @ [d[1], -d[0]])


if n is not None:
    ex, eh, off = camera(n)
    print(f'camera at x {ex:.1f}, h {eh:.1f}, {off:.1f} m from the wall; the plate is true for things {depth:.2f} m out')
    for a in sys.argv[2:]:
        x, h, out = map(float, a.split(','))
        k = (off - out) / (off - depth)
        print(a, '-> x', round(ex + (x - ex) * k, 2), 'h', round(eh + (h - eh) * k, 2))
else:
    # x = ex + (rx - ex) * (off - out) / (off - depth), the same for h: linear in x, h and out
    rows, right = [], []
    for a in sys.argv[2:]:
        v, at = a.split(':')
        x, h = map(float, at.split(','))
        ex, eh, off = camera(v.lstrip('v'))
        for r, e, unit in ((x, ex, (1, 0)), (h, eh, (0, 1))):
            slope = (r - e) / (off - depth)
            rows.append([*unit, slope])
            right.append(e + slope * off)
    rows, right = np.array(rows), np.array(right)
    x, h, out = np.linalg.lstsq(rows, right, rcond=None)[0]
    rest = np.abs(rows @ [x, h, out] - right).max()
    print(f'x {x:.2f} h {h:.2f} out {out:.2f} rest {rest:.2f}' + ('  readings do not agree' if rest > 0.12 else ''))
