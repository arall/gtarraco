"""Speaks a trial of the police radio as talk between the control room and the patrols, with ElevenLabs: every message whole and by itself, so that nothing is cut or joined.

python3 scripts/street/radio_chase.py [scene ...]              the messages
python3 scripts/street/radio_chase.py streets [name ...]       where he was seen last, one recording a street; without names those of TRIAL
python3 scripts/street/radio_chase.py cars                    makes of cars and colours
python3 scripts/street/radio_chase.py plates                  the signs of number plates, cut from lists, and a trial of whole ones
python3 scripts/street/radio_chase.py signs                   the same signs, each a recording of its own
python3 scripts/street/radio_chase.py women                   the same messages of the control room by several voices, to choose one
All need ffmpeg and the key (see voices.py); what was spoken already is kept in local/voices/
Writes local/radio/chase/<scene>_<n>.wav and chase.json, streets/<street>.wav and streets.json, which playground/radio.html plays. Each is written down again by a machine, to find words that went wrong.
"""
import array
import difflib
import json
import re
import subprocess
import sys
import unicodedata
import urllib.request
import uuid
import wave
from pathlib import Path

from voices import converse
from voices_key import key

VOICES = {'central': 'RX8mZNc4GFknROLlNmXp', 'alfa': 'ydw9D3WdoSqI3pKACdWC', 'bravo': 'gVPrsdPwbJWr1d81hITr', 'aire': 'jJXybUn5IrBneAMGBRxv'}   # Montserrat, Marc, Gabriel, Roger: all native Catalan
# Voices of the library whose own language is Catalan: `language_code` alone does not take the accent from one that is not
WOMEN = {'Mariona': 'S9ubO6rXrW3Lt3YOGl3u', 'Ona': 'wwjcRqvD8HTFsOs1fkFm', 'Martina': 'OCsEi4G5LJzKMSZFmYBD', 'Núria': '22wGiua3VrViwSfoX1vU', 'Montserrat': 'RX8mZNc4GFknROLlNmXp', 'Eli': '73OWXyo27BCcqGfSeE8P', 'Aitana': 'AxFLn9byyiDbMn5fmyqu'}
CALM, BUSY, TENSE = '[matter-of-fact, quick, used to it]', '[focused, quick]', '[urgent, out of breath]'
PLACE = ('central', None, None)   # here the game says the street, from streets.json
TRIAL = ['Carrer Baró de les IV Torres', 'Carrer Jaume I', 'Carrer de William J. Bryan', 'Carrer Marquès de Guad-El-Jelú', 'Avinguda de Wolfgang Amadeus Mozart',
         'la Passarel·la del Port', "Carrer d'Huyà", "Carrer del Puig d'en Sitges", 'Plaça Imperial Tarraco', 'Rambla Nova']
# How a name is read where it is written otherwise on the map
READ = {'Carrer Baró de les IV Torres': 'carrer Baró de les Quatre Torres', 'Carrer Jaume I': 'carrer Jaume Primer', 'Plaça Imperial Tarraco': 'plaça Imperial Tàrraco', 'Carrer de William J. Bryan': 'carrer de William Bryan'}
# Make and model in one message, the colour in another: they add up, they do not multiply
CARS = ['SEAT Ibiza', 'SEAT León', 'Renault Clio', 'Volkswagen Golf', 'Peugeot 207', 'Citroën Xsara Picasso', 'Nissan Qashqai', 'Toyota C-HR', 'Hyundai Tucson', 'MG ZS']
SAID = {'Peugeot 207': 'Peugeot dos-cents set', 'Toyota C-HR': 'Toyota ce hac erra', 'MG ZS': 'eme ge zeta essa'}
COLOURS = {'white': 'blanc', 'grey': 'gris', 'black': 'negre', 'blue': 'blau', 'red': 'vermell', 'green': 'verd', 'beige': 'beix', 'yellow': 'groc'}
DIGITS = ['zero', 'u', 'dos', 'tres', 'quatre', 'cinc', 'sis', 'set', 'vuit', 'nou']
NATO = 'Alfa Bravo Charlie Delta Echo Foxtrot Golf Hotel India Juliett Kilo Lima Mike November Oscar Papa Quebec Romeo Sierra Tango Uniform Victor Whiskey X-ray Yankee Zulu'.split()
SCENES = {
    'robatori': ('Robo de vehículo', [
        ('central', CALM, "Atenció a totes les unitats. Ens informen d'un robatori de vehicle."),
        PLACE,
        ('alfa', BUSY, 'Rebut, central. Hi anem.'),
        ('central', CALM, 'El sospitós és un home jove, amb texans i samarreta blava. Ha marxat amb un turisme gris.')]),
    'persecucio': ('Persecución', [
        ('alfa', BUSY, "El tenim davant, central. No s'atura."),
        ('central', CALM, 'Rebut. A totes les unitats, persecució en curs.'),
        ('bravo', TENSE, 'Va molt ràpid! Ens costa seguir-lo!'),
        PLACE,
        ('alfa', TENSE, 'Compte amb els vianants!')]),
    'control': ('Control de carretera', [
        ('central', CALM, 'Necessitem un control més endavant.'),
        ('bravo', BUSY, "Control muntat. L'esperem aquí."),
        ('alfa', TENSE, "S'ha saltat el control! Continua en marxa!")]),
    'helicopter': ('Helicóptero', [
        ('central', CALM, 'Demanem suport aeri.'),
        ('aire', BUSY, "Aquí l'helicòpter. El tinc a la vista.")]),
    'ferit': ('Agente herido', [
        ('bravo', TENSE, 'Central, agent ferit! Envieu una ambulància!'),
        ('central', BUSY, "Rebut, l'ambulància va cap allà. Totes les unitats, doneu suport.")]),
    'perdut': ('Lo han perdido', [
        ('alfa', BUSY, "L'hem perdut, central. No el veiem."),
        ('central', CALM, 'Rebut. Contacte visual perdut. Continueu buscant per la zona.'),
        PLACE]),
    'detingut': ('Detenido', [
        ('alfa', BUSY, 'Central, detingut. Ja el tenim.'),
        ('central', CALM, 'Rebut. Bona feina. Torneu a la comissaria.')]),
}


def written(path):
    """What a machine hears in a file."""
    mark = uuid.uuid4().hex
    parts = [f'--{mark}\r\nContent-Disposition: form-data; name="{n}"\r\n\r\n{v}\r\n'.encode() for n, v in (('model_id', 'scribe_v1'), ('language_code', 'cat'), ('tag_audio_events', 'false'))]
    body = b''.join(parts) + f'--{mark}\r\nContent-Disposition: form-data; name="file"; filename="a.wav"\r\nContent-Type: audio/wav\r\n\r\n'.encode() + path.read_bytes() + f'\r\n--{mark}--\r\n'.encode()
    r = urllib.request.Request('https://api.elevenlabs.io/v1/speech-to-text', body, {'xi-api-key': key(), 'Content-Type': f'multipart/form-data; boundary={mark}'})
    return json.load(urllib.request.urlopen(r, timeout=120))['text']


ALIKE = {'juliett': 'juliet', 'beige': 'beix', 'whisky': 'whiskey', **dict(zip('0123456789', 'zero u dos tres quatre cinc sis set vuit nou'.split()))}   # the same word, written otherwise by the machine


def bare(text):
    return [ALIKE.get(w, w) for w in re.sub(r'[^a-z0-9]+', ' ', unicodedata.normalize('NFD', text.lower()).encode('ascii', 'ignore').decode()).split()]


out = Path('local/radio/chase')
QUIET = 'silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.04'


def speak(who, how, text, name, voice=None):
    """One message into a file: read again when a word went wrong, and the best of the readings is kept."""
    best = (-1, None, None, '')
    for seed in (7341, 7342, 7343):
        audio, _ = converse([{'who': who, 'say': f'{how} {text}'}], {who: {'id': voice or VOICES[who]}}, seed)
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', audio, '-af', f'{QUIET},areverse,{QUIET},areverse,loudnorm=I=-18:TP=-2', '-ar', '44100', '-ac', '1', out / name], check=True)
        heard = written(out / name)
        like = difflib.SequenceMatcher(None, ''.join(bare(text)), ''.join(bare(heard))).ratio()
        if like > best[0]:
            best = (like, seed, (out / name).read_bytes(), heard)
        if like == 1:
            break
    (out / name).write_bytes(best[2])
    print('ok ' if best[0] == 1 else f'{best[0]:.2f}', name, best[1], '' if best[0] == 1 else f'\n      {text}\n      {best[3]}')
    return {'who': who, 'text': text, 'file': name}


def load(name):
    return json.loads((out / name).read_text()) if (out / name).exists() else {}


def aligned(path, text):
    """When each word of a text begins and ends in a file: [(word, from, to)], in seconds."""
    mark = uuid.uuid4().hex
    body = f'--{mark}\r\nContent-Disposition: form-data; name="text"\r\n\r\n{text}\r\n--{mark}\r\nContent-Disposition: form-data; name="file"; filename="a.wav"\r\nContent-Type: audio/wav\r\n\r\n'.encode() + path.read_bytes() + f'\r\n--{mark}--\r\n'.encode()
    r = urllib.request.Request('https://api.elevenlabs.io/v1/forced-alignment', body, {'xi-api-key': key(), 'Content-Type': f'multipart/form-data; boundary={mark}'})
    return [(w['text'], w['start'], w['end']) for w in json.load(urllib.request.urlopen(r, timeout=120))['words'] if w['text'].strip()]


def listed(words, stop, names):
    """Many short words in one reading, so that all have the same voice and tune, cut between them. `stop`: what is written between them."""
    for seed in range(7341, 7347):
        audio, _ = converse([{'who': 'central', 'say': f'{CALM} {stop.join(words)}.'}], {'central': {'id': VOICES['central']}}, seed)
        whole = out / 'whole.wav'
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', audio, '-af', 'loudnorm=I=-18:TP=-2', '-ar', '44100', '-ac', '1', whole], check=True)
        heard, times = written(whole), aligned(whole, ' '.join(words))
        if bare(heard) != bare(' '.join(words)) or len(times) != len(words):
            print('again', names[0], seed, heard)
            continue
        with wave.open(str(whole)) as w:
            pcm = array.array('h', w.readframes(w.getnframes()))
        power = lambda at, n=441: sum(v * v for v in pcm[max(0, at - n // 2):at + n // 2]) / n
        cuts = [0]
        for (_, _, a), (_, b, _) in zip(times, times[1:]):   # the quietest place between two words
            cuts.append(min(range(round((a - 0.02) * 44100), round((max(a, b) + 0.02) * 44100) + 1, 110), key=power))
        cuts.append(len(pcm))
        for name, a, b in zip(names, cuts, cuts[1:]):
            on = [k for k in range(a, b, 220) if power(k) > 160 ** 2] or [a, b]
            piece = pcm[max(a, on[0] - 900):min(b, on[-1] + 1800)]
            for k in range(min(130, len(piece))):   # no click at the ends
                piece[k] = piece[k] * k // 130
                piece[-1 - k] = piece[-1 - k] * k // 130
            with wave.open(str(out / name), 'wb') as w:
                w.setparams((1, 2, 44100, 0, 'NONE', ''))
                w.writeframes(piece.tobytes())
        print('ok ', names[0], seed, heard, [round((b - a) / 44100, 2) for a, b in zip(cuts, cuts[1:])])
        return
    sys.exit(f'could not part {names[0]}')


def alone(word, name):
    """One short word by itself. The voice tends to stammer there, so other ways to ask are tried until it is heard once, right and short."""
    best = (-1, None, '')
    for seed in range(7341, 7346):
        for how, end in ((CALM, '.'), ('[calm]', '.'), ('', '.'), ('[clear, neutral]', '!')):
            audio, _ = converse([{'who': 'central', 'say': f'{how} {word}{end}'.strip()}], {'central': {'id': VOICES['central']}}, seed)
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', audio, '-af', f'{QUIET},areverse,{QUIET},areverse', '-ar', '44100', '-ac', '1', out / name], check=True)
            with wave.open(str(out / name)) as w:
                long = w.getnframes() / 44100
            heard = written(out / name)
            like = difflib.SequenceMatcher(None, ''.join(bare(word)), ''.join(bare(heard))).ratio() - (0.5 if not 0.2 < long < 0.9 else 0)
            if like > best[0]:
                best = (like, (out / name).read_bytes(), f'{seed} {how or "plain"} {long:.2f} s {heard}')
            if like == 1:
                break
        if best[0] == 1:
            break
    (out / name).write_bytes(best[1])
    print('ok ' if best[0] == 1 else f'{best[0]:.2f}', name, word, '<-', best[2])


def level(path, want=2600):
    """All signs equally loud: a word of half a second is too short for loudnorm."""
    with wave.open(str(path)) as w:
        pcm = array.array('h', w.readframes(w.getnframes()))
    on = [v for v in pcm if abs(v) > 200] or [1]
    k = min(want / (sum(v * v for v in on) / len(on)) ** 0.5, 30000 / max(abs(v) for v in on))
    with wave.open(str(path), 'wb') as w:
        w.setparams((1, 2, 44100, 0, 'NONE', ''))
        w.writeframes(array.array('h', [round(v * k) for v in pcm]).tobytes())


def trial(found, rest=0.05):
    """Whole plates, put together as the page does, and what a machine hears in them."""
    def pcm(name):
        with wave.open(str(out / name)) as w:
            return w.readframes(w.getnframes())
    right, path = 0, out / 'whole.wav'
    for sign in ('7479HSK', '0382BCD', '1956LMN', '2604FGJ', '8815PRT', '3370VWX', '9241ZYK'):
        files = [found['plate']] + [found['signs'][q] for q in sign[:-1]] + [found['last'][sign[-1]]]
        with wave.open(str(path), 'wb') as w:
            w.setparams((1, 2, 44100, 0, 'NONE', ''))
            for n, f in enumerate(files):
                w.writeframes(pcm(f['file']) + bytes(2 * int(44100 * (rest + 0.11 if n in (0, 4) else rest))))
        with wave.open(str(path)) as w:
            long = w.getnframes() / 44100
        heard = written(path)
        digits = re.sub(r'\D', '', re.sub(r'(?<![A-Za-z])[Uu](?![a-z])', '1', heard))   # `u` is one
        right += digits.startswith(sign[:4])
        print(sign, f'{long:.1f} s', heard)
    print('digits heard right in', right, 'of 7 plates')


(out / 'streets').mkdir(parents=True, exist_ok=True)
if sys.argv[1:2] == ['streets']:
    known = {s['n'].strip() for s in json.load(open('local/city.json'))['streets'] if s.get('n')}
    streets = load('streets.json')
    for street in sys.argv[2:] or TRIAL:
        if street not in known:
            sys.exit(f'no such street on the map: {street}')
        read = READ.get(street, street[0].lower() + street[1:])
        slug = '_'.join(bare(street))
        streets[street] = speak('central', CALM, f'Última posició, {read}.', f'streets/{slug}.wav')
        (out / 'streets.json').write_text(json.dumps(streets, ensure_ascii=False, indent=1))
elif sys.argv[1:2] == ['cars']:
    (out / 'cars').mkdir(exist_ok=True)
    say = lambda text, name: speak('central', CALM, text, f'cars/{name}.wav')
    found = {'cars': {}, 'colours': {}}
    for car in CARS:
        found['cars'][car] = {**say(f'Condueix un {SAID.get(car, car)}.', '_'.join(bare(car))), 'text': f'Condueix un {car}.'}
    for name, colour in COLOURS.items():
        found['colours'][name] = say(f'De color {colour}.', f'colour_{name}')
    found['changed'] = say('Atenció, ha canviat de vehicle.', 'changed')
    (out / 'cars.json').write_text(json.dumps(found, ensure_ascii=False, indent=1))
elif sys.argv[1:2] == ['plates']:
    (out / 'plates').mkdir(exist_ok=True)
    found = {'signs': {}, 'last': {}}
    found['plate'], found['ends'] = speak('central', CALM, 'Matrícula:', 'plates/plate.wav'), speak('central', CALM, 'Matrícula acabada en:', 'plates/ends.wav')
    # `signs` stand within a plate, `last` closes it. In a list the last word falls, so one more is said after those of `signs`
    groups = [('signs', list('0123456789'), DIGITS)] + [(g, [n[0] for n in NATO[k:k + 7]], NATO[k:k + 7]) for g in ('signs', 'last') for k in range(0, 26, 7)]
    for group, signs, words in groups:
        more = [words[0]] if group == 'signs' else []
        names = [f'plates/{group}_{q}.wav' for q in signs] + ['plates/spare.wav'] * len(more)
        listed(words + more, ', ' if signs[0] == '0' else '... ' if group == 'signs' else '.\n\n', names)
        found[group].update({q: {'who': 'central', 'text': w, 'file': n} for q, w, n in zip(signs, words, names)})
    (out / 'plates.json').write_text(json.dumps(found, ensure_ascii=False, indent=1))
    trial(found)
elif sys.argv[1:2] == ['signs']:
    (out / 'signs').mkdir(exist_ok=True)
    found = {'signs': {}, 'plate': load('plates.json')['plate'], 'ends': load('plates.json')['ends']}
    for sign, word in [*zip('0123456789', DIGITS), *((n[0], n) for n in NATO)]:
        found['signs'][sign] = {'who': 'central', 'text': word, 'file': f'signs/{sign}.wav'}
        alone(word, f'signs/{sign}.wav')
        level(out / f'signs/{sign}.wav')
    found['last'] = found['signs']
    (out / 'signs.json').write_text(json.dumps(found, ensure_ascii=False, indent=1))
    trial(found, 0.1)
elif sys.argv[1:2] == ['women']:
    (out / 'women').mkdir(exist_ok=True)
    found = {}
    for woman, voice in WOMEN.items():
        lines = ["Atenció a totes les unitats. Ens informen d'un robatori de vehicle.", "Última posició, carrer del Puig d'en Sitges.", 'Condueix un Volkswagen Golf.', 'De color blanc.', 'Rebut. Contacte visual perdut. Continueu buscant per la zona.']
        found[woman] = [speak('central', CALM, text, f'women/{bare(woman)[0]}_{i}.wav', voice) for i, text in enumerate(lines)]
    (out / 'women.json').write_text(json.dumps(found, ensure_ascii=False, indent=1))
else:
    index = load('chase.json')
    for scene in sys.argv[1:] or SCENES:
        title, lines = SCENES[scene]
        index[scene] = {'title': title, 'lines': [speak(who, how, text, f'{scene}_{i}.wav') if text else {'who': who, 'place': True} for i, (who, how, text) in enumerate(lines)]}
    (out / 'chase.json').write_text(json.dumps(index, ensure_ascii=False, indent=1))
