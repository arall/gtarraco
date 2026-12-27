"""Speaks the scenes of a mission with ElevenLabs: whole conversations, so that people answer each other, and beside them how they were made.

python3 scripts/voices.py <mission> [scene ...]      needs ffmpeg, and a key in ELEVENLABS_API_KEY or ~/.config/elevenlabs/key (never in the repository)
Reads public/missions/<mission>/mission.json and the voices of public/characters/. Writes <scene>.mp3 and <scene>.ai.json: provider, model, voices, settings,
and when each line begins and ends, which the game takes for its subtitles. A line may have "say": what is spoken, with directions in brackets, where that
differs from the subtitle. A scene may have "take": another number gives another reading. Conversations already spoken are kept in local/voices/.
VOICE_<character>=<id> and OUT=<folder> try another voice without touching the mission.
"""
import base64
import datetime
import hashlib
import json
import os
import subprocess
import sys
import urllib.error
import urllib.request

FADE, LANGUAGE, MODEL = 1.6, 'ca', 'eleven_v4'   # FADE: seconds of silence before a line that comes after a fade


def key():
    path = os.path.expanduser('~/.config/elevenlabs/key')
    k = os.environ.get('ELEVENLABS_API_KEY') or (os.path.exists(path) and open(path).read().strip())
    return k or sys.exit('no key: set ELEVENLABS_API_KEY or write it to ~/.config/elevenlabs/key')


def converse(lines, voices, seed):
    """One conversation in one go: { sound, segments }."""
    ask = {'model_id': MODEL, 'language_code': LANGUAGE, 'seed': seed, 'settings': {'stability': 0.5}, 'inputs': [{'text': l.get('say') or l['text'][LANGUAGE], 'voice_id': voices[l['who']]['id']} for l in lines]}
    name = f"local/voices/{hashlib.sha256(json.dumps(ask, sort_keys=True).encode()).hexdigest()[:20]}"
    if not os.path.exists(name + '.json'):
        os.makedirs('local/voices', exist_ok=True)
        r = urllib.request.Request('https://api.elevenlabs.io/v1/text-to-dialogue/with-timestamps?output_format=mp3_44100_128', json.dumps(ask).encode(), {'xi-api-key': key(), 'Content-Type': 'application/json'})
        try:
            j = json.load(urllib.request.urlopen(r, timeout=300))
        except urllib.error.HTTPError as e:
            sys.exit(f'ElevenLabs: {e.code} {e.read().decode()[:400]}')
        open(name + '.mp3', 'wb').write(base64.b64decode(j['audio_base64']))
        json.dump(j['voice_segments'], open(name + '.json', 'w'))
    return name + '.mp3', json.load(open(name + '.json'))


def seconds(name):
    return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', name], capture_output=True, check=True, text=True).stdout)


if len(sys.argv) < 2:
    sys.exit(__doc__)
folder = f'public/missions/{sys.argv[1]}'
out = os.environ.get('OUT', folder)
os.makedirs(out, exist_ok=True)
mission = json.load(open(f'{folder}/mission.json'))
for scene in sys.argv[2:] or mission['scenes']:
    s = mission['scenes'][scene]
    voices = {w: json.load(open(f'public/characters/{w}.json'))['voice'] for w in dict.fromkeys(l['who'] for l in s['lines'])}
    for w, v in voices.items():
        v['id'] = os.environ.get(f'VOICE_{w}', v['id'])
    seed, parts = 4300 + s.get('take', 1), []
    for l in s['lines']:
        if not parts or l.get('fade'):
            parts.append([])
        parts[-1].append(l)
    at, lines, sounds, chain = 0.3, [], [], []
    for i, part in enumerate(parts):
        at += FADE if i else 0
        name, segments = converse(part, voices, seed)
        for k, l in enumerate(part):
            own = [g for g in segments if g['dialogue_input_index'] == k]
            lines.append({'id': l['id'], 'who': l['who'], 'text': l['text'][LANGUAGE], **({'say': l['say']} if l.get('say') else {}), 'at': round(at + own[0]['start_time_seconds'], 2), 'end': round(at + own[-1]['end_time_seconds'], 2)})
        sounds += ['-i', name]
        chain.append(f'[{i}]adelay={round(at * 1000)}:all=1[a{i}]')
        at += seconds(name)
    mix = ';'.join(chain) + ';' + ''.join(f'[a{i}]' for i in range(len(parts))) + f'amix=inputs={len(parts)}:normalize=0,loudnorm=I=-18:TP=-2,apad=pad_dur=0.6[o]'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *sounds, '-filter_complex', mix, '-map', '[o]', '-ac', '1', '-ar', '44100', '-b:a', '96k', '-map_metadata', '-1', f'{out}/{scene}.mp3'], check=True)
    made = {'file': f'{scene}.mp3', 'provider': 'elevenlabs', 'model': MODEL, 'how': 'text to dialogue, the whole conversation at once', 'settings': {'stability': 0.5}, 'seed': seed, 'language': LANGUAGE, 'date': str(datetime.date.today()),
            'script': 'scripts/voices.py', 'edited': 'loudness evened, silence at fades, with ffmpeg', 'voices': voices, 'lines': lines}
    with open(f'{out}/{scene}.ai.json', 'w') as f:
        f.write(json.dumps(made, ensure_ascii=False, indent=1) + '\n')
    print(scene, f'{at:.1f} s', len(lines), 'lines')
