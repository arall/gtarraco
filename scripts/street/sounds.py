"""Cuts sounds out of recordings of Freesound that are in the public domain (CC0), into public/audio/: of cars, the murmur of people, footsteps.

python3 scripts/street/sounds.py [cars] [murmur] [steps]      all of them without a word; needs ffmpeg, numpy and scipy. The recordings are kept in local/sounds/.
A new sound: a line in CUTS, and one in public/audio/CREDITS.txt. Take only CC0 or CC BY: this repository is public, and the terms of ElevenLabs
do not allow its sound effects to be given away as files of their own (Exhibit 4 of its ElevenCreative Terms, December 2026).
"""
import os
import re
import subprocess
import sys
import urllib.request

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

RATE, KEPT, OUT = 44100, 'local/sounds', 'public/audio/car'
# name: (who, number, from, to in seconds, loudest point, is it a loop)
CUTS = {
    'skid': ('audible-edge', 71740, 3.3, 5.6, 0.8, True),
    'soft_1': ('mickyman5000', 340539, 0.05, 0.44, 0.8, False),
    'soft_2': ('LPA134', 329516, 0, 0.9, 0.8, False),
    'hard_1': ('magnuswaker', 592388, 0, 2.2, 0.9, False),
    'hard_2': ('squareal', 237375, 0.35, 3.4, 0.9, False),
    'strike_1': ('qubodup', 859154, 0, 1.0, 0.8, False),
    'strike_2': ('ani_music', 244983, 0, 0.7, 0.8, False),
    'land_1': ('RutgerMuller', 104355, 2.55, 4.3, 0.8, False),
    'land_2': ('gamer500', 682736, 0.17, 1.8, 0.8, False),
    'glass': ('chewiesmissus', 244238, 0.28, 1.4, 0.8, False),
    'crack': ('Doshke', 825839, 0.18, 0.5, 0.8, False),
    'post': ('alegemaate', 667282, 0, 0.33, 0.8, False),
    'bin': ('Nestra', 498434, 0.05, 1.8, 0.8, False),
    'open': ('rnl', 335102, 0.37, 1.12, 0.8, False),
    'shut_1': ('Woodylein', 213563, 0.22, 0.75, 0.8, False),
    'shut_2': ('jpkweli', 154751, 1.36, 1.9, 0.8, False),
    'start': ('RutgerMuller', 50898, 0.28, 2.6, 0.8, False),
}
# A post of 100 kg on the road: the ring of a pipe, dulled above so many Hz, over a thud (who, number, from, to, how loud beside it)
DULL = {'land_1': 2200, 'land_2': 1900, 'strike_1': 3500, 'glass': 9000, 'crack': 6000}
UNDER = {'land_1': ('7of9Designs', 640204, 0.12, 0.6, 1.0), 'land_2': ('Unstableuranium', 98867, 0.1, 0.85, 1.0)}
FADES = {'start': 1.1}   # seconds; the engine of the game takes over meanwhile
PAD = 0.1   # seconds of the loop once more at either end: an mp3 adds silence there (src/audio/car.js loops inside)


# The murmur: what of each recording lies under one another, so that no voice can be followed: (who, number, from in seconds). MURMUR seconds long, a loop.
MURMUR, LAYERS = 46, [('bruno.auzet', 661673, 18), ('Juan.Solo', 461060, 26), ('bruno.auzet', 661673, 96), ('IENBA', 834339, 0)]
# Footsteps, one file each: (who, number, seconds at which each begins)
STEPS = {'hard': ('SoftDistortionFX', 465299, (1.68, 2.1, 3.38, 3.79, 5.9, 7.57)), 'stone': ('SecureSubset', 784301, (0.05, 1.04, 2.06, 3.06, 5.08))}


def recording(who, n, channels=1):
    name = f'{KEPT}/{n}.mp3'
    if not os.path.exists(name):
        os.makedirs(KEPT, exist_ok=True)
        ask = lambda url: urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read()
        page = ask(f'https://freesound.org/people/{who}/sounds/{n}/').decode()
        if 'creativecommons.org/publicdomain/zero' not in page:
            raise SystemExit(f'{n} is not CC0')
        open(name, 'wb').write(ask(re.search(rf'https://cdn\.freesound\.org/previews/\d+/{n}_\d+-hq\.mp3', page)[0]))
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', name, '-ac', str(channels), '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).copy().reshape(-1, channels) if channels > 1 else np.frombuffer(raw, np.float32).copy()


def save(x, name, out, rate):
    wav = f'{KEPT}/{os.path.basename(name)}.wav'; wavfile.write(wav, RATE, (np.clip(x, -1, 1) * 32767).astype(np.int16)); os.makedirs(os.path.dirname(f'{out}/{name}'), exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-map_metadata', '-1', '-b:a', rate, f'{out}/{name}.mp3'], check=True)
    print(f'{name}: {len(x) / RATE:.2f} s, {os.path.getsize(f"{out}/{name}.mp3") // 1000} kB')


def murmur():
    m, n = int(3 * RATE), int(MURMUR * RATE); all_ = np.zeros((n + m, 2))
    for i, (who, k, a) in enumerate(LAYERS):
        x = recording(who, k, 2); x = x[int(a * RATE):]
        while len(x) < n + m:   # a short one goes on with itself, over two seconds
            f = 2 * RATE; t = np.sqrt(np.linspace(0, 1, f))[:, None]; x = np.concatenate([x[:-f], x[-f:] * t[::-1] + x[:f] * t, x[f:]])
        x = sosfilt(butter(2, (260, 2300), 'band', fs=RATE, output='sos'), x[:n + m], axis=0)   # no traffic below, no consonants above
        w = int(0.25 * RATE); e = np.sqrt(np.convolve((x ** 2).mean(1), np.ones(w) / w, 'same')) + 1e-6   # single loud voices are pressed down into the rest
        x = x * (np.minimum(1, np.median(e) * 1.15 / e) / np.median(e))[:, None]; all_ += (x[:, ::-1] if i % 2 else x)
    t = np.sqrt(np.linspace(0, 1, m))[:, None]; y = all_[:n].copy(); y[:m] = all_[:m] * t + all_[n:] * t[::-1]   # its end runs over into its beginning
    p = int(PAD * RATE); y = np.concatenate([y[-p:], y, y[:p]]); save(y / np.abs(y).max() * 0.8, 'murmur', 'public/audio', '64k')


def steps():
    for name, (who, n, at) in STEPS.items():
        x = recording(who, n)
        for i, a in enumerate(at):
            y = x[int((a - 0.03) * RATE):int((a + 0.3) * RATE)].copy(); k = int(0.005 * RATE); y[:k] *= np.linspace(0, 1, k); k = int(0.14 * RATE); y[-k:] *= np.linspace(1, 0, k) ** 2; save(y / np.abs(y).max() * 0.8, f'steps/{name}_{i + 1}', 'public/audio', '64k')


asked = sys.argv[1:] or ['cars', 'murmur', 'steps']
if 'murmur' in asked:
    murmur()
if 'steps' in asked:
    steps()
if 'cars' not in asked:
    sys.exit()


os.makedirs(OUT, exist_ok=True)
for name, (who, n, a, b, peak, loop) in CUTS.items():
    x = recording(who, n)[int(a * RATE):int(b * RATE)]
    if name in DULL:
        x = sosfilt(butter(2, DULL[name], fs=RATE, output='sos'), x)
    if name in UNDER:
        w, m, c, d, much = UNDER[name]; low = recording(w, m)[int(c * RATE):int(d * RATE)]; x = x / np.abs(x).max(); k = min(len(x), len(low)); first = int(np.argmax(np.abs(x) > 0.3)); shift = max(0, first - int(np.argmax(np.abs(low) > 0.3 * np.abs(low).max()))); k = min(k, len(x) - shift); x[shift:shift + k] += much * low[:k] / np.abs(low).max()
    if loop:   # its end runs over into its beginning
        m = int(0.3 * RATE); t = np.sqrt(np.linspace(0, 1, m)); y = x[:-m].copy(); y[:m] = x[:m] * t + x[-m:] * t[::-1]
        p = int(PAD * RATE); x = np.concatenate([y[-p:], y, y[:p]])
    else:
        k = int(0.003 * RATE); x[:k] *= np.linspace(0, 1, k); k = min(len(x) // 2, int(FADES.get(name, 0.25) * RATE)); x[-k:] *= np.linspace(1, 0, k) ** 2
    x *= peak / np.abs(x).max()
    wav = f'{KEPT}/{name}.wav'; wavfile.write(wav, RATE, (x * 32767).astype(np.int16))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-map_metadata', '-1', '-b:a', '96k', f'{OUT}/{name}.mp3'], check=True)
    print(f'{name}: {len(x) / RATE:.2f} s, {os.path.getsize(f"{OUT}/{name}.mp3") // 1000} kB')
