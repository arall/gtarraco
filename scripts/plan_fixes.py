"""Applies the hand-made corrections of local/plan_fixes.json to the plan in local/city.json. Can be run again at any time."""
import json

city = json.load(open('local/city.json'))
for k, fix in json.load(open('local/plan_fixes.json'))['rings'].items():
    b = city['buildings'][int(k)]
    old = [[b['r'][0][i], b['r'][0][i + 1]] for i in range(0, len(b['r'][0]), 2)]
    # exact corners where the correction only repeats a rounded one
    ring = [min(old, key=lambda q: (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2) if min((q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 for q in old) < 0.02 else p for p in fix['r']]
    b['r'][0], b['f'][0] = [c for p in ring for c in p], fix['f']
json.dump(city, open('local/city.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print('corrected')
