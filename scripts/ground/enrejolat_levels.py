"""Run python scripts/ground/enrejolat_levels.py STAGING on an isolated project copy.

Read STAGING/public/city/{ground.bin,circus.json} and STAGING/local/city.json.
Only write STAGING/candidate/ground.bin. The old 4 m grid mixes the upper
walk with Trinquet Vell. Continue the neighbouring street grade under 3405
and across the top of the retaining wall. Check the lower landing and
report the effect on the back of the house before considering integration.
The gap between 3407 and 3412 is horizontal and outside this correction.
"""
import json
import sys
from pathlib import Path

import numpy as np


def sample(h, points):
    # Ground.now uses two triangles, not the bilinear interpolation in views.py.
    x, z = (np.asarray(points) + [1250, 950]).T / 4
    i, j = x.astype(int), z.astype(int)
    u, v = x - i, z - j
    a, b, c, d = (h[j + r, i + s] for r, s in ((0, 0), (0, 1), (1, 0), (1, 1)))
    return np.where(u + v < 1, a * (1-u-v) + b*u + c*v,
                    d + (c-d)*(1-u) + (b-d)*(1-v)) / 100


def main(root):
    data = root / 'public/city'
    city = json.loads((root / 'local/city.json').read_text(encoding='utf8'))
    g = city['grid']
    if (g['x0'], g['z0'], g['step']) != (-1250, -950, 4):
        raise ValueError('Unexpected grid')
    raw = np.fromfile(data / 'ground.bin', '<i2').reshape(g['nz'], g['nx'])
    candidate = raw.copy()
    # Estimated from the adjacent upper nodes, checked against the drive.
    for x, z, old, new in [(202, -46, 5195, 5698), (210, -42, 5122, 5720),
                           (214, -38, 5108, 5721), (210, -38, 4999, 5718)]:
        j, i = (z+950)//4, (x+1250)//4
        if raw[j, i] != old:
            raise ValueError(f'Check input at {x},{z}: {raw[j,i]} cm')
        candidate[j, i] = new

    before, after = raw.copy(), candidate.copy()
    for i, j, y in json.loads((data / 'circus.json').read_text())['nodes']:
        assert before[j, i] == after[j, i], 'Circus would override the patch'
        before[j, i] = after[j, i] = round(100*y)
    rings = {b['id']: np.array(b['r'][0]).reshape(-1, 2) for b in city['buildings']
             if not b.get('gone')}
    a, b, c, d = rings['c3733405CF5533D']
    for name, start, end in [('front', a, b), ('parapet', [208.6, -46.4], [213.9, -41])]:
        line = np.linspace(start, end, 401)
        old, new = (sample(grid, line) for grid in (before, after))
        print(name, 'range before/after (m)', np.round([old.min(), old.max(), new.min(), new.max()], 3))
        if name == 'front':
            assert np.max(np.abs(np.diff(new))) < .002
        else:
            # The next node (206,-42) also supports the lower landing.
            # Its residual dip needs a finer grid to avoid lifting that landing.
            assert new.min() > 56.2
    side = sample(after, np.linspace(b, c, 401))
    assert np.max(np.diff(side)) < .002
    lower = np.linspace(c, d, 201)
    print('rear wall max rise (m)', round(np.max(sample(after, lower)-sample(before, lower)), 3))
    landing = lower + [-.58, .81]
    assert np.array_equal(sample(before, landing), sample(after, landing))
    # x, z and camera minus 1.90 m, from the ICGC drive on the upper street.
    drive = np.array([[198.64, -57.06, 56.69], [203.05, -54.74, 56.86],
                      [207.44, -52.40, 57.06], [211.86, -50.06, 57.20], [216.34, -47.81, 57.26]])
    error = np.max(np.abs(sample(after, drive[:, :2]) - drive[:, 2]))
    print('drive max error (m)', round(error, 3))
    assert error < .05
    gap = rings['c3733407CF5533D'][1] - rings['c3733412CF5533D'][3]
    print('3407/3412 plan gap (m)', round(np.linalg.norm(gap), 3))
    out = root / 'candidate'
    out.mkdir(exist_ok=True)
    with (out / 'ground.bin').open('xb') as f:
        candidate.tofile(f)


if __name__ == '__main__':
    main(Path(sys.argv[1]))
