"""python3 scripts/street/radio_preview.py — paid ElevenLabs preview, cached locally."""
import array, re, subprocess, sys, wave
from pathlib import Path
from voices import converse

texts = dict(re.findall(r"radio_(\w+): '([^']+)'", Path('src/ui/i18n.js').read_text().split('  es: {')[0]))
texts.update(rambla='Rambla Nova.', plaza='Plaça Imperial Tàrraco.', port='Carrer del Port.')
out = Path('local/radio')
out.mkdir(exist_ok=True, parents=True)
voices = {'aitana': {'id': 'AxFLn9byyiDbMn5fmyqu'}, 'juan': {'id': 'EAt3u6VYgPo7ic9mWIyI'}}
voices.update(carmelo={'id': '5egO01tkUjEzu7xSSE8M'}, hernan={'id': 'sDuUJMeNJR828mXTRrDh'})
voices.update(marc={'id': 'ydw9D3WdoSqI3pKACdWC'}, roger={'id': 'jJXybUn5IrBneAMGBRxv'},
              gabriel={'id': 'gVPrsdPwbJWr1d81hITr'}, artur={'id': 'wbmsWCrRorQfV2e8Pva9'},
              joan={'id': 'W7tMyslkhD9s24SbbJiM'}, pol={'id': 'Nb3HJGCSWNwK3GLE9GZW'})
places = ['rambla', 'plaza', 'port']
codes = ['urgent', 'emergency']
clips = {k: v for k, v in texts.items() if k not in places + codes}
for place in places:
    for code in codes:
        clips[f'{place}-{code}'] = f'{texts[place][:-1]}, {texts[code].lower()}'
for name in sys.argv[1:] or voices:
    lines = [{'who': name, 'say': '[brisk air traffic control, rapid flat delivery, one breath] ' + text} for text in clips.values()]
    audio, segments = converse(lines, {name: voices[name]}, 7341)
    # Provider timestamps can drift. Prefer a quiet 40 ms window near each boundary.
    pcm = array.array('h', subprocess.check_output(['ffmpeg','-loglevel','error','-i',audio,
                                                 '-ar','10000','-ac','1','-f','s16le','-']))
    cuts = [0]
    for i in range(len(clips)-1):
        t = round(max(s['end_time_seconds'] for s in segments if s['dialogue_input_index'] == i)*10000)
        def energy(j):
            return sum(v*v for v in pcm[j-200:j+200])/400
        j = min(range(t-3500,t+3501,50), key=lambda j: energy(j) + ((j-t)/100)**2)
        if energy(j) > 200**2:
            raise ValueError(f'No pause near {t/10000}s')
        cuts.append(j/10000)
    cuts.append(len(pcm)/10000)
    for key, start, end in zip(clips, cuts, cuts[1:]):
        print(name, key, round(end-start, 2))
        # Dialogue timestamps refer to the original clock, before tempo changes.
        target = out / f'{name}-{key}-trim.wav'
        filters = f'atrim=start={start}:end={end},asetpts=PTS-STARTPTS,atempo=1.10'
        subprocess.run(['ffmpeg','-loglevel','error','-y','-i',audio,
                        '-af',filters,'-ar','44100',target], check=True)
        with wave.open(str(target)) as wav:
            if abs(wav.getnframes()/wav.getframerate() - (end-start)/1.10) > .08:
                raise ValueError(f'Unexpected duration: {target}')
