"""The police radio: speaks what is missing, keeps the list of what is done. docs/radio.md explains it from the beginning.

python3 scripts/street/radio.py                      what is done and what is missing; writes docs/radio_list.md. Needs nothing
python3 scripts/street/radio.py ok NAME ...          somebody listened to these recordings and they are good; NAME as in the list, or the id of a line for all of it
python3 scripts/street/radio.py redo NAME "why"      ... and this one is not: it is spoken again next time, another way
python3 scripts/street/radio.py speak [ID ...]       records what is missing, was changed or is to be done again. Needs ffmpeg and a key of ElevenLabs (see voices.py), and costs credits
SET=street before any of these works on public/street/, what people in the street shout, instead of public/radio/.
"""
import datetime
import difflib
import json
import os
import re
import subprocess
import sys
import unicodedata
import urllib.request
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import voices
from voices_key import key

SET = os.environ.get('SET', 'radio')
HOME = Path('public') / SET
DATA = json.loads((HOME / 'lines.json').read_text())
SPEECH = DATA['speech']
QUIET = 'silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.04'
ALIKE = {'juliett': 'juliet', 'beige': 'beix', 'totterreny': 'tot terreny', 'el': 'al'}   # the same word written otherwise by the machine, or two that sound the same in central Catalan


def bare(text):
    words = re.sub(r'[^a-z0-9]+', ' ', unicodedata.normalize('NFD', text.lower()).encode('ascii', 'ignore').decode()).split()
    return ' '.join(ALIKE.get(w, w) for w in words).split()


def post(path, fields, sound):
    """Sends a sound with some fields to ElevenLabs."""
    mark = uuid.uuid4().hex
    body = b''.join(f'--{mark}\r\nContent-Disposition: form-data; name="{n}"\r\n\r\n{v}\r\n'.encode() for n, v in fields.items())
    body += f'--{mark}\r\nContent-Disposition: form-data; name="file"; filename="{Path(sound).name}"\r\nContent-Type: application/octet-stream\r\n\r\n'.encode() + Path(sound).read_bytes() + f'\r\n--{mark}--\r\n'.encode()
    r = urllib.request.Request(f'https://api.elevenlabs.io/v1/{path}', body, {'xi-api-key': key(), 'Content-Type': f'multipart/form-data; boundary={mark}'})
    return json.load(urllib.request.urlopen(r, timeout=120))


def written(sound, language=SPEECH['language']):
    """What a machine hears in a file. It finds wrong words; an accent or a dull voice it does not."""
    return post('speech-to-text', {'model_id': 'scribe_v1', 'language_code': {'ca': 'cat', 'es': 'spa'}[language], 'tag_audio_events': 'false'}, sound)['text']


def aligned(sound, text):
    """When each word of a text begins and ends: [(word, from, to)], in seconds."""
    return [(w['text'], w['start'], w['end']) for w in post('forced-alignment', {'text': text}, sound)['words'] if w['text'].strip()]


def converse(who, tone, text, voice, seed, language=SPEECH['language']):
    assert (voices.MODEL, voices.LANGUAGE) == (SPEECH['model'], SPEECH['language']), 'lines.json and voices.py name another model or language'
    return voices.converse([{'who': who, 'say': f"{DATA['tones'][tone]} {text}"}], {who: {'id': voice}}, seed, language)[0]


def made(tone, by, seed, language=SPEECH['language']):
    """How something was spoken, all that is needed to do it again."""
    return {'by': by, 'provider': SPEECH['provider'], 'voice_id': DATA['voices'][by]['id'], 'model': SPEECH['model'], 'language': language, 'settings': SPEECH['settings'], 'direction': DATA['tones'][tone], 'seed': seed, 'date': str(datetime.date.today())}


def wanted():
    """Every recording there should be: { name: { line, who, by, tone, text } }. Those of the control room by each of its voices. `language` says which of the texts is spoken."""
    return {f"{l['id']}_{n}_{by}": {'line': l, 'who': l['who'], 'by': by, 'tone': q['tone'], 'language': q.get('language', SPEECH['language']), 'text': q['text'] if q.get('language', 'ca') == 'ca' else q[q['language']], 'sound': q.get('sound', False)}
            for l in DATA['lines'] for n, q in enumerate(l['say']) for by in ([q['by']] if 'by' in q else DATA['cast'][l['who']])}


def load():
    f = HOME / 'recordings.json'
    return json.loads(f.read_text()) if f.exists() else {'note': 'Written by scripts/street/radio.py; do not edit by hand.', 'lines': {}, 'pieces': {}}


def save(found):
    for v in found['lines'].values():   # cards written before they named it
        v.setdefault('provider', SPEECH['provider'])
    found['lines'] = {n: v for n, v in found['lines'].items() if n in wanted()}
    (HOME / 'recordings.json').write_text(json.dumps(found, ensure_ascii=False, indent=1) + '\n')


def state(want, have):
    pieces = '{' in want['text']   # those are recorded by radio_pieces.py
    if not have or not all((HOME / f).exists() for f in have.get('parts', [have.get('file')]) if not f.startswith('{')):
        return 'pieces' if pieces else 'missing'
    if (have['text'], have['voice_id'], have['direction']) != (want['text'], DATA['voices'][want['by']]['id'], DATA['tones'][want['tone']]):
        return 'changed'
    return 'redo' if have.get('redo') else 'good' if have.get('good') else 'to hear'


def speak(name, want, have):
    past = {have['seed']} | set(have.get('refused', [])) if have and have.get('redo') else set()
    start, best = max(past, default=SPEECH['seeds'][0] - 1) + 1, (-1, None, None, '')
    mp3, wav = HOME / f'audio/{name}.mp3', Path(f'local/radio/{name}.wav')
    for seed in range(start, start + len(SPEECH['seeds'])):
        raw = converse(want['who'], want['tone'], want['text'], DATA['voices'][want['by']]['id'], seed, want['language'])
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', raw, '-af', f'{QUIET},areverse,{QUIET},areverse,loudnorm=I=-18:TP=-2', '-ar', '44100', '-ac', '1', wav], check=True)
        heard = written(wav, want['language'])
        like = difflib.SequenceMatcher(None, ''.join(bare(want['text'])), ''.join(bare(heard))).ratio()
        if want['sound']:   # a scream has no words to compare: only its length tells whether it is one
            long = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', wav]))
            like = 1 if 0.4 < long < 3.5 else 0
        if like > best[0]:
            best = (like, seed, wav.read_bytes(), heard)
        if like == 1:
            break
    wav.write_bytes(best[2])
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', wav, '-b:a', '96k', mp3], check=True)
    wav.unlink()
    print('ok ' if best[0] == 1 else 'LISTEN', name, '' if best[0] == 1 else f"\n   {want['text']}\n   {best[3]}")
    return name, {'file': f'audio/{name}.mp3', 'who': want['who'], 'text': want['text'], **made(want['tone'], want['by'], best[1], want['language']), 'heard': best[3], 'heard_right': best[0] == 1, 'good': False, **({'refused': sorted(past)} if past else {})}


WORDS = {'good': 'good', 'to hear': 'recorded, to be listened to', 'redo': 'to be done again', 'changed': 'changed since it was recorded', 'missing': 'not recorded', 'pieces': 'not recorded, needs radio_pieces.py'}


def report(found):
    want, count = wanted(), {}
    for n, w in want.items():
        count[state(w, found['lines'].get(n))] = count.get(state(w, found['lines'].get(n)), 0) + 1
    text = [{'radio': '# Police radio: the list', 'street': '# What people in the street shout: the list'}[SET], '', 'Written by `python3 scripts/street/radio.py`; do not edit it by hand. How to help: [`radio.md`](radio.md).', '', f"Voices: {SPEECH['provider']}, model `{SPEECH['model']}`. Language, voice, settings, direction, seed and date of each recording: `{HOME}/recordings.json`.", '', '| Recordings | |', '|---|---|', *(f'| {WORDS[k]} | {count[k]} |' for k in WORDS if k in count), f'| **all** | **{len(want)}** |']
    group = None
    for l in DATA['lines']:
        if l['group'] != group:
            group = l['group']
            text += ['', f'## {group}', '', '| Line | When | Who | Sentence | Voice and state |', '|---|---|---|---|---|']
        for i, q in enumerate(l['say']):
            mine = {n: w for n, w in want.items() if w['line'] is l and n.startswith(f"{l['id']}_{i}_")}
            cells = []
            for n, w in mine.items():
                have = found['lines'].get(n)
                s = state(w, have)
                label = DATA['voices'][w['by']]['name']
                cells.append((f"[{label}](../{HOME}/{have['file']})" if 'file' in (have or {}) and s in ('good', 'to hear', 'redo') else label) + f': {WORDS[s]}' + (f" ({have['redo']})" if s == 'redo' else ''))
            text.append(f"| `{l['id']}_{i}` | {l['when'] if not i else ''} | {l['who'] if not i else ''} | {q['text']} | {'<br>'.join(cells)} |")
    p = DATA.get('pieces')
    text += [] if not p else ['', '## Pieces', '', f"Named so far: {len(set(p['place']['streets'].values()))} streets, {len(set(p['place']['zones'].values()) | set(p['place']['near'].values()))} quarters for all others, {len(p['car']['models'])} makes of cars, {len(p['car']['bodies'])} kinds for all others, {len(p['colour'])} colours.",
             *(f"- {DATA['voices'][by]['name']}: {', '.join(f'{len(v)} {k}' for k, v in q.items())} recorded" for by, q in found['pieces'].items())]
    Path(f'docs/{SET}_list.md').write_text('\n'.join(text) + '\n')
    for k in WORDS:
        if k in count:
            print(f'{count[k]:4} {WORDS[k]}')
    print(f'the whole list: docs/{SET}_list.md')


def pick(found, names):
    hit = [n for n in found['lines'] for q in names if n == q or n.rsplit('_', 1)[0] == q or n.rsplit('_', 2)[0] == q]
    return hit or sys.exit(f'no recording is called so: {names}')


def main():
    what, rest, found = (sys.argv[1:2] or ['list'])[0], sys.argv[2:], load()
    if what == 'speak':
        (HOME / 'audio').mkdir(parents=True, exist_ok=True)
        Path('local/radio').mkdir(parents=True, exist_ok=True)
        if unknown := set(rest) - {l['id'] for l in DATA['lines']}:
            sys.exit(f'no such line: {unknown}')
        todo = [(n, w, found['lines'].get(n)) for n, w in wanted().items() if '{' not in w['text'] and (not rest or w['line']['id'] in rest) and state(w, found['lines'].get(n)) in ('missing', 'changed', 'redo')]
        with ThreadPoolExecutor(2) as pool:   # the plan allows three requests at once
            for name, one in pool.map(lambda job: speak(*job), todo):
                found['lines'][name] = one
                save(found)
        print(len(todo), 'spoken')
    elif what == 'ok':
        for n in pick(found, rest):
            found['lines'][n]['good'] = True
            found['lines'][n].pop('redo', None)
    elif what == 'redo' and len(rest) == 2:
        for n in pick(found, rest[:1]):
            found['lines'][n].update(good=False, redo=rest[1])
    elif what != 'list':
        sys.exit(__doc__)
    save(found)
    report(found)


if __name__ == '__main__':
    main()
