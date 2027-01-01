"""Finds and fetches photographs of a car on Wikimedia Commons, with author and licence.

python3 scripts/street/car_models/commons.py find NAME "words" ...      searches and prints; the words also find categories ("SEAT León III", "SEAT León interior"), which hold more than the search
python3 scripts/street/car_models/commons.py sheet NAME "word of the title" ...      draws small pictures of all that have one of the words into local/cars/NAME/sheet.jpg, numbered as printed: titles mislead
python3 scripts/street/car_models/commons.py get NAME [full] KEY="part of the title" ...      saves local/cars/NAME/photos/KEY.jpg, 1920 wide, and with `full` also full/KEY.jpg, as large as it is
What was found stays in local/cars/NAME/found.json. Commons answers 429 to who asks quickly: 4 seconds between two questions, and it waits when told to.
"""
import io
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
    book, failed = home / 'found.json', []
    found = json.loads(book.read_text()) if book.exists() else {}

    def fetch(what, url):
        try:
            return ask(url)
        except OSError as e:
            failed.append(what)
            print('FAILED', what, e, flush=True)
    if do == 'find':
        info = dict(prop='imageinfo', iiprop='url|size|extmetadata', iiurlwidth=1920)
        plain = lambda m, k: re.sub('<[^>]+>', '', m.get(k, {}).get('value') or '').strip()

        def keep(r):
            for p in r.get('pages', {}).values():
                for i in p.get('imageinfo', []):
                    m = i.get('extmetadata', {})
                    new = p['title'] not in found
                    v = found[p['title']] = dict(size=[i['width'], i['height']], url=i.get('thumburl') or i['url'], full=i['url'], page=i['descriptionurl'], licence=plain(m, 'LicenseShortName'), by=plain(m, 'Artist')[:120], date=plain(m, 'DateTimeOriginal')[:40])
                    if new:
                        print(v['size'], v['licence'], '|', v['by'][:30], '|', v['date'], '|', p['title'], flush=True)
            book.write_text(json.dumps(found, indent=1, ensure_ascii=False))
        for w in words:
            try:
                keep(api(generator='search', gsrsearch=f'filetype:bitmap {w}', gsrnamespace=6, gsrlimit=50, **info))
                for c in api(list='search', srsearch=w, srnamespace=14, srlimit=8).get('search', []):
                    print('category', c['title'], flush=True)
                    keep(api(generator='categorymembers', gcmtitle=c['title'], gcmtype='file', gcmlimit=100, **info))
            except OSError as e:
                failed.append(w)
                print('FAILED', w, e, flush=True)
    elif do == 'sheet':
        from PIL import Image, ImageDraw
        small = []
        for t, v in sorted(found.items()):
            if any(w in t for w in words) and (b := fetch(t, v['url'].replace('/1920px-', '/330px-'))):
                im = Image.open(io.BytesIO(b)).convert('RGB')
                im.thumbnail((330, 250))
                print(len(small), t, flush=True)
                small.append(im)
        s = Image.new('RGB', (5 * 335, 270 * max(1, (len(small) + 4) // 5)))
        for i, im in enumerate(small):
            s.paste(im, (i % 5 * 335, i // 5 * 270 + 14))
            ImageDraw.Draw(s).text((i % 5 * 335, i // 5 * 270), str(i), fill='white')
        s.save(home / 'sheet.jpg')
        print(home / 'sheet.jpg')
    else:
        for w in [w for w in words if w != 'full']:
            key, part = w.split('=', 1)
            hits = [t for t in found if part in t]
            if len(hits) != 1:
                failed.append(key)
                print('FAILED', key, 'needs one title, has', hits[:6])
                continue
            v = found[hits[0]]
            for folder, url in (('photos', v['url']), ('full', v['full']))[:1 + ('full' in words)]:
                p = home / folder / f'{key}.jpg'
                if not p.exists() and (b := fetch(f'{key} ({folder})', url)):
                    p.write_bytes(b)
            print(key, v['licence'], '|', v['by'], '|', v.get('date'), '|', v['page'], flush=True)
    sys.exit(f'not done, ask again later: {failed}' if failed else 0)
