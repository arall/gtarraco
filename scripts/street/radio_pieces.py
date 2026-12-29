"""A trial: speaks the police radio in pieces that can be put together: whole sentences are read, each with another value in every place, and every piece is cut out of the place where it will stand.
So a piece has the tune of its place, and a dozen sentences give a dozen values for each of them.

python3 scripts/street/radio_pieces.py      needs ffmpeg and the key (see voices.py); what was spoken already is kept in local/voices/
Writes public/radio/pieces/ and the part `pieces` of recordings.json, which playground/radio.html plays, and has a machine write down sentences mixed from the pieces.
It works with sentences of its own (PLACES). To do: the same for those of lines.json that hold {place}, {car} or {colour}, by both voices of the control room.
"""
import array
import json
import random
import statistics
import subprocess
import wave

from pathlib import Path

from radio import HOME, aligned, bare, converse, load, made, save, written
from radio import DATA

BY = 'montserrat'
RATE, EDGE = 44100, 0.012   # EDGE: seconds of quiet left at both ends of a piece
PLACES = {
    'open': ['Atenció a totes les unitats,', 'Central a patrulles,', 'Atenció, patrulles de la zona,', 'A totes les unitats,'],
    'deed': ['robatori de vehicle', 'atropellament amb fugida', 'conductor perillós', 'danys a la via pública', 'agressió a un agent', 'persecució en curs', 'xoc amb fugida', 'vehicle sospitós'],
    'street': ['a la Rambla Nova.', 'a la Rambla Vella.', 'al carrer Vidal i Barraquer.', 'al passeig Marítim.', "a l'avinguda Catalunya.", "a l'avinguda Roma.", 'a la Via Augusta.', 'al carrer Rovira i Virgili.', 'al carrer Pere Martell.',
               'a la plaça Imperial Tàrraco.', 'a la Part Alta.', "a l'Eixample.", 'a la zona del port.'],
    'car': ['Condueix un SEAT Ibiza', 'Condueix un SEAT León', 'Condueix un SEAT Arona', 'Condueix un Dacia Sandero', 'Condueix un Volkswagen Golf', 'Condueix un Renault Clio', 'Condueix un Toyota Yaris', 'Condueix un Nissan Qashqai',
            'Condueix un Ford Focus', 'Condueix un Ford Fiesta', 'Condueix un turisme', 'Condueix un tot terreny', 'Condueix un monovolum'],
    'colour': ['de color blanc,', 'de color gris,', 'de color negre,', 'de color blau,', 'de color vermell,', 'de color verd,', 'de color beix,', 'de color groc,'],
    'way': ['direcció nord.', 'direcció sud.', 'direcció est.', 'direcció oest.', 'direcció al port.', 'direcció a la platja.', 'direcció a la Part Alta.', "direcció a l'estació."],
}
out = Path('local/radio/pieces')


def sound(path):
    with wave.open(str(path)) as w:
        return array.array('h', w.readframes(w.getnframes()))


def keep(path, pcm):
    with wave.open(str(path), 'wb') as w:
        w.setparams((1, 2, RATE, 0, 'NONE', ''))
        w.writeframes(pcm.tobytes())


def loud(pcm):
    on = [v for v in pcm if abs(v) > 200] or [1]
    return (sum(v * v for v in on) / len(on)) ** 0.5


def read(n, parts):
    """One whole sentence, right in every word: { path, words }."""
    text, path = ' '.join(parts), out / f'whole_{n}.wav'
    for seed in range(7341, 7347):
        audio = converse('central', 'calm', text, DATA['voices'][BY]['id'], seed)
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', audio, '-af', 'loudnorm=I=-18:TP=-2', '-ar', str(RATE), '-ac', '1', path], check=True)
        heard = written(path)
        if bare(heard) == bare(text):
            words = aligned(path, text)
            if len(words) == len(text.split()):
                print('ok ', n, seed, text)
                return path, words, seed
        print('again', n, seed, heard)
    return None, None, None


def main():
    out.mkdir(parents=True, exist_ok=True)
    most = max(len(v) for v in PLACES.values())
    found, rests, whole = {k: {} for k in PLACES}, {k: [] for k in PLACES}, []
    for n in range(most):
        parts = [v[n % len(v)] for v in PLACES.values()]
        path, words, seed = read(n, parts)
        if not path:
            print('BAD', n, ' '.join(parts))
            continue
        whole.append({'text': ' '.join(parts), 'file': f'pieces/whole_{n}.flac', **made('calm', BY, seed)})
        pcm, at, spans = sound(path), 0, []
        power = lambda i, r=220: sum(v * v for v in pcm[max(0, i - r):i + r]) / (2 * r)
        cuts = [0]
        for part in parts[:-1]:
            at += len(part.split())
            a, b = words[at - 1][2], words[at][1]
            cuts.append(min(range(round((min(a, b) - 0.03) * RATE), round((max(a, b) + 0.03) * RATE), 60), key=power))
        cuts.append(len(pcm))
        for place, part, a, b in zip(PLACES, parts, cuts, cuts[1:]):
            on = [i for i in range(a, b, 110) if power(i, 110) > 170 ** 2] or [a, b]
            spans.append((max(a, on[0] - round(EDGE * RATE)), min(b, on[-1] + round(EDGE * RATE))))
            if part in found[place]:
                continue
            piece, soft = pcm[spans[-1][0]:spans[-1][1]], round(0.005 * RATE)
            for i in range(soft):
                piece[i] = piece[i] * i // soft
                piece[-1 - i] = piece[-1 - i] * i // soft
            name = f'{place}_{PLACES[place].index(part)}.wav'
            keep(out / name, piece)
            found[place][part] = {'text': part, 'file': name, 'whole': n}
        for place, (_, a), (b, _) in zip(PLACES, spans, spans[1:]):
            rests[place].append((b - a) / RATE)
    # equally loud, and as long a rest after each place as was read there
    level = {k: statistics.median(loud(sound(out / q['file'])) for q in v.values()) for k, v in found.items()}
    for k, v in found.items():
        for q in v.values():
            pcm = sound(out / q['file'])
            f = min(level[k] / loud(pcm), 32000 / max(abs(x) for x in pcm))
            keep(out / q['file'], array.array('h', [round(x * f) for x in pcm]))
    rest = {k: round(statistics.median(v), 3) for k, v in rests.items() if v}
    print('rests', rest, 'loudness by place', {k: round(v) for k, v in level.items()})
    dice, right = random.Random(5), 0
    for n in range(12):
        chosen = [dice.choice(list(v.values())) for v in found.values()]
        mixed = array.array('h')
        for k, q in zip(found, chosen):
            mixed.extend(sound(out / q['file']))
            mixed.extend(array.array('h', bytes(2 * round(rest.get(k, 0) * RATE))))
        keep(out / 'mixed.wav', mixed)
        text, heard = ' '.join(q['text'] for q in chosen), written(out / 'mixed.wav')
        right += bare(text) == bare(heard)
        if bare(text) != bare(heard):
            print('heard otherwise:', text, '\n               ', heard)
    # Lossless and without the silence that mp3 adds at the ends, which would be heard between two pieces
    shared = HOME / 'pieces'
    shared.mkdir(parents=True, exist_ok=True)
    for f in [q['file'] for v in found.values() for q in v.values()] + [Path(q['file']).with_suffix('.wav').name for q in whole]:
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', out / f, '-ar', '22050', '-sample_fmt', 's16', shared / Path(f).with_suffix('.flac').name], check=True)
    all_ = load()
    all_['pieces'] = {'state': 'trial', 'order': list(found), 'rest': rest, 'whole': {f'whole_{n}': q for n, q in enumerate(whole)},
                      'parts': {Path(q['file']).stem: {'place': k, 'text': q['text'], 'file': f"pieces/{Path(q['file']).stem}.flac", 'cut_from': f"whole_{q['whole']}"} for k, v in found.items() for q in v.values()}}
    save(all_)
    print('mixed sentences heard right:', right, 'of 12; pieces', sum(len(v) for v in found.values()), 'sentences possible', __import__('math').prod(len(v) for v in found.values()))


if __name__ == '__main__':
    main()
