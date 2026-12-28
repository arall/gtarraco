"""Finds when every letter of a scene is heard, for the lips: writes `mouth` into the lines of <scene>.ai.json. The sound itself is not touched.

python3 scripts/street/lips.py <mission> [scene ...]      after scripts/street/voices.py; the key as there. Uses the forced alignment of ElevenLabs.
mouth: [seconds, letter] whenever the shape of the mouth changes; "" is closed.
"""
import json
import os
import sys
import unicodedata
import urllib.error
import urllib.request
import uuid

import voices_key

folder = f'public/missions/{sys.argv[1]}'
for scene in sys.argv[2:] or json.load(open(f'{folder}/mission.json'))['scenes']:
    path = f'{folder}/{scene}.ai.json'
    sheet = json.load(open(path))
    text = ' '.join(l['text'] for l in sheet['lines'])
    b = uuid.uuid4().hex
    body = f'--{b}\r\nContent-Disposition: form-data; name="text"\r\n\r\n{text}\r\n--{b}\r\nContent-Disposition: form-data; name="file"; filename="a.mp3"\r\nContent-Type: audio/mpeg\r\n\r\n'.encode() + open(f'{folder}/{sheet["file"]}', 'rb').read() + f'\r\n--{b}--\r\n'.encode()
    try:
        heard = json.load(urllib.request.urlopen(urllib.request.Request('https://api.elevenlabs.io/v1/forced-alignment', body, {'xi-api-key': voices_key.key(), 'Content-Type': f'multipart/form-data; boundary={b}'}), timeout=300))
    except urllib.error.HTTPError as e:
        sys.exit(f'ElevenLabs: {e.code} {e.read().decode()[:300]}')
    chars, at = heard['characters'], 0
    for l in sheet['lines']:
        own, at = chars[at:at + len(l['text'])], at + len(l['text']) + 1
        mouth, end = [], None
        for c in own:
            letter = unicodedata.normalize('NFD', c['text'].lower())[0]
            if not letter.isalpha() or letter == 'h':
                continue
            if end is not None and c['start'] - end > 0.12:
                mouth.append([round(end, 2), ''])
            if not mouth or mouth[-1][1] != letter:
                mouth.append([round(c['start'], 2), letter])
            end = c['end']
        l['mouth'] = mouth + [[round(end, 2), '']]
    sheet['lips'] = 'forced alignment of ElevenLabs, scripts/street/lips.py'
    with open(path, 'w') as f:
        f.write(json.dumps(sheet, ensure_ascii=False, separators=(',', ':')).replace('{"id"', '\n{"id"').replace('"lines"', '\n"lines"') + '\n')
    print(scene, sum(len(l['mouth']) for l in sheet['lines']), 'shapes', [(l['id'], l['at'], l['mouth'][0][0]) for l in sheet['lines']][:4])
