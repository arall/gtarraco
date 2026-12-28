"""Which cars there are in Tarragona, and how many of each: writes public/cars/fleet.json from the register of the DGT.

python3 scripts/street/fleet.py <parque_vehiculos_202512_PROVINCIA.zip>      from https://www.dgt.es/microdatos/Parque/ ; a zip with the file of province 43 alone will do

The register (www.dgt.es, "Microdatos de parque de vehiculos", CC BY 4.0, 1.6 GB) has one line a vehicle with the town of its owner.
Only totals are written, never a line of it. public/cars/catalogue.json says which models we know: brand, a pattern for the name, first and
last year, [length, width, height, wheelbase] in metres. A new car is a new entry there; then run this again.

  - The DGT hides the model where five or fewer are alike. Such cars are shared out over the cars of the same brand and about the same age.
  - Two generations sold in the same year share that year equally.
  - `registered` counts what is on paper. `weight` is what one meets in the street: old cars stay on the register and are hardly driven.
    `kg` and `kw` are the middle ones of the cars in the town: empty weight and a driver of 75 kg, power of the engine.
  - Of a hybrid the register has the petrol engine alone. HYBRID says what both motors give together: from memory.
    USE is a GUESS of how much a car of each age is about, not a measurement.
"""
import collections
import csv
import io
import json
import re
import statistics
import sys
import zipfile

TOWN, YEAR = '43148', 2025
USE = [(10, 1.0), (15, 0.8), (20, 0.55), (25, 0.3), (30, 0.1), (200, 0.02)]   # up to so many years old: share that is about
HYBRID = {('TOYOTA', 54): 74, ('TOYOTA', 68): 85, ('TOYOTA', 72): 90, ('TOYOTA', 112): 135}   # kW of the engine: kW of both
KINDS = {'TURISMOS': 'car', 'MOTOCICLETAS': 'motorcycle', 'CICLOMOTORES': 'moped', 'FURGONETAS': 'van', 'CAMIONES': 'truck', 'AUTOBUSES': 'bus'}

use = lambda year: next(share for age, share in USE if YEAR - year <= age)
catalogue = json.load(open('public/cars/catalogue.json'))
for c in catalogue.values():
    c['find'] = re.compile(c['model'])

with zipfile.ZipFile(sys.argv[1]) as z:
    name = next(n for n in z.namelist() if n.startswith('43.'))
    lines = csv.reader(io.TextIOWrapper(z.open(name), 'latin-1'), delimiter='|', quoting=csv.QUOTE_NONE)
    head = [h.strip() for h in next(lines)]
    at = {k: head.index(k) for k in ('MUNICIPIO', 'MARCA', 'MODELO', 'FEC_PRIM_MATR', 'TIPO_DGT', 'TARA', 'KW')}
    rows = [[r[at[k]].strip() for k in ('MARCA', 'MODELO', 'FEC_PRIM_MATR', 'TIPO_DGT', 'TARA', 'KW')] for r in lines if r[at['MUNICIPIO']] == TOWN]

kinds, seen, hidden, figures = collections.defaultdict(lambda: [0, 0.0]), collections.Counter(), collections.Counter(), collections.defaultdict(list)
for brand, model, date, kind, empty, power in rows:
    year = int(date[-4:] or 0)
    if kind in KINDS:
        kinds[KINDS[kind]][0] += 1
        kinds[KINDS[kind]][1] += use(year)
    if kind == 'TURISMOS':
        if model and '\u00a1' not in model:
            seen[brand, model, year] += 1
            power = float(power.replace(',', '.') or 0)
            figures[brand, model, year].append((int(empty or 0), HYBRID.get((brand, round(power)), power)))
        else:
            hidden[brand, year] += 1

near = collections.Counter()   # visible cars of a brand by year, to share out the hidden ones
for (brand, _, year), n in seen.items():
    near[brand, year] += n
extra, lost = collections.Counter(), 0
for (brand, year), n in hidden.items():
    pool = {y: near[brand, y] for y in range(year - 2, year + 3) if near[brand, y]}
    total = sum(pool.values())
    if not total:
        lost += n
    for y, m in pool.items():
        extra[brand, y] += n * m / total

found, others, own = {k: collections.Counter() for k in catalogue}, collections.Counter(), {k: [] for k in catalogue}
for (brand, model, year), n in seen.items():
    n *= 1 + extra[brand, year] / near[brand, year]
    fits = [k for k, c in catalogue.items() if c['brand'] == brand and c['years'][0] <= year <= c['years'][1] and c['find'].search(model)]
    for k in fits:
        found[k][year] += n / len(fits)
        own[k] += figures[brand, model, year]
    if not fits:
        others[brand, re.split(r'[ ,]', re.sub(rf'^{re.escape(brand)} ', '', model))[0], year // 5 * 5] += n

cars = {k: {'registered': round(sum(v.values())), 'weight': round(sum(n * use(y) for y, n in v.items()), 1),
            'kg': round(statistics.median(m for m, _ in own[k] if m > 500)) + 75, 'kw': round(statistics.median(p for _, p in own[k] if p > 20)),
            'years': {str(y): round(n) for y, n in sorted(v.items()) if n >= 0.5}} for k, v in found.items()}
cars = dict(sorted(cars.items(), key=lambda c: -c[1]['weight']))
json.dump({'source': 'DGT, microdatos del parque de vehiculos, 31-12-2025, CC BY 4.0', 'town': TOWN,
           'kinds': {k: {'registered': n, 'weight': round(w)} for k, (n, w) in kinds.items()}, 'cars': cars},
          open('public/cars/fleet.json', 'w'), indent=1)

whole, paper = kinds['car'][1], kinds['car'][0]
print({k: (n, round(w)) for k, (n, w) in kinds.items()})
print(f"catalogue: {sum(c['registered'] for c in cars.values()) / paper:.0%} of {paper} registered cars, {sum(c['weight'] for c in cars.values()) / whole:.0%} of those in the street; {lost} could not be placed")
for k, c in cars.items():
    print(f"  {k:24}{c['registered']:6}{c['weight'] / whole:8.1%}")
print('most wanted next:')
for (brand, model, year), n in sorted(others.items(), key=lambda o: -o[1] * use(o[0][2] + 2))[:20]:
    print(f'  {brand} {model} from {year}: {n:.0f}')
