"""Checks the fronts in local/fronts/<wall>.json and the houses in local/houses/<id>.json, and gathers them in local/fronts.json.

The game does not load that whole file: it starts with local/fronts_index.json, which has of every wall only what the houses are
built from, and fetches the rest by tiles of 50 m, local/front_tiles/<tile>.json, where the rider goes (src/fronts/make.js).
A wall of an old piece outside the zones is called c_<place in local/city.json>_0_<edge>.json: scripts/houses/split_blocks.py must never move those places."""
import glob
import json
import math
import os
import re

plates = json.load(open('local/plates/houses.json')).values()
lens = {w['wall']: w['len'] for h in plates for w in h['walls']}
zones = {w['wall']: h.get('zone') for h in plates for w in h['walls']}
places = {w['wall']: h['at'] for h in plates for w in h['walls']}
buildings = json.load(open('local/city.json'))['buildings']
# Plan corrections can move corners after the plates were made.
for building in buildings:
    if building.get('gone') or not building['id'].startswith('c'):
        continue
    ring = building['r'][0]
    for i in range(0, len(ring), 2):
        wall = f"{building['id']}_{i // 2}"
        if wall in lens:
            j = (i + 2) % len(ring)
            lens[wall] = math.dist(ring[i:i + 2], ring[j:j + 2])


def old_piece(name):
    """The name the game has for a wall of an old piece; notes its length and place."""
    k, e = (int(v) for v in re.fullmatch(r'c_(\d+)_0_(\d+)', name).groups())
    p, wall = buildings[k]['r'][0], f'{k}_0_{e}'
    if not buildings[k].get('gone') and buildings[k]['id'][0] != 'c':
        # The game keeps the original edge key even when parcels change the ring.
        if 'was' in buildings[k]:
            e = next((i for i, cut in enumerate(buildings[k]['was']) if cut[0] == e), None)
            if e is None:
                return wall
        j = (e + 1) % (len(p) // 2)
        lens[wall], zones[wall], places[wall] = math.dist(p[2 * e:2 * e + 2], p[2 * j:2 * j + 2]), None, [(p[2 * e] + p[2 * j]) / 2, (p[2 * e + 1] + p[2 * j + 1]) / 2]
    return wall


def luminance(rgb):
    def linear(v):
        v /= 255
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return sum(w * linear(v) for w, v in zip((0.2126, 0.7152, 0.0722), rgb))


def sign_warnings(wall, sections):
    for i, section in enumerate(sections):
        extras = section.get('extras')
        if not isinstance(extras, list):
            continue
        for j, e in enumerate(extras):
            if not isinstance(e, dict) or e.get('type') != 'sign' or 'board' in e:
                continue
            skin, text, ink = e.get('skin'), e.get('text'), e.get('ink')
            if isinstance(skin, dict) and skin.get('t') is not None:
                continue
            if not isinstance(text, str) or not text.strip():
                continue
            if not isinstance(ink, list) or len(ink) != 3 or not all(type(v) in (int, float) and 0 <= v <= 255 for v in ink):
                continue
            # Default board in src/fronts/ground.js, for extras only.
            dark, light = sorted((luminance(ink), luminance([226, 224, 216])))
            ratio = (light + 0.05) / (dark + 0.05)
            if ratio < 1.5:
                yield (f'{wall}: sections[{i}].extras[{j}] sign {text!r}: low contrast '
                       f'({ratio:.2f}:1) on default board; check board or ink')


def porch_warnings(wall, sections):
    # Rear openings use facade coordinates. A custom plan can turn the back.
    for section in sections:
        for porch in section.get('ground', []):
            back = porch.get('back')
            if porch.get('kind') != 'porch' or porch.get('plan') or not isinstance(back, dict):
                continue
            starts = porch.get('xs') or [porch['x0']]
            width = porch['x1'] - porch['x0']
            bays = porch.get('openings') or [{'x0': x, 'x1': x + width} for x in starts]
            left, right = porch.get('inner') or [
                max(section['x0'] + .05, min(b.get('x0', porch['x0']) for b in bays) - .35),
                min(section['x1'] - .05, max(b.get('x1', porch['x1']) for b in bays) + .35)]
            for opening in back.get('ground', []):
                if 'x0' not in opening or 'x1' not in opening:
                    continue
                span = opening['x1'] - opening['x0']
                for x in opening.get('xs') or [opening['x0']]:
                    if x >= right or x + span <= left:
                        yield f'{wall}: rear opening at {x:.2f} outside porch {left:.2f}..{right:.2f}; use facade x coordinates'


out, bad = {}, []
for path in sorted(glob.glob('local/fronts/c*.json')):
    wall = os.path.basename(path)[:-5]
    if re.fullmatch(r'c_\d+_0_\d+', wall):
        wall = old_piece(wall)
    elif not re.fullmatch(r'c\w{14}_\d+', wall):
        continue
    if wall not in lens:
        continue
    try:
        spec = json.load(open(path))
        s = sorted(spec['sections'], key=lambda c: c['x0'])
        # A fenced yard can have a low plinth instead of a full storey.
        low = any(c['top'] <= 2 for c in s)
        house = 'local/houses/' + wall.split('_')[0] + '.json'
        yard = low and os.path.exists(house) and any(
            b.get('roof') == 'none' and str(b.get('wall')) == wall.split('_')[-1]
            for b in json.load(open(house)).get('bodies', []))
        assert s and all(c['x1'] > c['x0'] and c['top'] > (0 if yard else 2) for c in s), 'empty section'
        gaps = [round(b['x0'] - a['x1'], 2) for a, b in zip(s, s[1:]) if abs(b['x0'] - a['x1']) > 0.03]
        end = lens[wall] - s[-1]['x1']
        if gaps or s[0]['x0'] > 0.03 or abs(end) > 0.03:
            bad.append(f"{wall}: start {s[0]['x0']} gaps {gaps} end {end:.2f}")
        bad.extend(sign_warnings(wall, spec['sections']))
        bad.extend(porch_warnings(wall, s))
        spec['wall'], spec['zone'] = wall, zones[wall]
        out[wall] = spec
    except (ValueError, KeyError, AssertionError, TypeError) as e:
        bad.append(f'{wall}: {e!r}')
out['_houses'] = {}
for path in sorted(glob.glob('local/houses/c*.json')):
    try:
        out['_houses'][os.path.basename(path)[:-5]] = json.load(open(path))
    except ValueError as e:
        bad.append(f'{path}: {e!r}')


def save(path, what):
    """In one go, and only if it is new: the game may be reading."""
    text = json.dumps(what, separators=(',', ':'), ensure_ascii=False)
    if os.path.exists(path) and open(path, encoding='utf8').read() == text:
        return
    with open(f'{path}.{os.getpid()}', 'w', encoding='utf8') as f:
        f.write(text)
    os.replace(f'{path}.{os.getpid()}', path)


def glass(c):
    """Share of a section that is openings: far away it is only a darker wall."""
    area = sum(max(0, q['x1'] - q['x0']) * max(0, q['h1'] - q['h0']) * max(1, len(q.get('xs') or [])) * max(1, len(q.get('hs') or []))
               for q in (c.get('windows') or []) + (c.get('ground') or []) if all(isinstance(q.get(k), (int, float)) for k in ('x0', 'x1', 'h0', 'h1')))
    return round(min(1, area / ((c['x1'] - c['x0']) * c['top'])), 2)


def light(spec, tile):
    """What relief.js, sight.js, floors.js and measured.js ask of a wall before anybody comes near it; `hums`: middle [x, h] of its air conditioners, for src/audio/hum.js."""
    sections = []
    for s in spec['sections']:
        c = {k: s[k] for k in ('x0', 'x1', 'top', 'skin', 'base') if k in s}
        c['trims'] = [t for t in s.get('trims') or [] if t.get('type') in ('parapet', 'cornice')]
        c['ground'] = [g for g in s.get('ground') or [] if g.get('kind') in ('porch', 'passage')]
        sections.append({**{k: v for k, v in c.items() if v != []}, 'glass': glass(s)})
    hums = [[round((e['x0'] + e['x1']) / 2, 1), round((e['h0'] + e['h1']) / 2, 1)] for s in spec['sections'] for e in s.get('extras') or [] if e.get('type') == 'ac' and all(isinstance(e.get(k), (int, float)) for k in ('x0', 'x1', 'h0', 'h1'))]
    return {'wall': spec['wall'], 'zone': spec['zone'], 'tile': tile, 'sections': sections, **({'hums': hums} if hums else {})}


WHOLE = ('c3836902CF5533F', 'c3836901CF5533F')  # src/city/seu.js changes the descriptions of these two at the start
index, tiles = {'_houses': out['_houses']}, {}
for wall, spec in out.items():
    if wall == '_houses':
        continue
    if wall.startswith(WHOLE):
        index[wall] = spec
        continue
    tile = '_'.join(str(math.floor(v / 50)) for v in places[wall])
    tiles.setdefault(tile, {})[wall] = spec
    index[wall] = light(spec, tile)
os.makedirs('local/front_tiles', exist_ok=True)
for tile, walls in tiles.items():
    save(f'local/front_tiles/{tile}.json', walls)
for path in glob.glob('local/front_tiles/*.json'):
    if os.path.basename(path)[:-5] not in tiles:
        os.remove(path)
save('local/fronts_index.json', index)
save('local/fronts.json', out)
print('fronts', len(out) - 1, 'of', len(lens), 'houses', len(out['_houses']))
print('\n'.join(bad))
