# Which model describes houses well

A blind test of 24 December 2026: nine models, the same five houses (seven walls), the same brief and photographs.
**In short: Opus 5.6 first, Sonnet 5.6 close behind. GPT-6.1 Sol is usable when its work is corrected. The cheap models tried here cost
more in corrections than they save.**

The first three columns show the models in the [GPT-6.3 Astra follow-up](#gpt-63-astra). Each row shows the same wall across all ten models.

![Seven walls rendered by all ten models, with GPT-6.3 Astra in the third column](models.jpg)

The photographs the models worked from are not shown, because none enter this repository (`docs/data.md`). To compare with the real
houses, open them in Street View. These links are only for looking: the models did not use Google's pictures, which may be of another year.

| Row | Wall | Real house |
|---|---|---|
| 1 | `c3433615CF5533C_2` | [Carrer Sant Francesc](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=41.116467%2C1.253260&heading=122&pitch=20&fov=90) |
| 2 | `c3433616CF5533C_3` | [Carrer Sant Francesc](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=41.116561%2C1.253323&heading=122&pitch=20&fov=90) |
| 3 | `c3433620CF5533C_3` | [Carrer Sant Francesc](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=41.116832%2C1.253552&heading=122&pitch=20&fov=90) |
| 4 | `c3634322CF5533D_0` | [Carrer dels Ferrers, the hidden wall: behind the fence](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=41.117627%2C1.255174&heading=202&pitch=20&fov=90) |
| 5 | `c3634322CF5533D_2` | [Carrer Sant Domènec](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=41.117419%2C1.255035&heading=19&pitch=20&fov=90) |
| 6 | `c3634205CF5533D_0` | [Carrer Sant Domènec](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=41.117402%2C1.255104&heading=199&pitch=20&fov=90) |
| 7 | `c3634205CF5533D_2` | [Plaça de la Font](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=41.117201%2C1.254972&heading=31&pitch=20&fov=90) |

## Marks
One reviewer scored the original 63 unnamed pictures from 0 to 10, with a fresh shuffle for each wall. Structure counted most.
Astra's scores come from a [separate blind review](#gpt-63-astra). Compare them only with the Opus and Sonnet scores in that review.

| Model | Overall | Structure | Detail | Colour | Pass | Small mends | Redo | Without the hidden wall |
|---|---|---|---|---|---|---|---|---|
| Claude Opus 5.6 * | **8.3** | 8.7 | 8.1 | 8.0 | 5 | 2 | 0 | 8.5 |
| Claude Sonnet 5.6 | **7.9** | 8.3 | 7.9 | 7.6 | 3 | 4 | 0 | 7.9 |
| GPT-6.3 Astra ([25 Dec](#gpt-63-astra)) | 7.1 | 7.9 | 5.9 | 7.1 | 0 | 6 | 1 | 7.7 |
| GPT-6.1 Sol | 7.0 | 7.6 | 6.5 | 6.7 | 1 | 5 | 1 | 7.5 |
| Kimi K3.1 Pro | 5.8 | 6.4 | 5.4 | 5.9 | 0 | 5 | 2 | 6.7 |
| GPT-6.1 Terra | 5.7 | 6.4 | 5.0 | 5.9 | 0 | 5 | 2 | 6.2 |
| DeepSeek V4.1 Flash | 4.3 | 4.5 | 3.9 | 4.8 | 0 | 0 | 7 | 4.9 |
| Claude Haiku 5.5 | 3.8 | 4.2 | 3.1 | 4.3 | 0 | 0 | 7 | 4.4 |
| GPT-6 Luna | 3.0 | 2.9 | 2.9 | 3.9 | 0 | 0 | 7 | 3.4 |
| Gemma 4 31B | 0.1 | 0.1 | 0.1 | 0.7 | 0 | 0 | 7 | 0.0 |

\* Opus had an advantage: its version is the one already approved in the game, which had been through review and corrections. See the limits below.

The hidden wall is `c3634322CF5533D_0`. Most of its photographs show a painted hoarding in front of the house. Kimi, DeepSeek, Haiku and
Luna modelled the hoarding.

## What it took
For all five houses together.

| Model | Minutes | Input tokens | Output tokens | Price per million, in / out | Cost by API | Extra prompts to finish |
|---|---|---|---|---|---|---|
| Claude Opus 5.6 | - | - | - | 4 $ / 20 $ | - | - |
| Claude Sonnet 5.6 | 26 | 7.0 M | 136,000 | 2 $ / 10 $ | 2 to 15 $ | 0 |
| GPT-6.3 Astra | 7 | 549,631 | 8,265 | Unlisted | Unknown | 0 |
| GPT-6.1 Sol | 11 | 5.9 M | 20,000 | 2 $ / 10 $ | 1.30 $ | 0 |
| Kimi K3.1 Pro | 16 | 12.9 M | 71,000 | 2 $ / 10 $ | 3.79 $ | 0 |
| GPT-6.1 Terra | 9 | 3.4 M | 10,000 | 1 $ / 5 $ | 0.42 $ | 2 |
| DeepSeek V4.1 Flash | 24 | 21.2 M | 128,000 | 0.15 $ / 0.60 $ | 0.19 $ | 0 |
| Claude Haiku 5.5 | 8 | 1.1 M | 46,000 | 0.10 $ / 0.50 $ | 0.03 to 0.13 $ | 1 |
| GPT-6 Luna | 22 | 9.8 M | 30,000 | 0.10 $ / 0.50 $ | 0.15 $ | 1 |
| Gemma 4 31B | 7 | 1.7 M | 8,000 | 0.14 $ / 0.40 $ | 0.10 $ | 1 |

- Costs are worked out from list prices of that day, not billed. Input includes what came from the cache. For Claude the cached share was not
  reported, so the range goes from all cached to none.
- Opus was not measured on these houses alone. In batches of 13 to 15 houses it took 0.4 to 0.7 M input tokens a house, against 1.4 M for
  Sonnet and 1.2 M for GPT-6.1 Sol here. Large batches share the reading of the docs, so these are not quite like for like.
- One of the two extra prompts of Terra was due to an unclear brief. Luna was also told where the plates were, after it had said they were missing.

## Typical faults
| Model | What to look for |
|---|---|
| Opus 5.6 | stains as crude shapes; now and then a sign or awning missing |
| Sonnet 5.6 | walls too orange, glazed balconies too heavy; went on drawing beyond the two rounds asked for |
| GPT-6.3 Astra | misses awnings, planters and balcony brackets; replaces arched galleries with balcony doors on the hidden wall |
| GPT-6.1 Sol | invents glazing; stone and walls in the wrong tint; signs cut off |
| Kimi K3.1 Pro | railings and brackets that do not meet the balcony; signs that do not fit |
| GPT-6.1 Terra | simplifies: blinds all alike, plain shops, no signs |
| DeepSeek V4.1 Flash | windows where there are balcony doors, tiled eaves that are not there, signs misread. Its report names its own doubts well |
| Haiku 5.5 | balconies without doors, missing storeys at the top; skipped `true_at.py` |
| GPT-6 Luna | whole rows of openings missing; balconies without doors |
| Gemma 4 31B | does not describe the house at all: stubs of two storeys with one or two windows |

## Which to use
- **Houses:** Opus 5.6 in large batches, or Sonnet 5.6. Both need the usual review.
- **With an OpenAI subscription only:** GPT-6.1 Sol on plain houses. Check every opening, tint and sign.
- **Open models:** Kimi K3.1 Pro did best, but needs corrections on every wall and costs more than GPT-6.1 Sol.
- **Not for houses:** Terra, DeepSeek V4.1 Flash, Haiku, Luna, Gemma. Whether they do well at scripts or text was not tested.
- **Models without sight** cannot do this work: on that day DeepSeek V4 Pro, GLM-5.3 and gpt-oss, among others.
- **Free tiers:** do not send them the photographs. They may train on what they are sent, and the photographs of the ICGC are
  CC BY-NC-ND (`docs/data.md`). With any provider, check that training on your data is switched off.

## Limits of the test
- Seven walls and one run a model. Differences of less than about one point mean little. In an earlier blind review of three of these models,
  by another reviewer, the order was the same but the marks were 7.4 (Opus), 7.1 (Sonnet) and 5.3 (GPT-6.1 Sol).
- The Opus version was not made under the conditions of the test, as said above. Its lead over Sonnet may be smaller than it looks.
- Sonnet drew five rounds of pictures, not all of them of every wall; the others were held to two.
- The reviewer was Opus 5.6 itself, without knowing that models were being compared. A liking for its own style cannot be ruled out.
- All ran in OpenCode with default settings: the Claude and GPT models through a router on subscriptions, the open ones through Ollama Cloud.
- GPT-6.2 and 6.3 were unavailable on 24 December.

## GPT-6.3 Astra

On 25 December 2026 we rendered Astra's new descriptions alongside the original Opus and Sonnet descriptions
in the same game build. See the first three columns of the [full comparison](models.jpg).

A fresh reviewer compared 21 unnamed renders with the photographs. We shuffled the letters for each wall.
Structure counted for 50%, detail for 30% and colour for 20%. Compare scores within this review only.
The reviewer was another session of GPT-6.3 Astra, so a preference for its own style is possible.
Each wall passed at 8.5 or above, needed small mends from 7 to under 8.5, and needed redoing below 7.

| Model | Overall | Structure | Detail | Colour | Pass | Small mends | Redo | Without the hidden wall |
|---|---|---|---|---|---|---|---|---|
| Claude Sonnet 5.6 | 8.7 | 8.9 | 8.6 | 8.6 | 6 | 1 | 0 | 8.7 |
| Claude Opus 5.6 | 7.9 | 8.6 | 7.0 | 7.4 | 2 | 5 | 0 | 8.0 |
| GPT-6.3 Astra | 7.1 | 7.9 | 5.9 | 7.1 | 0 | 6 | 1 | 7.7 |

**Astra needed corrections on every wall.** On the six visible walls it often missed awnings, planters and
balcony brackets. On the hidden wall (row 4, 3.6/10) it replaced the arched galleries with three columns of
balcony doors. Only one photograph clearly showed the galleries behind the fence.

Astra took 7 minutes for all five houses, with two rounds of checks and no extra prompts.
OpenCode recorded 549,631 input tokens (349,730 cached) and 8,265 output tokens through the final report.
The router listed no API price. Astra had the wall photographs but lacked the full panoramas for matching
camera angles and checking colour. Opus still had the benefit of earlier corrections.

## Adding a model
1. Copy the project to a folder outside the repository, without the descriptions, house files, reviews and checks of the five houses:
   `c3433615CF5533C` (_2), `c3433616CF5533C` (_3), `c3433620CF5533C` (_3), `c3634322CF5533D` (_0, _2), `c3634205CF5533D` (_0, _2).
   Run `scripts/houses/bundle_fronts.py` there, so that the gathered files do not hold them either.
2. Give the model `docs/house_brief.md` and those seven walls, tell it to work only in that folder, and allow two rounds of `scripts/houses/house_check.mjs`.
   If it stops early, one prompt to go on, and note it.
3. Draw its version and those to compare with in the same version of the game, mix them without names, and give them to a fresh reviewer.
   Marks of different reviews cannot be compared: put at least Opus and Sonnet in again.
4. Add the results here, with the date.
