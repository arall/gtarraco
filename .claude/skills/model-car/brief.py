"""Print the acceptance criteria and one stage from the current guide."""
import argparse
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('step', choices=[*'123456', 'review'])
step = parser.parse_args().step
guide = Path(__file__).resolve().parents[3] / 'docs/modelled_cars.md'
sections = guide.read_text(encoding='utf-8').split('\n## ')[1:]
keys = ['What a car must pass\n']
if step != 'review':
    keys.append(step + '. ')
for key in keys:
    matches = [s for s in sections if s.startswith(key)]
    if len(matches) != 1:
        parser.error(f'Check headings in {guide}: expected one section for {key!r}')
    print('## ' + matches[0].rstrip())
