# Taking a car from its driver

On foot, beside a car of the traffic that stands or crawls: `E`. All rules and numbers are our own and guessed.

| | |
|---|---|
| `src/play/carjack.js` | the scene, step by step; what the driver does afterwards. Numbers at its head |
| `src/play/parked.js` | into a parked car and out of any, through the driver's door |
| `src/street/door.js` | the driver's door, cut out of the skin of any car, and what one sees through the hole; a modelled car has its own |
| `src/street/scuffle.js` | the poses, laid over `move` of `human.js` |
| `public/street/lines.json` | `order`, `effort` (player); `pulled`, `plead`, `robbed`, `calls` (driver); `theft` (who sees it) |
| `playground/carjack.html` | the scene alone, any car and temper, moment by moment |

**Which cars:** those anybody owns, slower than 2.2 m/s, within 3.4 m, with no wall between. Not buses, police or cars on duty (`c.bus`, `c.chase`, `c.call`).

**The scene:** `reach` the door, round the car if need be; `open`; `pull`; `enter`. Until the driver is out, `E` or letting go of the keys and pressing one again breaks it off, and he drives away. Up to then the car keeps its lane and is only held (`c.robbed`).
Once he is out it leaves the traffic and is like a parked one that was taken. It is always seen from behind, also by who plays in first person.

**The driver** is a neighbour with a card; his temper and, if he has shouted from the car, his sex and voice are those of the one who drove.

| Temper | Drives off if he can | Then |
|---|---|---|
| timid | 35 % | gets out with his hands up, runs |
| normal | 20 % | is thrown down, gets up, shouts |
| hot | 12 % | holds on for longer, runs after the car for 7 s at most |

**Who tells:** the nearest witness, else the driver himself, once he is up. Worth 1.6 points, more than a parked car; car and person are known. The call can be stopped like any other: [`police.md`](police.md). He is remembered as `robbed` in the saved game.

**Voices:** ElevenLabs, by `SET=street python3 scripts/street/radio.py speak`; how each was made is in `recordings.json`. The sentences of the control room were recorded with `radio_pieces.py one carjack`. The sounds of the door are the CC0 recordings that were there.

**Parked cars:** he goes to the driver's door, round the car if need be, opens it and gets in: some 1.8 s beside it. Walking off breaks it off until he gets in. Getting out takes 0.9 s, and the door falls shut behind him.
Where the door cannot be reached he is simply in, as before; where a wall is on the driver's side he gets out on the other, without a scene. Scripts that call `game.change()` get in and out at once.

**Checks:** `node scripts/checks/carjack_check.mjs` (no browser), `node scripts/checks/carjack_city.mjs OUTDIR` (the real game).

## Open
- Nobody sits visibly in a car until its door opens. No passengers. Only the driver's door opens.
- The voices were checked by a machine that writes down what it hears, not yet by a person.
- Hands do not close round what they hold; long skirts cut into the seat.
