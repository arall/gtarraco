# Police radio

What the control room, the patrols, the helicopter and the agents in the street say while the police are after somebody, in Catalan. What brings the police: [`police.md`](police.md).

| | |
|---|---|
| [`radio_list.md`](radio_list.md) | every sentence, when it is said, by whom, and whether it is recorded; written by the script |
| `public/radio/lines.json` | **the file to edit**: sentences, when they are said, voices, tones |
| `public/radio/recordings.json` | the card of every recording: voice, model, language, settings, direction, seed, date, what a machine heard, whether a person found it good. Written by the script |
| `public/radio/audio/`, `public/radio/pieces/` | the recordings, clean: the sound of a radio is added when they are played |
| `scripts/street/radio.py` | the list, and new recordings |
| `scripts/street/radio_pieces.py` | records the sentences with a street, a car or a colour, see below |
| `playground/radio.html` | to listen to all of it |
| `src/play/dispatch.js` | in the game: what is said, and when |
| `src/audio/radio.js` | in the game: how it sounds |
| `scripts/checks/radio_check.mjs`, `radio_rare_check.mjs` | bring about every situation in the game and write down what was said; the second those on wheels, and the subtitles |

## Helping
**Listening** needs no key and no knowledge of the code, only somebody who speaks Catalan. The machine finds wrong words; an accent, a dull voice or a cut it does not.
1. `npm install`, `npm run dev`, then open `http://localhost:5199/playground/radio.html`.
2. Play the sentences. Mark each as good, or as one to repeat and why.
3. The page writes the commands for what you marked. Run them, look at `docs/radio_list.md`, and share the change.

**Writing** a sentence needs no key either. Add it to `say` of its line in `public/radio/lines.json`:
```json
{ "text": "Rebut, central. Hi anem.", "es": "Recibido, central. Vamos para allá.", "en": "Received, control. On our way.", "tone": "busy", "by": "pol" }
```
- `text` is spoken, in Catalan; `es` and `en` are only read, as subtitles. The build stops when one is missing.
- `tone`: a key of `tones`; `by`: a key of `voices`, one of those `cast` names for that part. Lines of the control room have no `by`: both its voices say them all.
- Put new ones **last** in `say`: the recordings are named by their place in it.
- Short, as one would say it on a radio, and in our own words, not those of another game.
- `"near": true` on a shout of an agent: only when he is next to him.
- A new line needs an `id`, `group`, `when` (English), `when_es` (Spanish), `who`.
- `python3 scripts/street/radio.py` then lists it as not recorded.

**Recording** needs `ffmpeg` and a key of ElevenLabs in `ELEVENLABS_API_KEY` or `~/.config/elevenlabs/key`, never in the repository. It costs credits, about one a letter, with the direction and every repetition.
```sh
python3 scripts/street/radio.py                          # what is missing
python3 scripts/street/radio.py speak                    # records only that; `speak lost` only one line
python3 scripts/street/radio.py redo sent_0_pol "massa lent"   # then speak again: it takes a new seed
python3 scripts/street/radio.py ok sent                  # good, by the name of one or the id of a line
```
A sentence, voice or tone that is changed in `lines.json` is recorded again by itself the next time. The voices are of the library of ElevenLabs: if one is withdrawn, choose another for that part.

## In the game
`dispatch.js` looks at the police twice a second, and `police.js` tells it of deeds, patrols that set out and stars that go.
- **One message at a time** on the radio. The others wait; what matters more goes first (`WEIGHT`), and what is too old is not said any more (`STALE`, `SLOW`). An answer follows its message at once.
- **The control room knows only what was seen.** Who changes cars unseen is still looked for in the old one, until they see him in the other.
- Who is lost for less than 2.5 s was not lost. "Seen", "lost" and the street that were not said in time are dropped, so that nothing contradicts itself.
- The same is not said again for a while (`AGAIN`), nor the same sentence twice in a row.
- Shouts and the loudspeaker come from where the agent or the car is, up to 70 m, and do not wait for the radio. Each agent keeps his voice.
- Agents on foot who have lost him call to each other: where he went (`foot_gone`), a question and its answer by two of them (`foot_ask`, `foot_none`), and `foot_found` when they see him again.
- **Subtitles** (`#spoken`) say who speaks and what, in the language of the game: that of the radio, and under it that of the street. They stay as long as the voice; with the sound off, as long as it takes to read. Options, "Subtitles", turns them off, also those of the missions, unless a scene has no voice.
- A new `id` in `lines.json` is recorded by the scripts, but only said once `dispatch.js` calls it with `add('id')`.
- Sounds are fetched when they are first needed. `game.play.radio.said` in the console lists what was said.

## Rules for the voices
- **Native Catalan voices only** (`language: ca` in the library). Asking for Catalan does not take the accent from a Spanish voice; that was tried.
- The control room has a woman and a man, one for each chase. Patrols, helicopter, agents on foot and the loudspeaker are always men, several, and each sentence is recorded once.
- Each part is heard otherwise: control room, patrols and helicopter through the radio, a loudspeaker with an echo, an agent on foot plainly.
- No voice of a real person is cloned.

## Sentences with pieces
Those with `{place}`, `{car}` or `{colour}` cannot be recorded in one go: the game puts them together. `pieces` in `lines.json` says what is named; all other streets are told by their quarter, all other cars by their kind.
```sh
python3 scripts/street/radio_pieces.py               # all of them, both voices of the control room; what did not change costs nothing
python3 scripts/street/radio_pieces.py roger 7400    # another reading by one voice: a higher number is another one
```
- Whole sentences are read, each with other values, and every piece is cut from the place where it will stand, so that it has the right tune. What does not change stays in one piece, however long.
- **Before a place there must be a pause**, so write a full stop: "robatori de vehicle. {place}" (a comma is mostly read over). Without it the words run into each other ("vehicle a la") and the cut is heard. The script repeats a reading without a pause.
- Another street or car: add it to `pieces`, with its subtitles in `pieces.texts`, and run the script. `parts` and `rest` in `recordings.json` say how a line is put together: files or `{piece}`, and the seconds of silence after each.

## Tried and dropped
- Single words recorded alone and joined: the tune breaks at every joint.
- Number plates sign by sign: too slow, and single digits did not sound Catalan.
- Several voices in one request, cut afterwards: the cuts fall wrong. One request a sentence.
- Codes such as "codi tres": they are of the police of Los Angeles. Plain words instead.

## To do
- [ ] How loud it is beside the rest was set without hearing it: `LOUD`, `SHOUT` in `src/audio/radio.js`.
- [ ] More streets and cars. Later: clothes and sex of the player, who is always "el sospitós" now.
