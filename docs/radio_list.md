# Police radio: the list

Written by `python3 scripts/street/radio.py`; do not edit it by hand. How to help: [`radio.md`](radio.md).

Voices: elevenlabs, model `eleven_v4`. Language, voice, settings, direction, seed and date of each recording: `public/radio/recordings.json`.

| Recordings | |
|---|---|
| good | 78 |
| recorded, to be listened to | 22 |
| **all** | **100** |

## Avisos

| Line | When | Who | Sentence | Voice and state |
|---|---|---|---|---|
| `steal_0` | One steals a car and somebody sees it | central | Atenció a totes les unitats, robatori de vehicle. {place}. | Montserrat: good<br>Roger: good |
| `steal_1` |  |  | Central a patrulles, s'acaben d'endur un cotxe. {place}. | Montserrat: good<br>Roger: good |
| `carjack_0` | One takes a car from its driver and the police are told | central | Atenció a totes les unitats, robatori amb violència. Han tret un conductor del seu cotxe. {place}. | Montserrat: recorded, to be listened to<br>Roger: recorded, to be listened to |
| `carjack_1` |  |  | Central a patrulles, acaben d'atracar un conductor i se li han endut el cotxe. {place}. | Montserrat: recorded, to be listened to<br>Roger: recorded, to be listened to |
| `person_0` | One runs somebody over | central | Atenció, atropellament amb fugida. {place}. Hi ha una persona ferida. | Montserrat: good<br>Roger: good |
| `person_1` |  |  | Central a patrulles, han atropellat un vianant. {place}. L'ambulància ja hi va. | Montserrat: good<br>Roger: good |
| `crash_0` | One crashes, and that brings the first star | central | Central a patrulles, conductor perillós. {place}. | Montserrat: good<br>Roger: good |
| `crash_1` |  |  | Ens truquen per un cotxe que va donant cops. {place}. | Montserrat: good<br>Roger: good |
| `thing_0` | One knocks down a lamp or the like, and that brings the first star | central | Central a patrulles, danys a la via pública. {place}. | Montserrat: good<br>Roger: good |
| `police_0` | An agent is run over or a patrol car is rammed | patrol | Central, han envestit una patrulla! Necessitem ajuda! | [Marc](../public/radio/audio/police_0_marc.mp3): good |
| `police_1` |  |  | Agent ferit! Envieu una ambulància! | [Gabriel](../public/radio/audio/police_1_gabriel.mp3): good |
| `police_back_0` | Answer to `police` | central | Rebut, l'ambulància surt ara. Totes les unitats, doneu suport. | [Montserrat](../public/radio/audio/police_back_0_montserrat.mp3): good<br>[Roger](../public/radio/audio/police_back_0_roger.mp3): good |

## Posición

| Line | When | Who | Sentence | Voice and state |
|---|---|---|---|---|
| `where_0` | He is seen in another street than before; every 20 s at most | central | Última posició, {place}. | Montserrat: good<br>Roger: good |
| `where_1` |  |  | El tenim localitzat. {place}. | Montserrat: good<br>Roger: good |

## Descripción

| Line | When | Who | Sentence | Voice and state |
|---|---|---|---|---|
| `car_0` | He is seen in a car they did not know of | central | {car} {colour}. | Montserrat: good<br>Roger: good |
| `changed_0` | He is seen in another car than before | central | Atenció, ha canviat de vehicle. {car} {colour}. | Montserrat: good<br>Roger: good |
| `cruiser_0` | He is seen in a police car | central | Atenció, s'ha endut un cotxe patrulla. Repeteixo, va amb un cotxe nostre. | [Montserrat](../public/radio/audio/cruiser_0_montserrat.mp3): good<br>[Roger](../public/radio/audio/cruiser_0_roger.mp3): good |
| `foot_0` | He is seen on foot after having been in a car | patrol | Ha deixat el cotxe! Va a peu! | [Pol](../public/radio/audio/foot_0_pol.mp3): good |
| `foot_1` |  |  | Surt corrents! El seguim a peu! | [Marc](../public/radio/audio/foot_1_marc.mp3): good |
| `bike_0` | He is seen on the bike | patrol | Va en bicicleta, central. Sí, en bicicleta. | [Gabriel](../public/radio/audio/bike_0_gabriel.mp3): good |

## Patrullas

| Line | When | Who | Sentence | Voice and state |
|---|---|---|---|---|
| `sent_0` | A patrol sets out | patrol | Rebut, central. Hi anem. | [Pol](../public/radio/audio/sent_0_pol.mp3): good |
| `sent_1` |  |  | Som a prop, ens n'encarreguem. | [Marc](../public/radio/audio/sent_1_marc.mp3): good |
| `sent_2` |  |  | Rebut, sortim cap allà. | [Gabriel](../public/radio/audio/sent_2_gabriel.mp3): good |
| `seen_0` | He is seen for the first time | patrol | El tenim davant, central. | [Pol](../public/radio/audio/seen_0_pol.mp3): good |
| `seen_1` |  |  | Ja el veig! Anem a per ell! | [Marc](../public/radio/audio/seen_1_marc.mp3): good |
| `again_0` | He is seen again after they lost him | patrol | El tornem a veure! | [Gabriel](../public/radio/audio/again_0_gabriel.mp3): good |
| `again_1` |  |  | Aquí el tens! Ja el tenim! | [Pol](../public/radio/audio/again_1_pol.mp3): good |
| `fast_0` | They follow him at more than 60 km/h | patrol | Va molt ràpid! Ens costa seguir-lo! | [Marc](../public/radio/audio/fast_0_marc.mp3): good |
| `fast_1` |  |  | Aquest es matarà! Compte als encreuaments! | [Gabriel](../public/radio/audio/fast_1_gabriel.mp3): good |
| `stuck_0` | A queue stops them and they go on on foot | patrol | Estem encallats al trànsit. Continuem a peu. | [Pol](../public/radio/audio/stuck_0_pol.mp3): good |
| `lost_0` | They do not see him any more | patrol | L'hem perdut, central. | [Marc](../public/radio/audio/lost_0_marc.mp3): good |
| `lost_1` |  |  | Ha girat i ja no el veiem. | [Gabriel](../public/radio/audio/lost_1_gabriel.mp3): good |
| `lost_back_0` | Answer to `lost` | central | Rebut. Continueu buscant per la zona. | [Montserrat](../public/radio/audio/lost_back_0_montserrat.mp3): good<br>[Roger](../public/radio/audio/lost_back_0_roger.mp3): good |
| `lost_back_1` |  |  | Rebut. No pot ser gaire lluny. | [Montserrat](../public/radio/audio/lost_back_1_montserrat.mp3): good<br>[Roger](../public/radio/audio/lost_back_1_roger.mp3): good |
| `search_0` | They have been searching for a while | patrol | Aquí no hi és. Mirem al carrer del costat. | [Pol](../public/radio/audio/search_0_pol.mp3): good |
| `search_1` |  |  | Res, central. Seguim buscant. | [Marc](../public/radio/audio/search_1_marc.mp3): good |

## Refuerzos

| Line | When | Who | Sentence | Voice and state |
|---|---|---|---|---|
| `mossos_0` | Two stars: the Mossos come | central | Demanem suport als Mossos d'Esquadra. | [Montserrat](../public/radio/audio/mossos_0_montserrat.mp3): good<br>[Roger](../public/radio/audio/mossos_0_roger.mp3): good |
| `block_0` | Three stars: a street is closed | patrol | Control muntat. L'esperem aquí. | [Gabriel](../public/radio/audio/block_0_gabriel.mp3): good |
| `block_1` |  |  | Carrer tallat, central. Que vingui. | [Pol](../public/radio/audio/block_1_pol.mp3): good |
| `through_0` | He gets past the closed street | patrol | S'ha saltat el control! Continua en marxa! | [Marc](../public/radio/audio/through_0_marc.mp3): good |
| `arro_0` | Four stars: the ARRO comes | central | Això se'ns escapa de les mans. L'ARRO va cap allà. | [Montserrat](../public/radio/audio/arro_0_montserrat.mp3): good<br>[Roger](../public/radio/audio/arro_0_roger.mp3): good |
| `gei_0` | Five stars: the GEI comes | central | Activem el GEI. Demanem també l'helicòpter. | [Montserrat](../public/radio/audio/gei_0_montserrat.mp3): good<br>[Roger](../public/radio/audio/gei_0_roger.mp3): good |

## Helicóptero

| Line | When | Who | Sentence | Voice and state |
|---|---|---|---|---|
| `air_comes_0` | The helicopter comes | air | Central, helicòpter en vol. Arribem de seguida. | [Jordi](../public/radio/audio/air_comes_0_jordi.mp3): good |
| `air_seen_0` | The helicopter sees him | air | El tenim a la vista des de dalt. | [Jordi](../public/radio/audio/air_seen_0_jordi.mp3): good |
| `air_seen_1` |  |  | El veig perfectament. Us el vaig cantant. | [Jordi](../public/radio/audio/air_seen_1_jordi.mp3): good |
| `air_lost_0` | The helicopter loses him | air | Des d'aquí dalt no el veiem. S'ha posat a cobert. | [Jordi](../public/radio/audio/air_lost_0_jordi.mp3): good |

## Final

| Line | When | Who | Sentence | Voice and state |
|---|---|---|---|---|
| `cool_0` | A star goes | central | Retirem unitats. La resta, continueu buscant. | [Montserrat](../public/radio/audio/cool_0_montserrat.mp3): good<br>[Roger](../public/radio/audio/cool_0_roger.mp3): good |
| `clear_0` | All stars are gone | central | Finalitzem la recerca. Torneu tots a la patrulla. | [Montserrat](../public/radio/audio/clear_0_montserrat.mp3): good<br>[Roger](../public/radio/audio/clear_0_roger.mp3): good |
| `caught_0` | He is caught | patrol | Central, detingut. Ja el tenim. | [Gabriel](../public/radio/audio/caught_0_gabriel.mp3): good |
| `caught_1` |  |  | El tenim emmanillat. Cap a comissaria. | [Pol](../public/radio/audio/caught_1_pol.mp3): good |
| `caught_back_0` | Answer to `caught` | central | Rebut. Bona feina a tots. | [Montserrat](../public/radio/audio/caught_back_0_montserrat.mp3): good<br>[Roger](../public/radio/audio/caught_back_0_roger.mp3): good |

## En la calle

| Line | When | Who | Sentence | Voice and state |
|---|---|---|---|---|
| `halt_car_0` | A police car is close behind him | megaphone | Policia! Pari el vehicle! | [Joan Ferrer](../public/radio/audio/halt_car_0_joan.mp3): good |
| `halt_car_1` |  |  | Aturi's a la dreta! Ara mateix! | [Artur](../public/radio/audio/halt_car_1_artur.mp3): good |
| `halt_foot_0` | An agent runs after him | foot | Policia! Quiet! | [Artur](../public/radio/audio/halt_foot_0_artur.mp3): good |
| `halt_foot_1` |  |  | Atura't! No corris! | [Joan Ferrer](../public/radio/audio/halt_foot_1_joan.mp3): good |
| `halt_foot_2` |  |  | Para! No tens sortida! | [Àlex](../public/radio/audio/halt_foot_2_alex.mp3): good |
| `halt_foot_3` |  |  | Eh, tu! Atura't ara mateix! | [Artur](../public/radio/audio/halt_foot_3_artur.mp3): good |
| `halt_foot_4` |  |  | No et moguis! | [Joan Ferrer](../public/radio/audio/halt_foot_4_joan.mp3): good |
| `halt_foot_5` |  |  | A terra! Ensenya'm les mans! | [Àlex](../public/radio/audio/halt_foot_5_alex.mp3): good |

## Agentes a pie que te buscan

| Line | When | Who | Sentence | Voice and state |
|---|---|---|---|---|
| `foot_gone_0` | Agents on foot lose him | foot | Ha girat per allà! Correu! | [Artur](../public/radio/audio/foot_gone_0_artur.mp3): recorded, to be listened to |
| `foot_gone_1` |  |  | Se'ns ha escapat! Per aquell costat! | [Joan Ferrer](../public/radio/audio/foot_gone_1_joan.mp3): recorded, to be listened to |
| `foot_gone_2` |  |  | On s'ha ficat? Cap allà, cap allà! | [Àlex](../public/radio/audio/foot_gone_2_alex.mp3): recorded, to be listened to |
| `foot_ask_0` | One asks the others | foot | El veieu? | [Artur](../public/radio/audio/foot_ask_0_artur.mp3): recorded, to be listened to |
| `foot_ask_1` |  |  | Teniu alguna cosa? | [Joan Ferrer](../public/radio/audio/foot_ask_1_joan.mp3): recorded, to be listened to |
| `foot_ask_2` |  |  | Algú l'ha vist? | [Àlex](../public/radio/audio/foot_ask_2_alex.mp3): recorded, to be listened to |
| `foot_ask_3` |  |  | Per la teva banda, què? | [Artur](../public/radio/audio/foot_ask_3_artur.mp3): recorded, to be listened to |
| `foot_ask_4` |  |  | Mira darrere dels cotxes! | [Joan Ferrer](../public/radio/audio/foot_ask_4_joan.mp3): recorded, to be listened to |
| `foot_ask_5` |  |  | I en aquell portal? | [Àlex](../public/radio/audio/foot_ask_5_alex.mp3): recorded, to be listened to |
| `foot_none_0` | Another answers | foot | Aquí no hi és! | [Artur](../public/radio/audio/foot_none_0_artur.mp3): recorded, to be listened to |
| `foot_none_1` |  |  | Res, ni rastre. | [Joan Ferrer](../public/radio/audio/foot_none_1_joan.mp3): recorded, to be listened to |
| `foot_none_2` |  |  | No, per aquí no ha passat. | [Àlex](../public/radio/audio/foot_none_2_alex.mp3): recorded, to be listened to |
| `foot_none_3` |  |  | Res de res. Seguim. | [Artur](../public/radio/audio/foot_none_3_artur.mp3): recorded, to be listened to |
| `foot_none_4` |  |  | No el veig. Obrim-nos més! | [Joan Ferrer](../public/radio/audio/foot_none_4_joan.mp3): recorded, to be listened to |
| `foot_none_5` |  |  | Res. No pot ser gaire lluny. | [Àlex](../public/radio/audio/foot_none_5_alex.mp3): recorded, to be listened to |
| `foot_found_0` | They see him again | foot | Allà! És allà! | [Artur](../public/radio/audio/foot_found_0_artur.mp3): recorded, to be listened to |
| `foot_found_1` |  |  | El tinc! Veniu cap aquí! | [Joan Ferrer](../public/radio/audio/foot_found_1_joan.mp3): recorded, to be listened to |
| `foot_found_2` |  |  | Ja el veig! Que no s'escapi! | [Àlex](../public/radio/audio/foot_found_2_alex.mp3): recorded, to be listened to |

## Pieces

Named so far: 10 streets, 6 quarters for all others, 10 makes of cars, 3 kinds for all others, 8 colours.
- Montserrat: 17 place, 14 car, 8 colour recorded
- Roger: 17 place, 14 car, 8 colour recorded
