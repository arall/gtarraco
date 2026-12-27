"""Speaks the scenes of a mission with ElevenLabs: one Catalan track a scene, and beside it how it was made.

python3 scripts/voices.py <mission> [scene ...]      needs ffmpeg, and a key in ELEVENLABS_API_KEY or ~/.config/elevenlabs/key (never in the repository)
Reads public/missions/<mission>/mission.json and the voices of public/characters/. Writes <scene>.mp3 and <scene>.ai.json: provider, model, voices, settings,
and when each line begins and ends, which the game takes for its subtitles. Lines already spoken are kept in local/voices/; only what changed costs anything.
A line may have "take": another number gives another reading.
"""
import datetime
import hashlib
import json
import os
import subprocess
import sys
import urllib.error
import urllib.request

PAUSE, FADE, LANGUAGE = 0.45, 1.6, 'ca'   # seconds between lines, and before a line that comes after a fade
CLEAN = 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-18:TP=-2,aresample=44100'


def key():
    path = os.path.expanduser('~/.config/elevenlabs/key')
    k = os.environ.get('ELEVENLABS_API_KEY') or (os.path.exists(path) and open(path).read().strip())
    return k or sys.exit('no key: set ELEVENLABS_API_KEY or write it to ~/.config/elevenlabs/key')


def speak(text, voice, seed):
    ask = {'text': text, 'model_id': voice['model'], 'language_code': LANGUAGE, 'voice_settings': voice['settings'], 'seed': seed}
    name = f"local/voices/{hashlib.sha256(json.dumps([ask, voice['id']], sort_keys=True).encode()).hexdigest()[:20]}.wav"
    if not os.path.exists(name):
        os.makedirs('local/voices', exist_ok=True)
        r = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{voice['id']}?output_format=mp3_44100_128", json.dumps(ask).encode(), {'xi-api-key': key(), 'Content-Type': 'application/json'})
        try:
            sound = urllib.request.urlopen(r, timeout=180).read()
        except urllib.error.HTTPError as e:
            sys.exit(f'ElevenLabs: {e.code} {e.read().decode()[:400]}')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '-', '-af', CLEAN, '-ac', '1', name], input=sound, check=True)
    return name


def seconds(name):
    return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', name], capture_output=True, check=True, text=True).stdout)


if len(sys.argv) < 2:
    sys.exit(__doc__)
folder = f'public/missions/{sys.argv[1]}'
mission = json.load(open(f'{folder}/mission.json'))
for scene in sys.argv[2:] or mission['scenes']:
    lines, voices, at, parts, chain = [], {}, 0.3, [], []
    for i, line in enumerate(mission['scenes'][scene]['lines']):
        voice = voices.setdefault(line['who'], json.load(open(f"public/characters/{line['who']}.json"))['voice'])
        seed = 4300 + line.get('take', 1)
        name = speak(line['text'][LANGUAGE], voice, seed)
        at += (FADE if line.get('fade') else PAUSE) if i else 0
        end = at + seconds(name)
        lines.append({'id': line['id'], 'who': line['who'], 'text': line['text'][LANGUAGE], 'seed': seed, 'at': round(at, 2), 'end': round(end, 2)})
        parts += ['-i', name]
        chain.append(f'[{i}]adelay={round(at * 1000)}[a{i}]')
        at = end
    mix = ';'.join(chain) + ';' + ''.join(f'[a{i}]' for i in range(len(lines))) + f'amix=inputs={len(lines)}:normalize=0,apad=pad_dur=0.6[o]'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *parts, '-filter_complex', mix, '-map', '[o]', '-ac', '1', '-b:a', '96k', '-map_metadata', '-1', f'{folder}/{scene}.mp3'], check=True)
    made = {'file': f'{scene}.mp3', 'provider': 'elevenlabs', 'language': LANGUAGE, 'date': str(datetime.date.today()), 'script': 'scripts/voices.py',
            'edited': 'silence cut, loudness evened, lines joined with ffmpeg', 'voices': voices, 'lines': lines}
    with open(f'{folder}/{scene}.ai.json', 'w') as f:
        f.write(json.dumps(made, ensure_ascii=False, indent=1) + '\n')
    print(scene, f'{at:.1f} s', len(lines), 'lines')
