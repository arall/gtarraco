# Working together

For everybody who helps, people and AI agents alike. What you can do is in [Helping](README.md#helping); how the code and the data are laid out, in [AGENTS.md](AGENTS.md).

## What is never put here
- **No photographs**, nor anything that shows one: [docs/data.md](docs/data.md) says why and how to get your own. Pictures of the game are welcome.
- Issues, pull requests and commits are public: nothing from your private notes, accounts or machines.
- Textures, sounds and models only with a licence that allows it, named in the docs.

## Finding something to do
- [Open issues](https://github.com/arall/gtarraco/issues) say what is wanted and when it is done. [The map](https://arall.github.io/gtarraco/mapa.html) shows which streets are still to do.
- Say in the issue that you take it, or open one for your street, so that it is not done twice. Say so too if you leave it.
- An idea of your own that is large, or changes how things work: open an issue before writing it.

| Label | Meaning |
|---|---|
| `good first issue` | A good place to begin |
| `area: ...` | Which part of the game |
| `impact: ...`, `effort: ...` | Estimates, not measured |
| `status: coordinate first` | Touches what others are working on: ask in the issue |
| `status: needs decision` | Do not start before a decision in the issue |
| `status: needs device` | Needs real hardware |
| `status: later` | Waits for other work |

## Writing an issue
- **A fault:** the place (key `N` in the game fills it in), what you see and what you expected, and your browser and device.
- **A proposal:** how it is today, what you propose, and "Done when", with things that can be checked.
- One subject an issue. Do not repeat there what this page says.

## Doing the work
1. Start from the latest `main`, on a branch of your own; without write access, in a fork.
2. Read the doc of the subject: [houses](docs/houses.md), [ground](docs/ground.md), [people, traffic and buses](docs/street_life.md), [speed and picture](docs/rendering.md), [missions](docs/missions.md).
3. Leave the work of others alone. Several agents on one machine share out the files with `scripts/agents.py`: "Concurrent work" in [AGENTS.md](AGENTS.md).
4. Compare before and after. For speed: a quiet machine, both versions in turns, and the slowest frames as well as the average.
5. Say what was guessed. Text the player reads goes in Catalan, Spanish and English.
6. When something about the method changes, change its doc too.

## Sending it
```sh
npm run checks
npm run build
python3 scripts/checks/check_open.py --all
```
All three must pass; GitHub runs them again. Then open one pull request for one subject. It says:
- what changes, with `Closes #number` if it finishes an issue;
- what was guessed and what is still wrong;
- which checks were run and which could not be. Pictures of the game help when something looks different.

Houses are reviewed by somebody other than their author. Commit messages say in one line what was done, without lines that credit AI tools.

What you send is shared under the [licences of the project](README.md#licence).
