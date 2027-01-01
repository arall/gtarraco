"""Finds and fetches photographs of a car on Wikimedia Commons, with author and licence.

python3 scripts/street/car_models/commons.py find NAME "words" ...      searches and prints; the words also find categories ("SEAT León III", "SEAT León interior"), which hold more than the search
python3 scripts/street/car_models/commons.py get NAME KEY="part of the title" ...      saves local/cars/NAME/photos/KEY.jpg, 1920 wide, and full/KEY.jpg
What was found stays in local/cars/NAME/found.json. Commons answers 429 to who asks quickly: 4 seconds between two questions, and it waits when told to.
"""
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path


def ask(url):
    for turn in range(5):
        time.sleep(4)
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'tarragona-model/1.0 (local research)'}), timeout=90).read()
        except urllib.error.HTTPError as e:
            if e.code != 429 or turn == 4:
                raise
            time.sleep(min(120, int(e.headers.get('Retry-After') or 30)))


def api(**k):
    return json.loads(ask('https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode({**k, 'action': 'query', 'format': 'json'}))).get('query', {})


if __name__ == '__main__':
    do, name, *words = sys.argv[1:]
    home = Path('local/cars') / name
    (home / 'photos').mkdir(parents=True, exist_ok=True)
    (home / 'full').mkdir(exist_ok=True)
    book = home / 'found.json'
    found = json.loads(book.read_text()) if book.exists() else {}
    if do == 'find':
        info = dict(prop='imageinfo', iiprop='url|size|extmetadata', iiurlwidth=1920)
        new = {}

        def keep(r):
            for p in r.get('pages', {}).values():
                for i in p.get('imageinfo', []):
                    m = i.get('extmetadata', {})
                    new[p['title']] = dict(size=[i['width'], i['height']], url=i.get('thumburl') or i['url'], full=i['url'], page=i['descriptionurl'], licence=m.get('LicenseShortName', {}).get('value'), by=re.sub('<[^>]+>', '', m.get('Artist', {}).get('value', '')).strip()[:120])
        for w in words:
            keep(api(generator='search', gsrsearch=f'filetype:bitmap {w}', gsrnamespace=6, gsrlimit=50, **info))
            for c in api(list='search', srsearch=w, srnamespace=14, srlimit=8).get('search', []):
                print('category', c['title'])
                keep(api(generator='categorymembers', gcmtitle=c['title'], gcmtype='file', gcmlimit=100, **info))
        found.update(new)
        book.write_text(json.dumps(found, indent=1, ensure_ascii=False))
        for t, v in sorted(new.items()):
            print(v['size'], v['licence'], t)
    else:
        for w in words:
            key, part = w.split('=', 1)
            hits = [t for t in found if part in t]
            if len(hits) != 1:
                print(key, 'needs one title, has', hits[:6])
                continue
            v = found[hits[0]]
            for folder, url in (('photos', v['url']), ('full', v['full'])):
                p = home / folder / f'{key}.jpg'
                if not p.exists():
                    p.write_bytes(ask(url))
            print(key, v['licence'], v['by'], v['page'])
