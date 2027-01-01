"""Looks for photographs, and what else must not be published, in what is about to be shared.

python3 scripts/checks/check_open.py          what is staged (the hook in .githooks/ runs this before every commit)
python3 scripts/checks/check_open.py --all    every file that git has or would take, the check of GitHub Actions
Pictures are allowed only where PICTURES names them; a file is known by its first bytes, whatever it is called.
"""
import json
import os
import re
import subprocess
import sys

PICTURES = [r'public/tex/.+\.jpg', r'public/city/(amphitheatre|balco|palmeres|seafront|walls)\.png', r'public/city/(ground|step|yards_ground)\.webp', r'public/city/ground_kinds\.png', r'public/city/(despullats|admiral|america|europa|asia|africa)_n\.webp', r'public/cover\.webp', r'public/cars/fine/\w+_(colour|sheen|lights)\.webp', r'public/people/(humans|folk)/\w+\.webp', r'public/city/(far|orto)\.jpg', r'data/orto_(far|near)\.jpg', r'docs/models\.jpg',
            r'data/mdsn_[ev]025\.bin']   # the last: heights of the national LiDAR, kept as TIFF
LOCAL = [r'local/(city|city_blocks|zones|batches|plan_fixes|colours|roofs|roof_colours)\.json', r'local/fronts/c\w+_\d+\.json', r'local/(houses|reviews)/c\w+\.json', r'local/plates/houses\.json', r'local/relief/relief\.json', r'local/facades/index\.json', r'local/landmarks/\w+/\w+\.md']
MAGIC = [b'\xff\xd8\xff', b'\x89PNG', b'GIF8', b'II*\0', b'MM\0*', b'BM', b'%PDF', b'PK\x03\x04', b'\x1f\x8b', b'LASF', b'\x93NUMPY']
SECRET = re.compile(rb'BEGIN [A-Z ]*PRIVATE KEY|gh[pousr]_[A-Za-z0-9]{30}|sk_[0-9a-f]{40}|192\.168\.\d+\.\d+|data:image/(jpe?g|png|webp);base64')
MOST = 20e6

def git(*a):
    return subprocess.run(['git', *a], capture_output=True, check=True).stdout
staged = '--all' not in sys.argv
if not os.path.exists('.git'):   # in a worktree .git is a file; a copy that is not a repository yet: git tells what it would take, by .gitignore
    git('init', '-q', '-b', 'main')
if staged:
    names = git('diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z').decode().split('\0')
else:
    names = git('ls-files', '-co', '--exclude-standard', '-z').decode().split('\0')
bad = []
for n in sorted({n for n in names if n}):
    if not staged and not os.path.exists(n):
        continue
    body = git('show', f':{n}') if staged else open(n, 'rb').read()
    picture = any(body.startswith(m) for m in MAGIC) or body[8:12] in (b'WEBP', b'avif', b'heic') or re.search(r'\.(jpe?g|png|webp|gif|tiff?|avif|heic|bmp|laz|las|npz|npy)$', n, re.I)
    if picture and not any(re.fullmatch(p, n) for p in PICTURES):
        bad.append(f'{n}: a picture or an archive')
    if n.startswith('local/') and not any(re.fullmatch(p, n) for p in LOCAL):
        bad.append(f'{n}: this file of local/ is not one of those that are shared')
    if n == 'data/catastro.json' or n.startswith('data/catastro/'):
        bad.append(f'{n}: raw data of the Catastro')
    if len(body) > MOST:
        bad.append(f'{n}: {len(body) / 1e6:.0f} MB')
    if n != 'scripts/checks/check_open.py' and SECRET.search(body):
        bad.append(f'{n}: a key, an address of a private network, or a picture written as text')
    if n == 'local/relief/relief.json' and any('pic' in w for w in json.loads(body)['walls']):
        bad.append(f'{n}: walls that wear a photograph')
    if n == 'local/facades/index.json' and json.loads(body).get('tiles'):
        bad.append(f'{n}: sheets of photographs')
for b in bad:
    print('NOT TO BE SHARED', b)
print(f'{len(names) - 1} files looked at, {len(bad)} must stay out')
sys.exit(1 if bad else 0)
