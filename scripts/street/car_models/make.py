"""From the modules of a car to the files of the game, and the pictures to judge it by, each beside its photograph.

python3 scripts/street/car_models/make.py CAR [fast] [game]      CAR: its module, as `leon` (which.py)
fast: coarse, 20 mm in place of 12, for a look while modelling. game: also writes public/cars/fine/; without it all stays in local/cars/CAR/out/.
Pictures: pair_<photo>.png, above the photograph and below the car through the same camera, full and driven; round.png, from around and within; levels.png, `near`, `light` and `far` through the cameras of the photographs, larger than they are ever seen; picture.png, what drawn.py drew. They show photographs: never commit them.
OUT: another folder for all this, needed when several work on one car at once. BLENDER: its path, when not on a Mac. The last lines tell what is over its budget and what pokes out of the skin: both have to be empty.
"""
import json
import os
import subprocess
import sys
import time
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE))
from which import car as load

name, *how = sys.argv[1:]
car, home = load(name), Path('local/cars') / name
out = Path(os.environ.get('OUT') or home / 'out')
out.mkdir(parents=True, exist_ok=True)
blender = os.environ.get('BLENDER', '/Applications/Blender.app/Contents/MacOS/Blender')
faults = []


def run(what, *words):
    begun = time.time()
    r = subprocess.run([str(w) for w in words], capture_output=True, text=True)
    text = r.stdout + r.stderr
    (out / f'{what}.txt').write_text(text)
    if r.returncode or 'Traceback' in text or 'Error:' in text:
        sys.exit(f'{what} failed:\n{text[-1800:]}')
    print(f'{what}: {time.time() - begun:.0f} s')
    return text


text = run('build', sys.executable, HERE / f'{name}_car.py', out / 'car.npz', '.020' if 'fast' in how else '.012')
faults += [q for q in text.splitlines() if q.startswith('OUT OF')]
for level in ('driven', 'street', 'light', 'far'):
    run(level, sys.executable, HERE / 'lighten.py', out / 'car.npz', out / f'{level}.npz', 1, level)
fine = Path('public/cars/fine') if 'game' in how else out / 'fine'
print(run('bake', sys.executable, HERE / 'bake.py', out / 'driven.npz', fine, car.GAME, *(out / f'{q}.npz' for q in ('street', 'light', 'far'))).splitlines()[0][:400])

blob = (fine / f'{car.GAME}.bin').read_bytes()
head = json.loads(blob[4:4 + int(np.frombuffer(blob[:4], '<u4')[0])])['meshes']
count = {'modelled': 0, 'near': 0, 'light': 0, 'far': 0}
for n, h in head.items():
    q = n.split('_')[0]
    count[q if q in count else 'modelled'] += h['m'] // 3 * (4 if n.endswith('wheel') else 1)
most = json.loads(Path('scripts/checks/budgets.json').read_text())['budgets']['car with wheels']
for q, n in count.items():
    print(f'  {q}: {n} triangles of {most[q]}')
    if n > most[q]:
        faults.append(f'{q} is {n - most[q]} triangles over its budget')

D = np.load(out / 'driven.npz')
for key in [q[:-2] for q in D.files if q.endswith('|p') and q.split('|')[1] == 'paint' and q.split('|')[2] in ('skin', 'mirror', 'handle', 'spoiler')]:
    p, n, t = D[key + '|p'], D[key + '|n'], D[key + '|t']      # the game shows the back of paint dark
    a = np.linalg.norm(np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]), axis=1)
    inward = ((p[t].mean(1) - (p.min(0) + p.max(0)) / 2) * n[t].sum(1)).sum(1) < 0
    if a[inward].sum() > a.sum() * .6:
        faults.append(f'{key.split("|")[2]}: its paint looks inwards and will be dark; turn its triangles round')

views = [(n, f'{n}:{",".join(map(str, box))}:{box[2] - box[0]}') for n, (_, box) in car.VIEWS.items()]
m, (w, x, y) = car.BASE, car.STEERING[0]
ROUND = {'nose': f'@-2.4,1.0,-3.0:-.35,.6,-.2:38', 'tail': f'@-2.3,1.1,{m + 2.6}:-.4,.7,{m + .3}:38', 'flank': f'@-5.5,1.1,{m / 2}:0,.72,{m / 2}:38', 'inside_drive': f'@{w},{x + .26},{y + .52}:{w + .22},{x + .04},{y - .5}:20', 'inside_seats': f'@.02,{x + .16},{y}:{w},{x - .10},{y + .72}:17', 'above': f'@-3.2,3.4,-2.2:0,.7,{m / 2}:34'}
draw = lambda src, tag, jobs: run(f'draw_{tag}', blender, '--background', '--factory-startup', '--python', HERE / 'through.py', '--', out / f'{src}.npz', HERE / f'{name}_cameras.json', *(f'{out}/{tag}_{n}.png={job}' for n, job in jobs))
draw('car', 'full', views)
os.environ['BLEND'] = str(out / f'{name}.blend')
draw('driven', 'driven', views + list(ROUND.items()))
for n, (photo, box) in car.VIEWS.items():
    a = [Image.open(home / photo).convert('RGB').crop(box)] + [Image.open(out / f'{t}_{n}.png').convert('RGB') for t in ('full', 'driven')]
    s = Image.new('RGB', (a[0].size[0], a[0].size[1] * 3))
    for i, im in enumerate(a):
        s.paste(im.resize(a[0].size), (0, i * a[0].size[1]))
    s.save(out / f'pair_{n}.png')
s = Image.new('RGB', (1920, 1620))
for i, n in enumerate(ROUND):
    s.paste(Image.open(out / f'driven_{n}.png').convert('RGB').resize((960, 540)), (i % 2 * 960, i // 2 * 540))
s.save(out / 'round.png')
os.environ.pop('BLEND')
outside = [(n, f'{job.rsplit(":", 1)[0]}:960') for n, job in views if n != 'cabin'][:2]
pictures = []
for level in ('street', 'light', 'far'):
    draw(level, level, outside)
    pictures.append([Image.open(out / f'{level}_{n}.png').convert('RGB') for n, _ in outside])
high = max(im.size[1] for im in pictures[0])
s = Image.new('RGB', (960 * len(outside), high * 3))
for i, row in enumerate(pictures):
    for j, im in enumerate(row):
        s.paste(im, (j * 960, i * high))
s.save(out / 'levels.png')
Image.fromarray(np.load(out / 'driven.npz')['@colour']).save(out / 'picture.png')
print('look at', *(f'{out}/{q}.png' for q in ('round', 'levels', 'picture', *(f'pair_{n}' for n in car.VIEWS))))
print('\n'.join(['FAULTS', *faults]) if faults else 'no faults that numbers can tell')
sys.exit(bool(faults))
