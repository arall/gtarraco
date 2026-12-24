"""One facade photograph a building from the Catastro, into local/catastro. Private use: its licence has not been checked."""
import json
import os
import time
import urllib.request

URL = 'http://ovc.catastro.meh.es/OVCServWeb/OVCWcfLibres/OVCFotoFachada.svc/RecuperarFotoFachadaGet?ReferenciaCatastral='
refs = sorted({k.split('.')[-1][:14] for k in json.load(open('data/catastro.json'))['Building']})
got = none = 0
for n, ref in enumerate(refs, 1):
    path = f'local/catastro/{ref}.jpg'
    if os.path.exists(path):
        continue
    for i in range(3):
        try:
            body = urllib.request.urlopen(urllib.request.Request(URL + ref, headers={'User-Agent': 'Mozilla/5.0'}), timeout=40).read()
            break
        except OSError:
            body = None
            time.sleep(4 * 2 ** i)
    if body is None:
        continue
    good = body[:2] == b'\xff\xd8'
    open(path, 'wb').write(body if good else b'')
    got, none = got + good, none + (not good)
    if n % 100 == 0:
        print(n, 'of', len(refs), 'photographs', got, 'none', none, flush=True)
    time.sleep(0.35)
print('done', got, none)
