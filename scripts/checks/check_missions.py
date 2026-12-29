"""Checks the missions: every name leads somewhere, every text is there in three languages (those of the police radio too), every sound says how it was made. npm run build stops when it fails.

python3 scripts/checks/check_missions.py
"""
import glob
import json
import os
import sys

bad = []
load = lambda p: json.load(open(p))
places = {p['id']: p for p in load('public/city/places.json') + load('public/city/places_own.json')}
items, names = load('public/items.json'), load('public/missions/index.json')


def texts(what, t):
    for l in ('ca', 'es', 'en'):
        if not (isinstance(t, dict) and t.get(l)):
            bad.append(f'{what}: no text in {l}')


for i, it in items.items():
    texts(f'item {i}', it['name'])
    bad += [f'item {i}: nobody is a {k}' for k in it.get('at', []) if k not in {p['kind'] for p in places.values()}]
    if it.get('at') and not it.get('price'):
        bad.append(f'item {i}: sold without a price')
for m in names:
    d = load(f'public/missions/{m}/mission.json')
    bad += [f'{m}: comes after {n}, which is no mission' for n in d.get('after', []) if n not in names]
    texts(f'{m} title', d['title'])
    for n, s in enumerate(d['steps']):
        w = f'{m} step {n}'
        texts(w, s.get('goal'))
        wrong = s.get('wrong', {})
        bad += [f'{w}: no place {p}' for p in [s.get('at'), *s.get('empty', [])] if p and p not in places]
        bad += [f'{w}: no item {i}' for i in [s.get('item'), s.get('give', {}).get('eat'), *s.get('items', []), *wrong.get('items', [])] if i and i not in items]
        bad += [f'{w}: no scene {c}' for c in [s.get('scene'), wrong.get('scene')] if c and c not in d['scenes']]
    for name, s in d['scenes'].items():
        w, sheet = f'{m}/{name}', f'public/missions/{m}/{name}.ai.json'
        for l in s['lines']:
            texts(f"{w} {l['id']}", l['text'])
            if not os.path.exists(f"public/characters/{l['who']}.json"):
                bad.append(f"{w}: no character {l['who']}")
            elif not os.path.exists('public/people/humans/%s.glb' % load('public/characters/%s.json' % l['who']).get('body')):
                bad.append(f"{w}: {l['who']} has no body")
        if os.path.exists(sheet) and [(l['id'], l['who'], l['text'], l.get('say')) for l in load(sheet)['lines']] != [(l['id'], l['who'], l['text']['ca'], l.get('say')) for l in s['lines']]:
            bad.append(f'{w}: the lines have changed since they were spoken; run scripts/street/voices.py {m} {name}')
radio = load('public/radio/lines.json')
for l in radio['lines']:
    for n, q in enumerate(l['say']):
        texts(f"radio {l['id']} {n}", {'ca': q['text'], 'es': q.get('es'), 'en': q.get('en')})
kinds = radio['pieces']
for v in {v for k in (kinds['place']['streets'], kinds['place']['near'], kinds['place']['zones'], kinds['car']['models'], kinds['car']['bodies'], kinds['colour'], {0: kinds['place']['else'], 1: kinds['car']['else']}) for v in k.values()}:
    texts(f'radio piece {v}', {'ca': v, **kinds['texts'].get(v, {})})
for f in glob.glob('public/missions/*/*.mp3'):
    sheet = f[:-3] + 'ai.json'
    if not os.path.exists(sheet):
        bad.append(f'{f}: nothing says how it was made ({os.path.basename(sheet)})')
    elif not all(v.get('id') and v.get('model') for v in load(sheet)['voices'].values()):
        bad.append(f'{sheet}: a voice without id or model')
for b in bad:
    print('MISSION', b)
print(f'{len(names)} missions, {len(bad)} faults')
sys.exit(1 if bad else 0)
