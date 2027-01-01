"""Where the photograph of the cabin was taken from: solved from places that the outside gives, then written into the cameras as `cabin`.

python3 scripts/street/car_models/inside.py CAR_inside.json CAR_cameras.json      run it again whenever the cameras of the outside are solved again
CAR_inside.json: { "size": [w, h], "f": pixels or null, "start": [x, y, s] of the eye, "points": [[[px, py], [x, y, s], what], ...] }, x < 0 on the car's left. Six or more: corners of windscreen and side windows, top of the dashboard, middle of the steering wheel.
Places read on the skin stand some centimetres outside the edge that is seen from within; for them, and for the lens, the miss may be up to 15 pixels.
"""
import json
import sys

import numpy as np

from cameras import look, project


def solve(D):
    from scipy.optimize import least_squares
    from scipy.spatial.transform import Rotation
    px, at = (np.array([p[i] for p in D['points']], float) for i in (0, 1))
    base = look(D['start'], [0, .95, .5])

    def cam(v):
        return dict(eye=v[:3], R=Rotation.from_rotvec(v[3:6]).as_matrix() @ base, f=np.exp(v[6]), size=D['size'])

    def miss(v):
        r = list(((project(cam(v), at) - px) / 10).ravel()) + list((v[:3] - D['start']) / .5)
        return r + ([(v[6] - np.log(D['f'])) / .03] if D.get('f') else [])
    s = least_squares(miss, [*D['start'], 0, 0, 0, np.log(D.get('f') or D['size'][0])])
    c = cam(s.x)
    return c, np.hypot(*(project(c, at) - px).T)


if __name__ == '__main__':
    D, C = json.load(open(sys.argv[1])), json.load(open(sys.argv[2]))
    c, off = solve(D)
    for (_, _, what), d in zip(D['points'], off):
        print(f'{d:6.1f} px  {what}')
    print('eye', np.round(c['eye'], 3), f"lens {c['f']:.0f} pixels; {len(off)} places for 7 unknowns", '' if len(off) >= 6 else '- too few to check one another')
    C['cameras']['cabin'] = {k: np.asarray(v).tolist() if k != 'size' else v for k, v in c.items()}
    json.dump(C, open(sys.argv[2], 'w'), indent=1)
