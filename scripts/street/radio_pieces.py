"""Records the sentences of public/radio/lines.json that hold {place}, {car} or {colour}, for both voices of the control room.
Whole sentences are read, each with other values, and every piece is cut out of the place where it will stand: so it has the right tune. What does not change in a sentence stays in one piece.

python3 scripts/street/radio_pieces.py [VOICE [SEED]]      needs ffmpeg and a key of ElevenLabs; another SEED (7341) gives another reading. What was spoken already is kept in local/voices/
python3 scripts/street/radio_pieces.py one ID              only a new line whose sentences end in a piece: their beginning is read by itself and joined to the pieces there are
Writes public/radio/pieces/ and, in recordings.json, `pieces` and the lines made of them. At the end a machine writes down sentences mixed from the pieces.
"""
import array
import random
import re
import shutil
import statistics
import subprocess
import sys
import wave
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from radio import DATA, HOME, QUIET, SPEECH, aligned, bare, converse, load, made, report, save, wanted, written

PAUSE = 0.07   # seconds of silence there must be before a place: words that run into each other cannot be parted unheard
RATE, EDGE = 44100, 0.012   # EDGE: seconds of quiet left at both ends of a piece
WORK = Path('local/radio/pieces')


def values():
    """Every value of a piece, each once."""
    p = DATA['pieces']
    once = lambda *many: list(dict.fromkeys(v for m in many for v in m))
    return {'place': once(p['place']['streets'].values(), p['place']['near'].values(), p['place']['zones'].values(), [p['place']['else']]),
            'car': once(p['car']['models'].values(), p['car']['bodies'].values(), [p['car']['else']]), 'colour': once(p['colour'].values())}


def split(text):
    """A sentence as [(kind, words)]: kind `fixed`, or that of a piece. A full stop belongs to what is before it."""
    parts = []
    for q in re.split(r'(\{\w+\})', text):
        if q.startswith('{'):
            parts.append((q[1:-1], ''))
        elif q.strip(' .,!?'):
            parts.append(('fixed', q.lstrip(' .').strip()))
    return parts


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


def part(pcm, words, parts, said):
    """Where the pieces of a sentence lie, cut in the quietest place between two words: [(kind, words, from, to)]."""
    at, cuts = 0, [0]
    power = lambda i, r=220: sum(v * v for v in pcm[max(0, i - r):i + r]) / (2 * r)
    for q in said[:-1]:
        at += len(q.split())
        a, b = sorted((words[at - 1][2], words[at][1]))
        cuts.append(min(range(round((a - 0.03) * RATE), round((b + 0.03) * RATE), 60), key=power))
    cuts.append(len(pcm))
    found = []
    for (kind, w), a, b in zip(parts, cuts, cuts[1:]):
        on = [i for i in range(a, b, 110) if power(i, 110) > 170 ** 2] or [a, b]
        found.append((kind, w, max(a, on[0] - round(EDGE * RATE)), min(b, on[-1] + round(EDGE * RATE))))
    return found


def read(job):
    """One whole sentence, right in every word, and its pieces: [(kind, words, from, to)] in samples."""
    by, n, name, parts, first = job
    said = [w if k == 'fixed' else w + ('.' if i + 1 == len(parts) or parts[i + 1][0] == 'fixed' else '') for i, (k, w) in enumerate(parts)]
    said = [q[0].upper() + q[1:] if i and said[i - 1].endswith('.') else q for i, q in enumerate(said)]
    text, path = ' '.join(said), WORK / f'{by}_{n}.wav'
    for seed in range(first, first + 8):
        raw = converse('central', 'calm', text, DATA['voices'][by]['id'], seed)
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', raw, '-af', 'loudnorm=I=-18:TP=-2', '-ar', str(RATE), '-ac', '1', path], check=True)
        words = aligned(path, text) if bare(written(path)) == bare(text) else []
        if len(words) != len(text.split()):
            print('again', by, seed, text)
            continue
        found = part(sound(path), words, parts, said)
        if all((b[2] - a[3]) / RATE >= PAUSE for a, b in zip(found, found[1:]) if b[0] == 'place'):
            break
        print('no pause', by, seed, text)
    else:
        sys.exit(f'could not read: {text}')
    print('ok ', by, seed, text)
    return name, seed, text, sound(path), found


def one(id):
    """A sentence whose only piece is its end. What comes before is a sentence of its own, so its tune is right without the rest."""
    every = load()
    for name, w in wanted().items():
        if w['line']['id'] != id:
            continue
        parts = split(w['text'])
        if [k == 'fixed' for k, _ in parts] != [True, False]:
            sys.exit(f"{name}: the piece has to be the end: {w['text']}")
        spoken, best = parts[0][1], None
        for seed in SPEECH['seeds']:
            raw, wav = converse(w['who'], w['tone'], spoken, DATA['voices'][w['by']]['id'], seed), WORK / f'{name}.wav'
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', raw, '-af', f'{QUIET},areverse,{QUIET},areverse,loudnorm=I=-18:TP=-2', '-ar', str(RATE), '-ac', '1', wav], check=True)
            heard = written(wav)
            if best is None or bare(heard) == bare(spoken):
                best = (seed, heard, wav.read_bytes())
            if bare(heard) == bare(spoken):
                break
        wav.write_bytes(best[2])
        file = f"pieces/{w['by']}_{name.rsplit('_', 1)[0]}_0.flac"
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', wav, '-ar', '22050', '-sample_fmt', 's16', HOME / file], check=True)
        every['lines'][name] = {'parts': [file, '{' + parts[1][0] + '}'], 'rest': [0.2, 0.0], 'who': w['who'], 'text': w['text'], **made(w['tone'], w['by'], best[0]), 'heard': best[1], 'heard_right': bare(best[1]) == bare(spoken), 'good': False}
        print('ok ' if bare(best[1]) == bare(spoken) else 'LISTEN', name, best[1])
    save(every)
    report(every)

def main():
    WORK.mkdir(parents=True, exist_ok=True)
    (HOME / 'pieces').mkdir(parents=True, exist_ok=True)
    if sys.argv[1:2] == ['one'] and len(sys.argv) == 3:
        return one(sys.argv[2])
    voices, first, every = sys.argv[1:2] or DATA['cast']['central'], int((sys.argv[2:3] or SPEECH['seeds'])[0]), load()
    if 'order' in every['pieces']:   # the first trial
        every['pieces'] = {}
        shutil.rmtree(HOME / 'pieces')
        (HOME / 'pieces').mkdir()
    lines = {n: w for n, w in wanted().items() if '{' in w['text']}
    for by in voices:
        jobs, mine = [], {n: w for n, w in lines.items() if w['by'] == by}
        for main_kind in ('place', 'car'):
            of, some = values(), [n for n, w in mine.items() if '{' + main_kind + '}' in w['text']]
            for i in range(max(len(of[main_kind]), len(some))):
                name = some[i % len(some)]
                jobs.append((by, len(jobs), name, [(k, w if k == 'fixed' else of[k][i % len(of[k])]) for k, w in split(mine[name]['text'])], first))
        with ThreadPoolExecutor(2) as pool:   # the plan allows three requests at once
            readings = list(pool.map(read, jobs))
        cut, rests = {}, {}
        for name, seed, text, pcm, found in readings:
            for i, (kind, w, a, b) in enumerate(found):
                rests.setdefault((name, i), []).append((found[i + 1][2] - b) / RATE if i + 1 < len(found) else 0)
                k = (kind, w) if kind != 'fixed' else (kind, name, i)
                if k not in cut:
                    piece, soft = pcm[a:b], round(0.005 * RATE)
                    for j in range(soft):
                        piece[j] = piece[j] * j // soft
                        piece[-1 - j] = piece[-1 - j] * j // soft
                    cut[k] = (piece, w, seed, text)
        for kind in values():   # pieces that take each other's place are equally loud
            level = statistics.median(loud(q[0]) for k, q in cut.items() if k[0] == kind)
            for k, (piece, *rest) in list(cut.items()):
                if k[0] == kind:
                    f = min(level / loud(piece), 32000 / max(abs(v) for v in piece))
                    cut[k] = (array.array('h', [round(v * f) for v in piece]), *rest)
        files = {}
        for old in (HOME / 'pieces').glob(f'{by}_*.flac'):
            old.unlink()
        for k, (piece, w, seed, text) in cut.items():
            stem = f"{by}_{k[1].rsplit('_', 1)[0]}_{k[2]}" if k[0] == 'fixed' else f"{by}_{k[0]}_{'_'.join(bare(w))}"
            keep(WORK / f'{stem}.wav', piece)
            # without loss: mp3 adds silence at the ends, which would be heard between two pieces
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', WORK / f'{stem}.wav', '-ar', '22050', '-sample_fmt', 's16', HOME / f'pieces/{stem}.flac'], check=True)
            files[k] = f'pieces/{stem}.flac'
        every['pieces'][by] = {kind: {k[1]: {'file': files[k], **made('calm', by, cut[k][2]), 'cut_from': cut[k][3]} for k in cut if k[0] == kind} for kind in values()}
        for name, w in mine.items():
            parts = split(w['text'])
            every['lines'][name] = {'parts': [files[('fixed', name, i)] if k == 'fixed' else '{' + k + '}' for i, (k, _) in enumerate(parts)], 'rest': [round(statistics.median(rests[(name, i)]), 3) for i in range(len(parts))],
                                    'who': w['who'], 'text': w['text'], **made('calm', by, first), 'good': False}
        save(every)
        dice, right, tries = random.Random(5), 0, 14
        for _ in range(tries):
            name = dice.choice(list(mine))
            mixed, said = array.array('h'), []
            for i, (k, w) in enumerate(split(mine[name]['text'])):
                v = w if k == 'fixed' else dice.choice(values()[k])
                said.append(v)
                mixed.extend(cut[('fixed', name, i) if k == 'fixed' else (k, v)][0])
                mixed.extend(array.array('h', bytes(2 * max(0, round(every['lines'][name]['rest'][i] * RATE)))))
            keep(WORK / 'mixed.wav', mixed)
            heard = written(WORK / 'mixed.wav')
            right += bare(heard) == bare(' '.join(said))
            if bare(heard) != bare(' '.join(said)):
                print('heard otherwise:', ' '.join(said), '\n               ', heard)
        print(by, len(files), 'pieces; mixed sentences heard right:', right, 'of', tries)
    report(every)


if __name__ == '__main__':
    main()
